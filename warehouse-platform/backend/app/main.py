from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.api.routes import auth, warehouses, suppliers, products, inventory, purchase_orders, transfers, analytics, websockets

app = FastAPI(
    title="WarehouseIQ — Inventory & Procurement Management Platform",
    description="""
## Warehouse Inventory & Procurement Management Platform

### Roles
- **Super Admin** — Full access
- **Warehouse Manager** — Inventory, POs, transfers, receiving
- **Inventory Staff** — Stock in/out, adjustments
- **Procurement Officer** — Suppliers, purchase orders

### Quick Start
1. `POST /auth/register` — create super_admin user
2. `POST /auth/login` — get JWT token
3. Click **Authorize** → paste token
4. Create warehouse → add products → manage inventory
""",
    version="1.0.0",
    docs_url="/docs",
    redoc_url="/redoc",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(warehouses.router)
app.include_router(suppliers.router)
app.include_router(products.router)
app.include_router(inventory.router)
app.include_router(purchase_orders.router)
app.include_router(transfers.router)
app.include_router(analytics.alerts_router)
app.include_router(analytics.notifications_router)
app.include_router(analytics.analytics_router)
app.include_router(websockets.router)


@app.get("/", tags=["Health"])
def root():
    return {"status": "ok", "platform": "WarehouseIQ", "version": "1.0.0"}


@app.get("/health", tags=["Health"])
def health():
    return {"status": "healthy"}


from app.db.session import engine, Base
from app.models import models as _models  # noqa

try:
    Base.metadata.create_all(bind=engine)
    print("✅ Database tables created / verified")
except Exception as e:
    print(f"⚠️  DB not reachable: {e}")
