import enum
from datetime import datetime
from sqlalchemy import Column, Integer, String, Float, Boolean, DateTime, ForeignKey, Enum, Text, JSON
from sqlalchemy.orm import relationship
from app.db.session import Base

class UserRole(str, enum.Enum):
    super_admin = "super_admin"; warehouse_manager = "warehouse_manager"
    inventory_staff = "inventory_staff"; procurement_officer = "procurement_officer"

class WarehouseStatus(str, enum.Enum):
    active = "active"; inactive = "inactive"; disabled = "disabled"

class SupplierStatus(str, enum.Enum):
    active = "active"; suspended = "suspended"; inactive = "inactive"

class ProductStatus(str, enum.Enum):
    active = "active"; archived = "archived"

class POStatus(str, enum.Enum):
    draft = "draft"; pending_approval = "pending_approval"; approved = "approved"
    ordered = "ordered"; partially_received = "partially_received"
    completed = "completed"; cancelled = "cancelled"

class TransferStatus(str, enum.Enum):
    requested = "requested"; approved = "approved"; in_transit = "in_transit"
    received = "received"; rejected = "rejected"

class AlertType(str, enum.Enum):
    low_stock = "low_stock"; out_of_stock = "out_of_stock"
    overstock = "overstock"; expired = "expired"

class StockMovementType(str, enum.Enum):
    stock_in = "stock_in"; stock_out = "stock_out"; adjustment = "adjustment"
    transfer_in = "transfer_in"; transfer_out = "transfer_out"; goods_receipt = "goods_receipt"

class User(Base):
    __tablename__ = "users"
    id = Column(Integer, primary_key=True, index=True)
    email = Column(String(255), unique=True, index=True, nullable=False)
    full_name = Column(String(255), nullable=False)
    hashed_password = Column(String(255), nullable=False)
    role = Column(Enum(UserRole), default=UserRole.inventory_staff, nullable=False)
    is_active = Column(Boolean, default=True)
    reset_token = Column(String(255), nullable=True)
    warehouse_id = Column(Integer, ForeignKey("warehouses.id"), nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    warehouse = relationship("Warehouse", back_populates="staff", foreign_keys=[warehouse_id])
    notifications = relationship("Notification", back_populates="user")

class Warehouse(Base):
    __tablename__ = "warehouses"
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(255), nullable=False)
    code = Column(String(50), unique=True, nullable=False, index=True)
    address = Column(Text, nullable=False)
    capacity = Column(Float, nullable=False)
    current_utilization = Column(Float, default=0.0)
    status = Column(Enum(WarehouseStatus), default=WarehouseStatus.active)
    manager_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    manager = relationship("User", foreign_keys=[manager_id])
    staff = relationship("User", back_populates="warehouse", foreign_keys=[User.warehouse_id])
    inventory = relationship("Inventory", back_populates="warehouse")
    purchase_orders = relationship("PurchaseOrder", back_populates="warehouse")
    transfers_out = relationship("StockTransfer", back_populates="source_warehouse", foreign_keys="StockTransfer.source_warehouse_id")
    transfers_in = relationship("StockTransfer", back_populates="destination_warehouse", foreign_keys="StockTransfer.destination_warehouse_id")

class Supplier(Base):
    __tablename__ = "suppliers"
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(255), nullable=False, index=True)
    contact_person = Column(String(255), nullable=False)
    email = Column(String(255), nullable=False)
    phone = Column(String(20), nullable=False)
    gst_number = Column(String(50), nullable=True)
    address = Column(Text, nullable=True)
    rating = Column(Float, default=5.0)
    status = Column(Enum(SupplierStatus), default=SupplierStatus.active)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    purchase_orders = relationship("PurchaseOrder", back_populates="supplier")

class Product(Base):
    __tablename__ = "products"
    id = Column(Integer, primary_key=True, index=True)
    sku = Column(String(100), unique=True, nullable=False, index=True)
    name = Column(String(255), nullable=False, index=True)
    category = Column(String(100), nullable=True, index=True)
    brand = Column(String(100), nullable=True)
    unit = Column(String(50), default="pcs")
    cost_price = Column(Float, nullable=False, default=0.0)
    selling_price = Column(Float, nullable=False, default=0.0)
    reorder_level = Column(Float, default=10.0)
    barcode = Column(String(100), nullable=True)
    description = Column(Text, nullable=True)
    status = Column(Enum(ProductStatus), default=ProductStatus.active)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    inventory = relationship("Inventory", back_populates="product")
    po_items = relationship("POItem", back_populates="product")
    transfer_items = relationship("TransferItem", back_populates="product")
    alerts = relationship("Alert", back_populates="product")
    movements = relationship("StockMovement", back_populates="product")

class Inventory(Base):
    __tablename__ = "inventory"
    id = Column(Integer, primary_key=True, index=True)
    product_id = Column(Integer, ForeignKey("products.id"), nullable=False)
    warehouse_id = Column(Integer, ForeignKey("warehouses.id"), nullable=False)
    available_quantity = Column(Float, default=0.0)
    reserved_quantity = Column(Float, default=0.0)
    damaged_quantity = Column(Float, default=0.0)
    last_updated = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    created_at = Column(DateTime, default=datetime.utcnow)
    product = relationship("Product", back_populates="inventory")
    warehouse = relationship("Warehouse", back_populates="inventory")

