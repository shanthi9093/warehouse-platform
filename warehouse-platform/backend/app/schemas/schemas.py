from datetime import datetime
from typing import Optional, List
from pydantic import BaseModel, EmailStr, Field
from app.models.models import UserRole, WarehouseStatus, SupplierStatus, ProductStatus, POStatus, TransferStatus, AlertType, StockMovementType

class UserRegister(BaseModel):
    email: EmailStr
    full_name: str = Field(..., min_length=2)
    password: str = Field(..., min_length=6)
    role: UserRole = UserRole.inventory_staff
    warehouse_id: Optional[int] = None

class UserLogin(BaseModel):
    email: EmailStr
    password: str

class UserOut(BaseModel):
    id: int; email: str; full_name: str; role: UserRole; is_active: bool
    warehouse_id: Optional[int] = None; created_at: datetime
    class Config: from_attributes = True

class TokenResponse(BaseModel):
    access_token: str; refresh_token: str; token_type: str = "bearer"; user: "UserOut"

class RefreshRequest(BaseModel):
    refresh_token: str

class PasswordResetRequest(BaseModel):
    email: EmailStr

class PasswordReset(BaseModel):
    token: str; new_password: str = Field(..., min_length=6)

class WarehouseCreate(BaseModel):
    name: str; code: str; address: str; capacity: float = Field(..., gt=0); manager_id: Optional[int] = None

class WarehouseUpdate(BaseModel):
    name: Optional[str] = None; address: Optional[str] = None; capacity: Optional[float] = None
    status: Optional[WarehouseStatus] = None; manager_id: Optional[int] = None

class WarehouseOut(BaseModel):
    id: int; name: str; code: str; address: str; capacity: float
    current_utilization: float; status: WarehouseStatus; manager_id: Optional[int] = None; created_at: datetime
    class Config: from_attributes = True

class SupplierCreate(BaseModel):
    name: str; contact_person: str; email: EmailStr; phone: str
    gst_number: Optional[str] = None; address: Optional[str] = None

class SupplierUpdate(BaseModel):
    name: Optional[str] = None; contact_person: Optional[str] = None; email: Optional[EmailStr] = None
    phone: Optional[str] = None; gst_number: Optional[str] = None; address: Optional[str] = None
    rating: Optional[float] = None; status: Optional[SupplierStatus] = None

class SupplierOut(BaseModel):
    id: int; name: str; contact_person: str; email: str; phone: str
    gst_number: Optional[str] = None; address: Optional[str] = None
    rating: float; status: SupplierStatus; created_at: datetime
    class Config: from_attributes = True

class ProductCreate(BaseModel):
    sku: str; name: str; category: Optional[str] = None; brand: Optional[str] = None
    unit: str = "pcs"; cost_price: float = Field(..., ge=0); selling_price: float = Field(..., ge=0)
    reorder_level: float = 10.0; description: Optional[str] = None

class ProductUpdate(BaseModel):
    name: Optional[str] = None; category: Optional[str] = None; brand: Optional[str] = None
    unit: Optional[str] = None; cost_price: Optional[float] = None; selling_price: Optional[float] = None
    reorder_level: Optional[float] = None; description: Optional[str] = None; status: Optional[ProductStatus] = None

class ProductOut(BaseModel):
    id: int; sku: str; name: str; category: Optional[str] = None; brand: Optional[str] = None
    unit: str; cost_price: float; selling_price: float; reorder_level: float
    barcode: Optional[str] = None; description: Optional[str] = None; status: ProductStatus; created_at: datetime
    class Config: from_attributes = True

class StockInRequest(BaseModel):
    product_id: int; warehouse_id: int; quantity: float = Field(..., gt=0); notes: Optional[str] = None

class StockOutRequest(BaseModel):
    product_id: int; warehouse_id: int; quantity: float = Field(..., gt=0); notes: Optional[str] = None

class AdjustRequest(BaseModel):
    product_id: int; warehouse_id: int; new_quantity: float = Field(..., ge=0); notes: Optional[str] = None

class InventoryOut(BaseModel):
    id: int; product_id: int; warehouse_id: int; available_quantity: float
    reserved_quantity: float; damaged_quantity: float; last_updated: Optional[datetime] = None
    product: Optional[ProductOut] = None; warehouse: Optional[WarehouseOut] = None
    class Config: from_attributes = True

class StockMovementOut(BaseModel):
    id: int; product_id: int; warehouse_id: int; movement_type: StockMovementType
    quantity: float; notes: Optional[str] = None; created_at: datetime
    class Config: from_attributes = True

class POItemCreate(BaseModel):
    product_id: int; quantity_ordered: float = Field(..., gt=0); unit_price: float = Field(..., ge=0)

class POCreate(BaseModel):
    supplier_id: int; warehouse_id: int; expected_delivery_date: Optional[datetime] = None
    notes: Optional[str] = None; items: List[POItemCreate]

class POUpdate(BaseModel):
    expected_delivery_date: Optional[datetime] = None; notes: Optional[str] = None; status: Optional[POStatus] = None

class POItemOut(BaseModel):
    id: int; product_id: int; quantity_ordered: float; quantity_received: float
    unit_price: float; total_price: float; product: Optional[ProductOut] = None
    class Config: from_attributes = True

class POOut(BaseModel):
    id: int; po_number: str; supplier_id: int; warehouse_id: int; status: POStatus
    order_date: datetime; expected_delivery_date: Optional[datetime] = None; total_amount: float
    notes: Optional[str] = None; created_by: int; approved_by: Optional[int] = None
    approved_at: Optional[datetime] = None; items: List[POItemOut] = []; created_at: datetime
    class Config: from_attributes = True

class GoodsReceiptItem(BaseModel):
    po_item_id: int; quantity_received: float = Field(..., gt=0)

class GoodsReceiptCreate(BaseModel):
    items: List[GoodsReceiptItem]; notes: Optional[str] = None

class TransferItemCreate(BaseModel):
    product_id: int; quantity: float = Field(..., gt=0)

class TransferCreate(BaseModel):
    source_warehouse_id: int; destination_warehouse_id: int
    notes: Optional[str] = None; items: List[TransferItemCreate]

class TransferItemOut(BaseModel):
    id: int; product_id: int; quantity: float; product: Optional[ProductOut] = None
    class Config: from_attributes = True

class TransferOut(BaseModel):
    id: int; transfer_number: str; source_warehouse_id: int; destination_warehouse_id: int
    status: TransferStatus; requested_by: int; approved_by: Optional[int] = None
    approved_at: Optional[datetime] = None; received_at: Optional[datetime] = None
    notes: Optional[str] = None; items: List[TransferItemOut] = []; created_at: datetime
    class Config: from_attributes = True

class AlertOut(BaseModel):
    id: int; product_id: int; warehouse_id: Optional[int] = None; alert_type: AlertType
    current_quantity: Optional[float] = None; message: str; is_acknowledged: bool
    created_at: datetime; product: Optional[ProductOut] = None
    class Config: from_attributes = True

class NotificationOut(BaseModel):
    id: int; title: str; message: str; notification_type: str; is_read: bool; created_at: datetime
    class Config: from_attributes = True

class DashboardStats(BaseModel):
    total_products: int; total_warehouses: int; total_suppliers: int; inventory_value: float
    low_stock_items: int; out_of_stock_items: int; purchase_orders_this_month: int
    pending_transfers: int; unacknowledged_alerts: int; warehouse_utilization: float

TokenResponse.model_rebuild()
