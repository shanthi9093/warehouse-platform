import uuid
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from typing import List, Optional
from app.db.session import get_db
from app.api.deps import get_current_user, require_manager_or_above
from app.models.models import User, Product, ProductStatus
from app.schemas.schemas import ProductCreate, ProductUpdate, ProductOut

router = APIRouter(prefix="/products", tags=["Products"])

def generate_barcode(sku: str) -> str:
    return f"WH-{sku.upper()}-{uuid.uuid4().hex[:6].upper()}"

@router.post("", response_model=ProductOut, status_code=201)
def create_product(payload: ProductCreate, db: Session = Depends(get_db), current_user: User = Depends(require_manager_or_above)):
    if db.query(Product).filter(Product.sku == payload.sku).first():
        raise HTTPException(status_code=400, detail="SKU already exists")
    product = Product(**payload.model_dump(), barcode=generate_barcode(payload.sku))
    db.add(product); db.commit(); db.refresh(product); return product

@router.get("", response_model=List[ProductOut])
def list_products(status: Optional[ProductStatus] = Query(None), category: Optional[str] = Query(None),
                  search: Optional[str] = Query(None), skip: int = 0, limit: int = 50,
                  db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    q = db.query(Product)
    if status: q = q.filter(Product.status == status)
    if category: q = q.filter(Product.category == category)
    if search: q = q.filter(Product.name.ilike(f"%{search}%") | Product.sku.ilike(f"%{search}%"))
    return q.offset(skip).limit(limit).all()

@router.get("/{product_id}", response_model=ProductOut)
def get_product(product_id: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    p = db.query(Product).filter(Product.id == product_id).first()
    if not p: raise HTTPException(status_code=404, detail="Product not found")
    return p

@router.put("/{product_id}", response_model=ProductOut)
def update_product(product_id: int, payload: ProductUpdate, db: Session = Depends(get_db), current_user: User = Depends(require_manager_or_above)):
    p = db.query(Product).filter(Product.id == product_id).first()
    if not p: raise HTTPException(status_code=404, detail="Product not found")
    for k, v in payload.model_dump(exclude_none=True).items(): setattr(p, k, v)
    db.commit(); db.refresh(p); return p

@router.delete("/{product_id}", status_code=204)
def archive_product(product_id: int, db: Session = Depends(get_db), current_user: User = Depends(require_manager_or_above)):
    p = db.query(Product).filter(Product.id == product_id).first()
    if not p: raise HTTPException(status_code=404, detail="Product not found")
    p.status = ProductStatus.archived; db.commit()
