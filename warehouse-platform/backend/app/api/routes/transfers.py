import uuid
from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from typing import List, Optional
from app.db.session import get_db
from app.api.deps import get_current_user, require_manager_or_above
from app.models.models import User, StockTransfer, TransferItem, Inventory, TransferStatus, StockMovement, StockMovementType, Notification
from app.schemas.schemas import TransferCreate, TransferOut

router = APIRouter(prefix="/transfers", tags=["Stock Transfers"])

@router.post("", response_model=TransferOut, status_code=201)
def create_transfer(payload: TransferCreate, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    if payload.source_warehouse_id == payload.destination_warehouse_id:
        raise HTTPException(status_code=400, detail="Source and destination must be different")
    t = StockTransfer(transfer_number=f"TRF-{uuid.uuid4().hex[:8].upper()}",
                      source_warehouse_id=payload.source_warehouse_id,
                      destination_warehouse_id=payload.destination_warehouse_id,
                      notes=payload.notes, requested_by=current_user.id)
    db.add(t); db.flush()
    for item in payload.items:
        inv = db.query(Inventory).filter(Inventory.product_id == item.product_id, Inventory.warehouse_id == payload.source_warehouse_id).first()
        if not inv or inv.available_quantity < item.quantity:
            raise HTTPException(status_code=400, detail=f"Insufficient stock for product {item.product_id}")
        db.add(TransferItem(transfer_id=t.id, product_id=item.product_id, quantity=item.quantity))
    db.commit(); db.refresh(t); return t

@router.get("", response_model=List[TransferOut])
def list_transfers(status: Optional[TransferStatus] = Query(None), skip: int = 0, limit: int = 50,
                   db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    q = db.query(StockTransfer)
    if status: q = q.filter(StockTransfer.status == status)
    return q.order_by(StockTransfer.created_at.desc()).offset(skip).limit(limit).all()

@router.put("/{transfer_id}", response_model=TransferOut)
def get_transfer(transfer_id: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    t = db.query(StockTransfer).filter(StockTransfer.id == transfer_id).first()
    if not t: raise HTTPException(status_code=404, detail="Transfer not found")
    return t

@router.post("/{transfer_id}/approve", response_model=TransferOut)
def approve_transfer(transfer_id: int, db: Session = Depends(get_db), current_user: User = Depends(require_manager_or_above)):
    t = db.query(StockTransfer).filter(StockTransfer.id == transfer_id).first()
    if not t: raise HTTPException(status_code=404, detail="Transfer not found")
    if t.status != TransferStatus.requested: raise HTTPException(status_code=400, detail="Transfer must be in requested status")
    for item in t.items:
        inv = db.query(Inventory).filter(Inventory.product_id == item.product_id, Inventory.warehouse_id == t.source_warehouse_id).first()
        if not inv or inv.available_quantity < item.quantity:
            raise HTTPException(status_code=400, detail=f"Insufficient stock for product {item.product_id}")
        inv.available_quantity -= item.quantity; inv.reserved_quantity += item.quantity
        db.add(StockMovement(product_id=item.product_id, warehouse_id=t.source_warehouse_id,
                             movement_type=StockMovementType.transfer_out, quantity=item.quantity,
                             reference_id=t.id, reference_type="transfer", performed_by=current_user.id))
    t.status = TransferStatus.approved; t.approved_by = current_user.id; t.approved_at = datetime.utcnow()
    db.add(Notification(user_id=t.requested_by, title="Transfer Approved",
                        message=f"Transfer {t.transfer_number} has been approved",
                        notification_type="transfer_approved", reference_id=t.id, reference_type="transfer"))
    db.commit(); db.refresh(t); return t

@router.post("/{transfer_id}/reject", response_model=TransferOut)
def reject_transfer(transfer_id: int, db: Session = Depends(get_db), current_user: User = Depends(require_manager_or_above)):
    t = db.query(StockTransfer).filter(StockTransfer.id == transfer_id).first()
    if not t: raise HTTPException(status_code=404, detail="Transfer not found")
    if t.status != TransferStatus.requested: raise HTTPException(status_code=400, detail="Only requested transfers can be rejected")
    t.status = TransferStatus.rejected; db.commit(); db.refresh(t); return t

@router.post("/{transfer_id}/receive", response_model=TransferOut)
def receive_transfer(transfer_id: int, db: Session = Depends(get_db), current_user: User = Depends(require_manager_or_above)):
    t = db.query(StockTransfer).filter(StockTransfer.id == transfer_id).first()
    if not t: raise HTTPException(status_code=404, detail="Transfer not found")
    if t.status != TransferStatus.approved: raise HTTPException(status_code=400, detail="Transfer must be approved before receiving")
    for item in t.items:
        src = db.query(Inventory).filter(Inventory.product_id == item.product_id, Inventory.warehouse_id == t.source_warehouse_id).first()
        if src: src.reserved_quantity = max(0, src.reserved_quantity - item.quantity)
        dst = db.query(Inventory).filter(Inventory.product_id == item.product_id, Inventory.warehouse_id == t.destination_warehouse_id).first()
        if not dst:
            dst = Inventory(product_id=item.product_id, warehouse_id=t.destination_warehouse_id)
            db.add(dst); db.flush()
        dst.available_quantity += item.quantity; dst.last_updated = datetime.utcnow()
        db.add(StockMovement(product_id=item.product_id, warehouse_id=t.destination_warehouse_id,
                             movement_type=StockMovementType.transfer_in, quantity=item.quantity,
                             reference_id=t.id, reference_type="transfer", performed_by=current_user.id))
    t.status = TransferStatus.received; t.received_at = datetime.utcnow()
    db.commit(); db.refresh(t); return t