class StockMovement(Base):
    __tablename__ = "stock_movements"
    id = Column(Integer, primary_key=True, index=True)
    product_id = Column(Integer, ForeignKey("products.id"), nullable=False)
    warehouse_id = Column(Integer, ForeignKey("warehouses.id"), nullable=False)
    movement_type = Column(Enum(StockMovementType), nullable=False)
    quantity = Column(Float, nullable=False)
    reference_id = Column(Integer, nullable=True)
    reference_type = Column(String(50), nullable=True)
    notes = Column(Text, nullable=True)
    performed_by = Column(Integer, ForeignKey("users.id"), nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    product = relationship("Product", back_populates="movements")
    performer = relationship("User")

class PurchaseOrder(Base):
    __tablename__ = "purchase_orders"
    id = Column(Integer, primary_key=True, index=True)
    po_number = Column(String(50), unique=True, nullable=False, index=True)
    supplier_id = Column(Integer, ForeignKey("suppliers.id"), nullable=False)
    warehouse_id = Column(Integer, ForeignKey("warehouses.id"), nullable=False)
    status = Column(Enum(POStatus), default=POStatus.draft)
    order_date = Column(DateTime, default=datetime.utcnow)
    expected_delivery_date = Column(DateTime, nullable=True)
    total_amount = Column(Float, default=0.0)
    notes = Column(Text, nullable=True)
    created_by = Column(Integer, ForeignKey("users.id"), nullable=False)
    approved_by = Column(Integer, ForeignKey("users.id"), nullable=True)
    approved_at = Column(DateTime, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    supplier = relationship("Supplier", back_populates="purchase_orders")
    warehouse = relationship("Warehouse", back_populates="purchase_orders")
    creator = relationship("User", foreign_keys=[created_by])
    approver = relationship("User", foreign_keys=[approved_by])
    items = relationship("POItem", back_populates="purchase_order", cascade="all, delete-orphan")
    receipts = relationship("GoodsReceipt", back_populates="purchase_order")

class POItem(Base):
    __tablename__ = "po_items"
    id = Column(Integer, primary_key=True, index=True)
    purchase_order_id = Column(Integer, ForeignKey("purchase_orders.id"), nullable=False)
    product_id = Column(Integer, ForeignKey("products.id"), nullable=False)
    quantity_ordered = Column(Float, nullable=False)
    quantity_received = Column(Float, default=0.0)
    unit_price = Column(Float, nullable=False)
    total_price = Column(Float, nullable=False)
    purchase_order = relationship("PurchaseOrder", back_populates="items")
    product = relationship("Product", back_populates="po_items")

class GoodsReceipt(Base):
    __tablename__ = "goods_receipts"
    id = Column(Integer, primary_key=True, index=True)
    purchase_order_id = Column(Integer, ForeignKey("purchase_orders.id"), nullable=False)
    received_by = Column(Integer, ForeignKey("users.id"), nullable=False)
    receipt_date = Column(DateTime, default=datetime.utcnow)
    notes = Column(Text, nullable=True)
    items = Column(JSON, nullable=False)
    purchase_order = relationship("PurchaseOrder", back_populates="receipts")
    receiver = relationship("User")

class StockTransfer(Base):
    __tablename__ = "stock_transfers"
    id = Column(Integer, primary_key=True, index=True)
    transfer_number = Column(String(50), unique=True, nullable=False, index=True)
    source_warehouse_id = Column(Integer, ForeignKey("warehouses.id"), nullable=False)
    destination_warehouse_id = Column(Integer, ForeignKey("warehouses.id"), nullable=False)
    status = Column(Enum(TransferStatus), default=TransferStatus.requested)
    requested_by = Column(Integer, ForeignKey("users.id"), nullable=False)
    approved_by = Column(Integer, ForeignKey("users.id"), nullable=True)
    approved_at = Column(DateTime, nullable=True)
    received_at = Column(DateTime, nullable=True)
    notes = Column(Text, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    source_warehouse = relationship("Warehouse", back_populates="transfers_out", foreign_keys=[source_warehouse_id])
    destination_warehouse = relationship("Warehouse", back_populates="transfers_in", foreign_keys=[destination_warehouse_id])
    requester = relationship("User", foreign_keys=[requested_by])
    approver = relationship("User", foreign_keys=[approved_by])
    items = relationship("TransferItem", back_populates="transfer", cascade="all, delete-orphan")

class TransferItem(Base):
    __tablename__ = "transfer_items"
    id = Column(Integer, primary_key=True, index=True)
    transfer_id = Column(Integer, ForeignKey("stock_transfers.id"), nullable=False)
    product_id = Column(Integer, ForeignKey("products.id"), nullable=False)
    quantity = Column(Float, nullable=False)
    transfer = relationship("StockTransfer", back_populates="items")
    product = relationship("Product", back_populates="transfer_items")

class Alert(Base):
    __tablename__ = "alerts"
    id = Column(Integer, primary_key=True, index=True)
    product_id = Column(Integer, ForeignKey("products.id"), nullable=False)
    warehouse_id = Column(Integer, ForeignKey("warehouses.id"), nullable=True)
    alert_type = Column(Enum(AlertType), nullable=False)
    current_quantity = Column(Float, nullable=True)
    message = Column(Text, nullable=False)
    is_acknowledged = Column(Boolean, default=False)
    acknowledged_by = Column(Integer, ForeignKey("users.id"), nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    product = relationship("Product", back_populates="alerts")

class Notification(Base):
    __tablename__ = "notifications"
    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    title = Column(String(255), nullable=False)
    message = Column(Text, nullable=False)
    notification_type = Column(String(50), nullable=False)
    is_read = Column(Boolean, default=False)
    reference_id = Column(Integer, nullable=True)
    reference_type = Column(String(50), nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    user = relationship("User", back_populates="notifications")
