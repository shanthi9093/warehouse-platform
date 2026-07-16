# WarehouseIQ — Inventory & Procurement Management Platform

A complete backend + frontend platform for managing warehouses, inventory, suppliers, purchase orders, stock transfers, procurement workflows, low stock alerts, and analytics.

---

## Stack

**Backend:** FastAPI · SQLAlchemy · SQLite (dev) / PostgreSQL (prod) · Redis · Celery · WebSockets · JWT  
**Frontend:** React 18 · TypeScript · Vite · Zustand · Recharts · Lucide

---

## Run Locally (SQLite — no database install needed)

### Backend
```powershell
cd backend
pip install -r requirements.txt
python -m uvicorn app.main:app --reload
```
API: http://localhost:8000  
Swagger: http://localhost:8000/docs

### Frontend
```powershell
cd frontend
npm install --legacy-peer-deps
npm run dev
```
UI: http://localhost:5173

---

## First-Time Setup

Register your super admin via Swagger (`POST /auth/register`):
```json
{ "email": "admin@company.com", "full_name": "Admin", "password": "password123", "role": "super_admin" }
```

Then log in at http://localhost:5173.

---

## Demo Accounts (register each one)

| Role | Email | Password |
|------|-------|----------|
| Super Admin | admin@warehouse.com | password123 |
| WH Manager | manager@warehouse.com | password123 |
| Procurement | procurement@warehouse.com | password123 |
| Inv. Staff | staff@warehouse.com | password123 |

---

## Roles & Permissions

| Action | Super Admin | WH Manager | Procurement | Inv. Staff |
|--------|:-----------:|:----------:|:-----------:|:----------:|
| Create Warehouse | ✅ | ❌ | ❌ | ❌ |
| Create Product | ✅ | ✅ | ❌ | ❌ |
| Create Supplier | ✅ | ❌ | ✅ | ❌ |
| Stock In/Out/Adjust | ✅ | ✅ | ✅ | ✅ |
| Create Purchase Order | ✅ | ❌ | ✅ | ❌ |
| Approve Purchase Order | ✅ | ✅ | ❌ | ❌ |
| Receive Goods | ✅ | ✅ | ❌ | ❌ |
| Create Transfer | ✅ | ✅ | ✅ | ✅ |
| Approve Transfer | ✅ | ✅ | ❌ | ❌ |
| View Analytics | ✅ | ✅ | ✅ | ✅ |

---

## Example Workflow

```
1. Super Admin creates a Warehouse
2. Super Admin creates Products (SKU auto-barcoded)
3. Procurement Officer adds a Supplier
4. Procurement Officer creates a Purchase Order (draft)
5. Procurement Officer submits PO for approval
6. WH Manager approves the PO
7. WH Manager receives goods → inventory auto-updated
8. Inventory Staff does Stock Out for sales
9. System auto-generates Low Stock Alert when qty ≤ reorder level
10. Any user creates a Transfer request between warehouses
11. WH Manager approves → receives transfer → inventory updated
12. Analytics dashboard shows value, turnover, supplier performance
```

---

## API Endpoints

### Auth
```
POST /auth/register         Register new user
POST /auth/login            Login → get JWT tokens
POST /auth/refresh          Refresh access token
POST /auth/reset-password/request
POST /auth/reset-password
```

### Warehouses `[Super Admin]`
```
POST   /warehouses
GET    /warehouses
GET    /warehouses/{id}
PUT    /warehouses/{id}
DELETE /warehouses/{id}     → disables warehouse
```

### Suppliers `[Super Admin, Procurement]`
```
POST   /suppliers
GET    /suppliers
PUT    /suppliers/{id}
DELETE /suppliers/{id}      → suspends supplier
```

### Products `[Super Admin, WH Manager]`
```
POST   /products            → auto-generates barcode
GET    /products
PUT    /products/{id}
DELETE /products/{id}       → archives product
```

### Inventory `[All roles]`
```
GET    /inventory
POST   /inventory/stock-in
POST   /inventory/stock-out
POST   /inventory/adjust
GET    /inventory/history
```

### Purchase Orders
```
POST   /purchase-orders               [Procurement+]
GET    /purchase-orders
GET    /purchase-orders/{id}
POST   /purchase-orders/{id}/submit   [Procurement+]
POST   /purchase-orders/{id}/approve  [Manager+]
POST   /purchase-orders/{id}/receive  [Manager+]
DELETE /purchase-orders/{id}          → cancel
```

### Stock Transfers
```
POST   /transfers                     [All]
GET    /transfers
POST   /transfers/{id}/approve        [Manager+]
POST   /transfers/{id}/reject         [Manager+]
POST   /transfers/{id}/receive        [Manager+]
```

### Alerts & Notifications
```
GET    /alerts
PUT    /alerts/{id}/acknowledge
GET    /notifications
POST   /notifications/{id}/read
```

### Analytics
```
GET    /analytics/dashboard
GET    /analytics/inventory
GET    /analytics/suppliers
GET    /analytics/warehouses
```

### WebSockets
```
WS     /ws/inventory?token=<jwt>
WS     /ws/alerts?token=<jwt>
WS     /ws/transfers?token=<jwt>
```

---

## Background Jobs (Celery)

| Task | Schedule | Description |
|------|----------|-------------|
| `check_low_stock_alerts` | Every hour | Scan inventory, generate alerts |
| `daily_inventory_report` | Daily | Notify managers with value summary |
| `calculate_supplier_performance` | Daily | Update supplier ratings |

---

## Testing

```powershell
cd backend
pytest tests/ -v
```

**41 tests** covering: Auth, RBAC, Warehouses, Products, Inventory workflow, Purchase Order approval workflow (draft→submit→approve→receive→inventory updated), Stock Transfer workflow (request→approve→receive→inventory balanced), Analytics, Alerts.

---

## Docker

```powershell
docker compose up --build
```

Services: Postgres, Redis, FastAPI backend, Celery worker, Celery beat scheduler, React frontend.
