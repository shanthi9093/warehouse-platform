import json
from datetime import datetime
from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session
from sqlalchemy import func
from typing import Optional, List
from app.db.session import get_db
from app.db.redis_client import get_redis
from app.api.deps import get_current_user
from app.models.models import User, Alert, Notification, Product, Warehouse, Inventory, PurchaseOrder, StockTransfer, Supplier, StockMovement, POStatus, AlertType, TransferStatus
from app.schemas.schemas import AlertOut, NotificationOut, DashboardStats

alerts_router = APIRouter(prefix="/alerts", tags=["Alerts"])
notifications_router = APIRouter(prefix="/notifications", tags=["Notifications"])
analytics_router = APIRouter(prefix="/analytics", tags=["Analytics"])

@alerts_router.get("", response_model=List[AlertOut])
def list_alerts(alert_type: Optional[AlertType] = Query(None), acknowledged: Optional[bool] = Query(None),
                warehouse_id: Optional[int] = Query(None), db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    q = db.query(Alert)
    if alert_type: q = q.filter(Alert.alert_type == alert_type)
    if acknowledged is not None: q = q.filter(Alert.is_acknowledged == acknowledged)
    if warehouse_id: q = q.filter(Alert.warehouse_id == warehouse_id)
    return q.order_by(Alert.created_at.desc()).limit(100).all()

@alerts_router.put("/{alert_id}/acknowledge")
def acknowledge_alert(alert_id: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    alert = db.query(Alert).filter(Alert.id == alert_id).first()
    if alert: alert.is_acknowledged = True; alert.acknowledged_by = current_user.id; db.commit()
    return {"message": "Alert acknowledged"}

@notifications_router.get("", response_model=List[NotificationOut])
def list_notifications(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    return db.query(Notification).filter(Notification.user_id == current_user.id).order_by(Notification.created_at.desc()).limit(50).all()

@notifications_router.post("/{notif_id}/read", status_code=204)
def mark_read(notif_id: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    n = db.query(Notification).filter(Notification.id == notif_id, Notification.user_id == current_user.id).first()
    if n: n.is_read = True; db.commit()

@analytics_router.get("/dashboard", response_model=DashboardStats)
def dashboard(db: Session = Depends(get_db), current_user: User = Depends(get_current_user), redis=Depends(get_redis)):
    if redis:
        try:
            cached = redis.get("analytics:dashboard")
            if cached: return json.loads(cached)
        except Exception: pass

    total_products = db.query(func.count(Product.id)).scalar()
    total_warehouses = db.query(func.count(Warehouse.id)).scalar()
    total_suppliers = db.query(func.count(Supplier.id)).scalar()
    inventory_value = db.query(func.sum(Inventory.available_quantity * Product.cost_price)).join(Product, Inventory.product_id == Product.id).scalar() or 0
    low_stock = db.query(func.count(Inventory.id)).join(Product, Inventory.product_id == Product.id).filter(Inventory.available_quantity <= Product.reorder_level, Inventory.available_quantity > 0).scalar()
    out_of_stock = db.query(func.count(Inventory.id)).filter(Inventory.available_quantity <= 0).scalar()
    month_start = datetime.utcnow().replace(day=1, hour=0, minute=0, second=0)
    po_this_month = db.query(func.count(PurchaseOrder.id)).filter(PurchaseOrder.created_at >= month_start).scalar()
    pending_transfers = db.query(func.count(StockTransfer.id)).filter(StockTransfer.status.in_([TransferStatus.requested, TransferStatus.approved])).scalar()
    unacked = db.query(func.count(Alert.id)).filter(Alert.is_acknowledged == False).scalar()
    total_cap = db.query(func.sum(Warehouse.capacity)).scalar() or 1
    total_util = db.query(func.sum(Warehouse.current_utilization)).scalar() or 0

    result = {"total_products": total_products, "total_warehouses": total_warehouses, "total_suppliers": total_suppliers,
              "inventory_value": round(float(inventory_value), 2), "low_stock_items": low_stock, "out_of_stock_items": out_of_stock,
              "purchase_orders_this_month": po_this_month, "pending_transfers": pending_transfers,
              "unacknowledged_alerts": unacked, "warehouse_utilization": round((total_util / total_cap) * 100, 2)}
    if redis:
        try: redis.setex("analytics:dashboard", 60, json.dumps(result))
        except Exception: pass
    return result

@analytics_router.get("/inventory")
def inventory_analytics(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    by_category = db.query(Product.category, func.count(Product.id)).filter(Product.category.isnot(None)).group_by(Product.category).all()
    top_moved = db.query(StockMovement.product_id, func.sum(func.abs(StockMovement.quantity)).label("total_moved")).group_by(StockMovement.product_id).order_by(func.sum(func.abs(StockMovement.quantity)).desc()).limit(10).all()
    return {"by_category": [{"category": c, "count": n} for c, n in by_category],
            "most_moved_products": [{"product_id": p, "total_moved": float(q)} for p, q in top_moved]}

@analytics_router.get("/suppliers")
def supplier_analytics(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    result = []
    for s in db.query(Supplier).all():
        total = len(s.purchase_orders)
        completed = sum(1 for po in s.purchase_orders if po.status == POStatus.completed)
        result.append({"supplier_id": s.id, "supplier_name": s.name, "total_orders": total,
                       "completed_orders": completed, "rating": s.rating,
                       "on_time_rate": round((completed / total * 100) if total else 0, 2)})
    return sorted(result, key=lambda x: x["completed_orders"], reverse=True)

@analytics_router.get("/warehouses")
def warehouse_analytics(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    result = []
    for wh in db.query(Warehouse).all():
        total_items = db.query(func.sum(Inventory.available_quantity)).filter(Inventory.warehouse_id == wh.id).scalar() or 0
        inv_value = db.query(func.sum(Inventory.available_quantity * Product.cost_price)).join(Product, Inventory.product_id == Product.id).filter(Inventory.warehouse_id == wh.id).scalar() or 0
        result.append({"warehouse_id": wh.id, "warehouse_name": wh.name, "code": wh.code, "capacity": wh.capacity,
                       "utilization_pct": round((wh.current_utilization / wh.capacity * 100) if wh.capacity else 0, 2),
                       "total_items": float(total_items), "inventory_value": round(float(inv_value), 2)})
    return result
