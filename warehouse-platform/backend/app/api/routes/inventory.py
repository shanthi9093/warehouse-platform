from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from typing import List, Optional
from app.db.session import get_db
from app.api.deps import get_current_user, require_staff_or_above
from app.models.models import User, Inventory, Product, Warehouse, Alert, StockMovement, StockMovementType, AlertType
from app.schemas.schemas import StockInRequest, StockOutRequest, AdjustRequest, InventoryOut, StockMovementOut

router = APIRouter(prefix="/inventory", tags=["Inventory"])

def get_or_create_inventory(db, product_id, warehouse_id):
    inv = db.query(Inventory).filter(Inventory.product_id == product_id, Inventory.warehouse_id == warehouse_id).first()
    if not inv:
        inv = Inventory(product_id=product_id, warehouse_id=warehouse_id)
        db.add(inv); db.flush()
    return inv

def check_alerts(db, product_id, warehouse_id, quantity):
    product = db.query(Product).filter(Product.id == product_id).first()
    if not product: return
    db.query(Alert).filter(Alert.product_id == product_id, Alert.warehouse_id == warehouse_id, Alert.is_acknowledged == False).delete()
    if quantity <= 0:
        db.add(Alert(product_id=product_id, warehouse_id=warehouse_id, alert_type=AlertType.out_of_stock,
                     current_quantity=quantity, message=f"OUT OF STOCK: {product.name} in warehouse #{warehouse_id}"))
    elif quantity <= product.reorder_level:
        db.add(Alert(product_id=product_id, warehouse_id=warehouse_id, alert_type=AlertType.low_stock,
                     current_quantity=quantity, message=f"LOW STOCK: {product.name} has {quantity} {product.unit} left (reorder at {product.reorder_level})"))

@router.post("/stock-in", response_model=InventoryOut)
def stock_in(payload: StockInRequest, db: Session = Depends(get_db), current_user: User = Depends(require_staff_or_above)):
    if not db.query(Product).filter(Product.id == payload.product_id).first():
        raise HTTPException(status_code=404, detail="Product not found")
    if not db.query(Warehouse).filter(Warehouse.id == payload.warehouse_id).first():
        raise HTTPException(status_code=404, detail="Warehouse not found")
    inv = get_or_create_inventory(db, payload.product_id, payload.warehouse_id)
    inv.available_quantity += payload.quantity; inv.last_updated = datetime.utcnow()
    db.add(StockMovement(product_id=payload.product_id, warehouse_id=payload.warehouse_id,
                         movement_type=StockMovementType.stock_in, quantity=payload.quantity,
                         notes=payload.notes, performed_by=current_user.id))
    check_alerts(db, payload.product_id, payload.warehouse_id, inv.available_quantity)
    db.commit(); db.refresh(inv); return inv

@router.post("/stock-out", response_model=InventoryOut)
def stock_out(payload: StockOutRequest, db: Session = Depends(get_db), current_user: User = Depends(require_staff_or_above)):
    inv = db.query(Inventory).filter(Inventory.product_id == payload.product_id, Inventory.warehouse_id == payload.warehouse_id).first()
    if not inv: raise HTTPException(status_code=404, detail="No inventory record found")
    if inv.available_quantity < payload.quantity:
        raise HTTPException(status_code=400, detail=f"Insufficient stock. Available: {inv.available_quantity}")
    inv.available_quantity -= payload.quantity; inv.last_updated = datetime.utcnow()
    db.add(StockMovement(product_id=payload.product_id, warehouse_id=payload.warehouse_id,
                         movement_type=StockMovementType.stock_out, quantity=payload.quantity,
                         notes=payload.notes, performed_by=current_user.id))
    check_alerts(db, payload.product_id, payload.warehouse_id, inv.available_quantity)
    db.commit(); db.refresh(inv); return inv

@router.post("/adjust", response_model=InventoryOut)
def adjust(payload: AdjustRequest, db: Session = Depends(get_db), current_user: User = Depends(require_staff_or_above)):
    inv = get_or_create_inventory(db, payload.product_id, payload.warehouse_id)
    old = inv.available_quantity; inv.available_quantity = payload.new_quantity; inv.last_updated = datetime.utcnow()
    db.add(StockMovement(product_id=payload.product_id, warehouse_id=payload.warehouse_id,
                         movement_type=StockMovementType.adjustment, quantity=payload.new_quantity - old,
                         notes=payload.notes or f"Adjusted {old} → {payload.new_quantity}", performed_by=current_user.id))
    check_alerts(db, payload.product_id, payload.warehouse_id, inv.available_quantity)
    db.commit(); db.refresh(inv); return inv

@router.get("", response_model=List[InventoryOut])
def list_inventory(warehouse_id: Optional[int] = Query(None), product_id: Optional[int] = Query(None),
                   low_stock_only: bool = Query(False), db: Session = Depends(get_db),
                   current_user: User = Depends(get_current_user)):
    q = db.query(Inventory)
    if warehouse_id: q = q.filter(Inventory.warehouse_id == warehouse_id)
    if product_id: q = q.filter(Inventory.product_id == product_id)
    items = q.all()
    if low_stock_only:
        items = [i for i in items if i.product and i.available_quantity <= i.product.reorder_level]
    return items

@router.get("/history", response_model=List[StockMovementOut])
def history(product_id: Optional[int] = Query(None), warehouse_id: Optional[int] = Query(None),
            skip: int = 0, limit: int = 100, db: Session = Depends(get_db),
            current_user: User = Depends(get_current_user)):
    q = db.query(StockMovement)
    if product_id: q = q.filter(StockMovement.product_id == product_id)
    if warehouse_id: q = q.filter(StockMovement.warehouse_id == warehouse_id)
    return q.order_by(StockMovement.created_at.desc()).offset(skip).limit(limit).all()
