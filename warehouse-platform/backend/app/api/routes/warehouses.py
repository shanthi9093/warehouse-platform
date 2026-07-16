from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from typing import List, Optional
from app.db.session import get_db
from app.api.deps import get_current_user, require_super_admin
from app.models.models import User, Warehouse, WarehouseStatus
from app.schemas.schemas import WarehouseCreate, WarehouseUpdate, WarehouseOut

router = APIRouter(prefix="/warehouses", tags=["Warehouses"])

@router.post("", response_model=WarehouseOut, status_code=201)
def create_warehouse(payload: WarehouseCreate, db: Session = Depends(get_db), current_user: User = Depends(require_super_admin)):
    if db.query(Warehouse).filter(Warehouse.code == payload.code).first():
        raise HTTPException(status_code=400, detail="Warehouse code already exists")
    wh = Warehouse(**payload.model_dump()); db.add(wh); db.commit(); db.refresh(wh)
    return wh

@router.get("", response_model=List[WarehouseOut])
def list_warehouses(status: Optional[WarehouseStatus] = Query(None), search: Optional[str] = Query(None),
                    db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    q = db.query(Warehouse)
    if status: q = q.filter(Warehouse.status == status)
    if search: q = q.filter(Warehouse.name.ilike(f"%{search}%"))
    return q.all()

@router.get("/{warehouse_id}", response_model=WarehouseOut)
def get_warehouse(warehouse_id: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    wh = db.query(Warehouse).filter(Warehouse.id == warehouse_id).first()
    if not wh: raise HTTPException(status_code=404, detail="Warehouse not found")
    return wh

@router.put("/{warehouse_id}", response_model=WarehouseOut)
def update_warehouse(warehouse_id: int, payload: WarehouseUpdate, db: Session = Depends(get_db), current_user: User = Depends(require_super_admin)):
    wh = db.query(Warehouse).filter(Warehouse.id == warehouse_id).first()
    if not wh: raise HTTPException(status_code=404, detail="Warehouse not found")
    for k, v in payload.model_dump(exclude_none=True).items(): setattr(wh, k, v)
    db.commit(); db.refresh(wh); return wh

@router.delete("/{warehouse_id}", status_code=204)
def disable_warehouse(warehouse_id: int, db: Session = Depends(get_db), current_user: User = Depends(require_super_admin)):
    wh = db.query(Warehouse).filter(Warehouse.id == warehouse_id).first()
    if not wh: raise HTTPException(status_code=404, detail="Warehouse not found")
    wh.status = WarehouseStatus.disabled; db.commit()
