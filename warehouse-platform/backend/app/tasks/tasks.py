from app.tasks.celery_app import celery_app
from app.db.session import SessionLocal
from app.models.models import Inventory, Product, Alert, AlertType, Supplier, PurchaseOrder, POStatus, Notification, User, UserRole
from sqlalchemy import func

@celery_app.task(bind=True, max_retries=3)
def check_low_stock_alerts(self):
    db = SessionLocal()
    try:
        count = 0
        for item in db.query(Inventory).all():
            product = db.query(Product).filter(Product.id == item.product_id).first()
            if not product: continue
            exists = db.query(Alert).filter(Alert.product_id == item.product_id, Alert.warehouse_id == item.warehouse_id, Alert.is_acknowledged == False).first()
            if exists: continue
            if item.available_quantity <= 0:
                db.add(Alert(product_id=item.product_id, warehouse_id=item.warehouse_id, alert_type=AlertType.out_of_stock, current_quantity=item.available_quantity, message=f"OUT OF STOCK: {product.name}"))
                count += 1
            elif item.available_quantity <= product.reorder_level:
                db.add(Alert(product_id=item.product_id, warehouse_id=item.warehouse_id, alert_type=AlertType.low_stock, current_quantity=item.available_quantity, message=f"LOW STOCK: {product.name} has {item.available_quantity} left"))
                count += 1
        db.commit()
        return {"alerts_created": count}
    except Exception as exc:
        db.rollback(); raise self.retry(exc=exc, countdown=60)
    finally: db.close()

@celery_app.task
def daily_inventory_report():
    db = SessionLocal()
    try:
        total_value = db.query(func.sum(Inventory.available_quantity * Product.cost_price)).join(Product, Inventory.product_id == Product.id).scalar() or 0
        low_count = db.query(func.count(Inventory.id)).join(Product, Inventory.product_id == Product.id).filter(Inventory.available_quantity <= Product.reorder_level).scalar()
        for manager in db.query(User).filter(User.role.in_([UserRole.super_admin, UserRole.warehouse_manager]), User.is_active == True).all():
            db.add(Notification(user_id=manager.id, title="Daily Inventory Report",
                                message=f"Inventory value: ${total_value:,.2f} | Low stock: {low_count} items",
                                notification_type="daily_report"))
        db.commit()
        return {"inventory_value": float(total_value), "low_stock_count": low_count}
    finally: db.close()

@celery_app.task
def calculate_supplier_performance():
    db = SessionLocal()
    try:
        for supplier in db.query(Supplier).all():
            total = len(supplier.purchase_orders)
            if total == 0: continue
            completed = sum(1 for po in supplier.purchase_orders if po.status == POStatus.completed)
            supplier.rating = round((completed / total) * 5, 2)
        db.commit()
    finally: db.close()
