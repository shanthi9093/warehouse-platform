import uuid
from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from typing import List, Optional
from app.db.session import get_db
from app.api.deps import get_current_user, require_procurement_or_above, require_manager_or_above
from app.models.models import User, PurchaseOrder, POItem, GoodsReceipt, Inventory, POStatus, Notification, StockMovement, StockMovementType
from app.schemas.schemas import POCreate, POUpdate, POOut, GoodsReceiptCreate

router = APIRouter(prefix="/purchase-orders", tags=["Purchase Orders"])

def gen_po(): return f"PO-{uuid.uuid4().hex[:8].upper()}"

@router.post("", response_model=POOut, status_code=201)
def create_po(payload: POCreate, db: Session = Depends(get_db), current_user: User = Depends(require_procurement_or_above)):
    total = sum(i.quantity_ordered * i.unit_price for i in payload.items)
    po = PurchaseOrder(po_number=gen_po(), supplier_id=payload.supplier_id, warehouse_id=payload.warehouse_id,
                       expected_delivery_date=payload.expected_delivery_date, notes=payload.notes,
                       total_amount=total, created_by=current_user.id, status=POStatus.draft)
    db.add(po); db.flush()
    for item in payload.items:
        db.add(POItem(purchase_order_id=po.id, product_id=item.product_id, quantity_ordered=item.quantity_ordered,
                      unit_price=item.unit_price, total_price=item.quantity_ordered * item.unit_price))
    db.commit(); db.refresh(po); return po

@router.get("", response_model=List[POOut])
def list_pos(status: Optional[POStatus] = Query(None), supplier_id: Optional[int] = Query(None),
             warehouse_id: Optional[int] = Query(None), search: Optional[str] = Query(None),
             skip: int = 0, limit: int = 50, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    q = db.query(PurchaseOrder)
    if status: q = q.filter(PurchaseOrder.status == status)
    if supplier_id: q = q.filter(PurchaseOrder.supplier_id == supplier_id)
    if warehouse_id: q = q.filter(PurchaseOrder.warehouse_id == warehouse_id)
    if search: q = q.filter(PurchaseOrder.po_number.ilike(f"%{search}%"))
    return q.order_by(PurchaseOrder.created_at.desc()).offset(skip).limit(limit).all()

@router.get("/{po_id}", response_model=POOut)
def get_po(po_id: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    po = db.query(PurchaseOrder).filter(PurchaseOrder.id == po_id).first()
    if not po: raise HTTPException(status_code=404, detail="Purchase Order not found")
    return po

@router.put("/{po_id}", response_model=POOut)
def update_po(po_id: int, payload: POUpdate, db: Session = Depends(get_db), current_user: User = Depends(require_procurement_or_above)):
    po = db.query(PurchaseOrder).filter(PurchaseOrder.id == po_id).first()
    if not po: raise HTTPException(status_code=404, detail="PO not found")
    if po.status not in (POStatus.draft, POStatus.pending_approval):
        raise HTTPException(status_code=400, detail="Cannot update PO in current status")
    for k, v in payload.model_dump(exclude_none=True).items(): setattr(po, k, v)
    db.commit(); db.refresh(po); return po

@router.delete("/{po_id}", status_code=204)
def cancel_po(po_id: int, db: Session = Depends(get_db), current_user: User = Depends(require_procurement_or_above)):
    po = db.query(PurchaseOrder).filter(PurchaseOrder.id == po_id).first()
    if not po: raise HTTPException(status_code=404, detail="PO not found")
    if po.status in (POStatus.completed, POStatus.cancelled):
        raise HTTPException(status_code=400, detail="Cannot cancel this PO")
    po.status = POStatus.cancelled; db.commit()

@router.post("/{po_id}/submit", response_model=POOut)
def submit_po(po_id: int, db: Session = Depends(get_db), current_user: User = Depends(require_procurement_or_above)):
    po = db.query(PurchaseOrder).filter(PurchaseOrder.id == po_id).first()
    if not po: raise HTTPException(status_code=404, detail="PO not found")
    if po.status != POStatus.draft: raise HTTPException(status_code=400, detail="Only draft POs can be submitted")
    po.status = POStatus.pending_approval; db.commit(); db.refresh(po); return po

@router.post("/{po_id}/approve", response_model=POOut)
def approve_po(po_id: int, db: Session = Depends(get_db), current_user: User = Depends(require_manager_or_above)):
    po = db.query(PurchaseOrder).filter(PurchaseOrder.id == po_id).first()
    if not po: raise HTTPException(status_code=404, detail="PO not found")
    if po.status != POStatus.pending_approval:
        raise HTTPException(status_code=400, detail=f"PO must be pending_approval, currently: {po.status}")
    po.status = POStatus.approved; po.approved_by = current_user.id; po.approved_at = datetime.utcnow()
    db.add(Notification(user_id=po.created_by, title="Purchase Order Approved",
                        message=f"PO {po.po_number} approved by {current_user.full_name}",
                        notification_type="po_approved", reference_id=po.id, reference_type="purchase_order"))
    db.commit(); db.refresh(po); return po

@router.post("/{po_id}/receive", response_model=POOut)
def receive_goods(po_id: int, payload: GoodsReceiptCreate, db: Session = Depends(get_db), current_user: User = Depends(require_manager_or_above)):
    po = db.query(PurchaseOrder).filter(PurchaseOrder.id == po_id).first()
    if not po: raise HTTPException(status_code=404, detail="PO not found")
    if po.status not in (POStatus.approved, POStatus.ordered, POStatus.partially_received):
        raise HTTPException(status_code=400, detail="PO must be approved before receiving")
    receipt_items = []
    for item in payload.items:
        po_item = db.query(POItem).filter(POItem.id == item.po_item_id, POItem.purchase_order_id == po_id).first()
        if not po_item: raise HTTPException(status_code=404, detail=f"PO item {item.po_item_id} not found")
        remaining = po_item.quantity_ordered - po_item.quantity_received
        if item.quantity_received > remaining:
            raise HTTPException(status_code=400, detail=f"Receiving more than ordered for item {item.po_item_id}")
        po_item.quantity_received += item.quantity_received
        inv = db.query(Inventory).filter(Inventory.product_id == po_item.product_id, Inventory.warehouse_id == po.warehouse_id).first()
        if not inv:
            inv = Inventory(product_id=po_item.product_id, warehouse_id=po.warehouse_id)
            db.add(inv); db.flush()
        inv.available_quantity += item.quantity_received; inv.last_updated = datetime.utcnow()
        db.add(StockMovement(product_id=po_item.product_id, warehouse_id=po.warehouse_id,
                             movement_type=StockMovementType.goods_receipt, quantity=item.quantity_received,
                             reference_id=po.id, reference_type="purchase_order", performed_by=current_user.id))
        receipt_items.append({"po_item_id": item.po_item_id, "qty": item.quantity_received})
    db.add(GoodsReceipt(purchase_order_id=po_id, received_by=current_user.id, notes=payload.notes, items=receipt_items))
    all_items = db.query(POItem).filter(POItem.purchase_order_id == po_id).all()
    po.status = POStatus.completed if all(i.quantity_received >= i.quantity_ordered for i in all_items) else POStatus.partially_received
    db.commit(); db.refresh(po); return po
