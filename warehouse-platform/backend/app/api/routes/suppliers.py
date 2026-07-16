from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from typing import List, Optional
from app.db.session import get_db
from app.api.deps import get_current_user, require_procurement_or_above
from app.models.models import User, Supplier, SupplierStatus
from app.schemas.schemas import SupplierCreate, SupplierUpdate, SupplierOut

router = APIRouter(prefix="/suppliers", tags=["Suppliers"])

@router.post("", response_model=SupplierOut, status_code=201)
def create_supplier(payload: SupplierCreate, db: Session = Depends(get_db), current_user: User = Depends(require_procurement_or_above)):
    s = Supplier(**payload.model_dump()); db.add(s); db.commit(); db.refresh(s); return s

@router.get("", response_model=List[SupplierOut])
def list_suppliers(status: Optional[SupplierStatus] = Query(None), search: Optional[str] = Query(None),
                   db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    q = db.query(Supplier)
    if status: q = q.filter(Supplier.status == status)
    if search: q = q.filter(Supplier.name.ilike(f"%{search}%"))
    return q.all()

@router.get("/{supplier_id}", response_model=SupplierOut)
def get_supplier(supplier_id: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    s = db.query(Supplier).filter(Supplier.id == supplier_id).first()
    if not s: raise HTTPException(status_code=404, detail="Supplier not found")
    return s

@router.put("/{supplier_id}", response_model=SupplierOut)
def update_supplier(supplier_id: int, payload: SupplierUpdate, db: Session = Depends(get_db), current_user: User = Depends(require_procurement_or_above)):
    s = db.query(Supplier).filter(Supplier.id == supplier_id).first()
    if not s: raise HTTPException(status_code=404, detail="Supplier not found")
    for k, v in payload.model_dump(exclude_none=True).items(): setattr(s, k, v)
    db.commit(); db.refresh(s); return s

@router.delete("/{supplier_id}", status_code=204)
def suspend_supplier(supplier_id: int, db: Session = Depends(get_db), current_user: User = Depends(require_procurement_or_above)):
    s = db.query(Supplier).filter(Supplier.id == supplier_id).first()
    if not s: raise HTTPException(status_code=404, detail="Supplier not found")
    s.status = SupplierStatus.suspended; db.commit()
