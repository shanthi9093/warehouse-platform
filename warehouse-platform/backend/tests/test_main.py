"""WarehouseIQ Unit Tests — run: pytest tests/ -v"""
import os, sys
os.environ["DATABASE_URL"] = "sqlite:///./test_warehouse.db"
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

import pytest
from fastapi.testclient import TestClient
from app.main import app as fastapi_app
from app.db.session import engine, Base


@pytest.fixture(scope="module")
def client():
    Base.metadata.create_all(bind=engine)
    yield TestClient(fastapi_app)
    Base.metadata.drop_all(bind=engine)
    for f in ["./test_warehouse.db"]:
        if os.path.exists(f): os.remove(f)


def make_headers(client, email, password="password123"):
    r = client.post("/auth/login", json={"email": email, "password": password})
    return {"Authorization": f"Bearer {r.json()['access_token']}"}


@pytest.fixture(scope="module")
def admin_h(client):
    client.post("/auth/register", json={"email": "admin@wh.example.com", "full_name": "Admin User", "password": "password123", "role": "super_admin"})
    return make_headers(client, "admin@wh.example.com")


@pytest.fixture(scope="module")
def manager_h(client):
    client.post("/auth/register", json={"email": "manager@wh.example.com", "full_name": "Manager User", "password": "password123", "role": "warehouse_manager"})
    return make_headers(client, "manager@wh.example.com")


@pytest.fixture(scope="module")
def procurement_h(client):
    client.post("/auth/register", json={"email": "proc@wh.example.com", "full_name": "Procurement User", "password": "password123", "role": "procurement_officer"})
    return make_headers(client, "proc@wh.example.com")


@pytest.fixture(scope="module")
def staff_h(client):
    client.post("/auth/register", json={"email": "staff@wh.example.com", "full_name": "Staff User", "password": "password123", "role": "inventory_staff"})
    return make_headers(client, "staff@wh.example.com")


# ── Auth ──────────────────────────────────────────────────────────────────────
class TestAuth:
    def test_register(self, client):
        r = client.post("/auth/register", json={"email": "new@wh.example.com", "full_name": "New User", "password": "password123"})
        assert r.status_code == 201

    def test_duplicate_email(self, client):
        client.post("/auth/register", json={"email": "dup@wh.example.com", "full_name": "Dup User", "password": "password123"})
        r = client.post("/auth/register", json={"email": "dup@wh.example.com", "full_name": "Dup Two", "password": "password123"})
        assert r.status_code == 400

    def test_login_bad_password(self, client):
        r = client.post("/auth/login", json={"email": "admin@wh.example.com", "password": "wrong"})
        assert r.status_code == 401

    def test_refresh_token(self, client, admin_h):
        r = client.post("/auth/login", json={"email": "admin@wh.example.com", "password": "password123"})
        rt = r.json()["refresh_token"]
        r2 = client.post("/auth/refresh", json={"refresh_token": rt})
        assert r2.status_code == 200 and "access_token" in r2.json()

    def test_password_reset(self, client):
        r = client.post("/auth/reset-password/request", json={"email": "admin@wh.example.com"})
        assert r.status_code == 200
        token = r.json().get("token")
        r2 = client.post("/auth/reset-password", json={"token": token, "new_password": "newpass123"})
        assert r2.status_code == 200
        # Reset back
        r3 = client.post("/auth/reset-password/request", json={"email": "admin@wh.example.com"})
        t2 = r3.json().get("token")
        client.post("/auth/reset-password", json={"token": t2, "new_password": "password123"})


# ── RBAC ──────────────────────────────────────────────────────────────────────
class TestRBAC:
    def test_unauthenticated_blocked(self, client):
        assert client.get("/warehouses").status_code in (401, 403)

    def test_staff_cannot_create_warehouse(self, client, staff_h):
        r = client.post("/warehouses", headers=staff_h, json={"name": "X", "code": "X1", "address": "X St", "capacity": 100})
        assert r.status_code == 403

    def test_staff_cannot_create_product(self, client, staff_h):
        r = client.post("/products", headers=staff_h, json={"sku": "RBAC-001", "name": "X", "cost_price": 1, "selling_price": 2})
        assert r.status_code == 403

    def test_staff_cannot_create_supplier(self, client, staff_h):
        r = client.post("/suppliers", headers=staff_h, json={"name": "X", "contact_person": "X", "email": "x@x.example.com", "phone": "1"})
        assert r.status_code == 403

    def test_admin_can_create_warehouse(self, client, admin_h):
        r = client.post("/warehouses", headers=admin_h, json={"name": "RBAC WH", "code": "WH-RBAC", "address": "Rbac St", "capacity": 100})
        assert r.status_code == 201


# ── Warehouses ────────────────────────────────────────────────────────────────
class TestWarehouses:
    def test_create(self, client, admin_h):
        r = client.post("/warehouses", headers=admin_h, json={"name": "Alpha WH", "code": "WH-ALPHA", "address": "1 Alpha St", "capacity": 2000})
        assert r.status_code == 201 and r.json()["code"] == "WH-ALPHA"

    def test_duplicate_code(self, client, admin_h):
        client.post("/warehouses", headers=admin_h, json={"name": "Dup", "code": "WH-DUP", "address": "Dup St", "capacity": 100})
        r = client.post("/warehouses", headers=admin_h, json={"name": "Dup2", "code": "WH-DUP", "address": "Dup St", "capacity": 100})
        assert r.status_code == 400

    def test_list_and_update(self, client, admin_h):
        r = client.get("/warehouses", headers=admin_h)
        assert r.status_code == 200 and isinstance(r.json(), list)
        wh_id = r.json()[0]["id"]
        r2 = client.put(f"/warehouses/{wh_id}", headers=admin_h, json={"capacity": 9999})
        assert r2.status_code == 200 and r2.json()["capacity"] == 9999

    def test_disable(self, client, admin_h):
        wh = client.post("/warehouses", headers=admin_h, json={"name": "Disable WH", "code": "WH-DEL", "address": "Del St", "capacity": 50}).json()
        r = client.delete(f"/warehouses/{wh['id']}", headers=admin_h)
        assert r.status_code == 204


# ── Products ──────────────────────────────────────────────────────────────────
class TestProducts:
    def test_create_with_barcode(self, client, manager_h):
        r = client.post("/products", headers=manager_h, json={"sku": "PROD-001", "name": "Industrial Bolt", "category": "Hardware", "cost_price": 2.5, "selling_price": 4.99, "reorder_level": 100})
        assert r.status_code == 201 and r.json()["barcode"] is not None

    def test_duplicate_sku(self, client, manager_h):
        client.post("/products", headers=manager_h, json={"sku": "DUP-SKU", "name": "D", "cost_price": 1, "selling_price": 2})
        r = client.post("/products", headers=manager_h, json={"sku": "DUP-SKU", "name": "D2", "cost_price": 1, "selling_price": 2})
        assert r.status_code == 400

    def test_search(self, client, manager_h):
        client.post("/products", headers=manager_h, json={"sku": "SRCH-001", "name": "SearchableWidget", "cost_price": 5, "selling_price": 10})
        r = client.get("/products?search=Searchable", headers=manager_h)
        assert r.status_code == 200 and len(r.json()) >= 1

    def test_archive(self, client, manager_h):
        p = client.post("/products", headers=manager_h, json={"sku": "ARCH-001", "name": "Archivable", "cost_price": 1, "selling_price": 2}).json()
        assert client.delete(f"/products/{p['id']}", headers=manager_h).status_code == 204


# ── Inventory ─────────────────────────────────────────────────────────────────
class TestInventory:
    @pytest.fixture(scope="class")
    def setup(self, client, admin_h, manager_h):
        wh = client.post("/warehouses", headers=admin_h, json={"name": "Inv WH", "code": "WH-INV2", "address": "Inv St", "capacity": 5000}).json()
        prod = client.post("/products", headers=manager_h, json={"sku": "INV-001", "name": "Test Widget", "cost_price": 1.0, "selling_price": 2.0, "reorder_level": 10}).json()
        return {"wh_id": wh["id"], "prod_id": prod["id"]}

    def test_stock_in(self, client, staff_h, setup):
        r = client.post("/inventory/stock-in", headers=staff_h, json={"product_id": setup["prod_id"], "warehouse_id": setup["wh_id"], "quantity": 100})
        assert r.status_code == 200 and r.json()["available_quantity"] == 100

    def test_stock_out(self, client, staff_h, setup):
        r = client.post("/inventory/stock-out", headers=staff_h, json={"product_id": setup["prod_id"], "warehouse_id": setup["wh_id"], "quantity": 20})
        assert r.status_code == 200 and r.json()["available_quantity"] == 80

    def test_insufficient_stock(self, client, staff_h, setup):
        r = client.post("/inventory/stock-out", headers=staff_h, json={"product_id": setup["prod_id"], "warehouse_id": setup["wh_id"], "quantity": 9999})
        assert r.status_code == 400

    def test_adjust(self, client, staff_h, setup):
        r = client.post("/inventory/adjust", headers=staff_h, json={"product_id": setup["prod_id"], "warehouse_id": setup["wh_id"], "new_quantity": 50})
        assert r.status_code == 200 and r.json()["available_quantity"] == 50

    def test_low_stock_alert_generated(self, client, staff_h, setup):
        client.post("/inventory/stock-out", headers=staff_h, json={"product_id": setup["prod_id"], "warehouse_id": setup["wh_id"], "quantity": 45})
        r = client.get("/alerts", headers=staff_h)
        assert r.status_code == 200
        assert any(a["alert_type"] == "low_stock" for a in r.json())

    def test_history(self, client, staff_h, setup):
        r = client.get(f"/inventory/history?product_id={setup['prod_id']}", headers=staff_h)
        assert r.status_code == 200 and len(r.json()) >= 1


# ── Purchase Orders ───────────────────────────────────────────────────────────
class TestPurchaseOrders:
    @pytest.fixture(scope="class")
    def setup(self, client, admin_h, manager_h, procurement_h):
        wh = client.post("/warehouses", headers=admin_h, json={"name": "PO WH", "code": "WH-PO2", "address": "PO St", "capacity": 1000}).json()
        sup = client.post("/suppliers", headers=procurement_h, json={"name": "Best Supplier", "contact_person": "Alice", "email": "alice@sup.example.com", "phone": "555-0001"}).json()
        prod = client.post("/products", headers=manager_h, json={"sku": "PO-PROD-01", "name": "Widget Pro", "cost_price": 10.0, "selling_price": 25.0, "reorder_level": 5}).json()
        return {"wh_id": wh["id"], "sup_id": sup["id"], "prod_id": prod["id"]}

    def test_create_po(self, client, procurement_h, setup):
        r = client.post("/purchase-orders", headers=procurement_h, json={"supplier_id": setup["sup_id"], "warehouse_id": setup["wh_id"], "items": [{"product_id": setup["prod_id"], "quantity_ordered": 50, "unit_price": 10.0}]})
        assert r.status_code == 201 and r.json()["status"] == "draft" and r.json()["total_amount"] == 500.0
        setup["po_id"] = r.json()["id"]

    def test_submit_po(self, client, procurement_h, setup):
        r = client.post(f"/purchase-orders/{setup['po_id']}/submit", headers=procurement_h)
        assert r.status_code == 200 and r.json()["status"] == "pending_approval"

    def test_approve_po(self, client, manager_h, setup):
        r = client.post(f"/purchase-orders/{setup['po_id']}/approve", headers=manager_h)
        assert r.status_code == 200 and r.json()["status"] == "approved" and r.json()["approved_by"] is not None

    def test_cannot_approve_draft(self, client, manager_h, procurement_h, setup):
        po = client.post("/purchase-orders", headers=procurement_h, json={"supplier_id": setup["sup_id"], "warehouse_id": setup["wh_id"], "items": [{"product_id": setup["prod_id"], "quantity_ordered": 5, "unit_price": 10.0}]}).json()
        r = client.post(f"/purchase-orders/{po['id']}/approve", headers=manager_h)
        assert r.status_code == 400

    def test_receive_goods_updates_inventory(self, client, manager_h, staff_h, setup):
        po = client.get(f"/purchase-orders/{setup['po_id']}", headers=manager_h).json()
        item_id = po["items"][0]["id"]
        r = client.post(f"/purchase-orders/{setup['po_id']}/receive", headers=manager_h, json={"items": [{"po_item_id": item_id, "quantity_received": 50}], "notes": "All received"})
        assert r.status_code == 200 and r.json()["status"] == "completed"
        inv = client.get(f"/inventory?product_id={setup['prod_id']}&warehouse_id={setup['wh_id']}", headers=staff_h).json()
        assert len(inv) > 0 and inv[0]["available_quantity"] >= 50


# ── Stock Transfers ───────────────────────────────────────────────────────────
class TestTransfers:
    @pytest.fixture(scope="class")
    def setup(self, client, admin_h, manager_h, staff_h):
        wh1 = client.post("/warehouses", headers=admin_h, json={"name": "Src WH", "code": "WH-SRC2", "address": "Src St", "capacity": 1000}).json()
        wh2 = client.post("/warehouses", headers=admin_h, json={"name": "Dst WH", "code": "WH-DST2", "address": "Dst St", "capacity": 1000}).json()
        prod = client.post("/products", headers=manager_h, json={"sku": "TRF-001", "name": "Transfer Item", "cost_price": 5.0, "selling_price": 10.0, "reorder_level": 5}).json()
        client.post("/inventory/stock-in", headers=staff_h, json={"product_id": prod["id"], "warehouse_id": wh1["id"], "quantity": 200})
        return {"wh1": wh1["id"], "wh2": wh2["id"], "prod": prod["id"]}

    def test_create_transfer(self, client, staff_h, setup):
        r = client.post("/transfers", headers=staff_h, json={"source_warehouse_id": setup["wh1"], "destination_warehouse_id": setup["wh2"], "items": [{"product_id": setup["prod"], "quantity": 50}]})
        assert r.status_code == 201 and r.json()["status"] == "requested" and r.json()["transfer_number"].startswith("TRF-")
        setup["trf_id"] = r.json()["id"]

    def test_same_warehouse_rejected(self, client, staff_h, setup):
        r = client.post("/transfers", headers=staff_h, json={"source_warehouse_id": setup["wh1"], "destination_warehouse_id": setup["wh1"], "items": [{"product_id": setup["prod"], "quantity": 10}]})
        assert r.status_code == 400

    def test_approve_transfer(self, client, manager_h, setup):
        r = client.post(f"/transfers/{setup['trf_id']}/approve", headers=manager_h)
        assert r.status_code == 200 and r.json()["status"] == "approved"

    def test_receive_transfer(self, client, manager_h, setup):
        r = client.post(f"/transfers/{setup['trf_id']}/receive", headers=manager_h)
        assert r.status_code == 200 and r.json()["status"] == "received"

    def test_destination_inventory_updated(self, client, staff_h, setup):
        inv = client.get(f"/inventory?product_id={setup['prod']}&warehouse_id={setup['wh2']}", headers=staff_h).json()
        assert len(inv) > 0 and inv[0]["available_quantity"] == 50

    def test_source_inventory_reduced(self, client, staff_h, setup):
        inv = client.get(f"/inventory?product_id={setup['prod']}&warehouse_id={setup['wh1']}", headers=staff_h).json()
        assert inv[0]["available_quantity"] == 150


# ── Analytics ─────────────────────────────────────────────────────────────────
class TestAnalytics:
    def test_dashboard_fields(self, client, admin_h):
        r = client.get("/analytics/dashboard", headers=admin_h)
        assert r.status_code == 200
        for f in ["total_products", "total_warehouses", "total_suppliers", "inventory_value", "low_stock_items", "out_of_stock_items", "purchase_orders_this_month", "pending_transfers", "unacknowledged_alerts"]:
            assert f in r.json()

    def test_inventory_analytics(self, client, admin_h):
        r = client.get("/analytics/inventory", headers=admin_h)
        assert r.status_code == 200 and "by_category" in r.json() and "most_moved_products" in r.json()

    def test_supplier_analytics(self, client, admin_h):
        r = client.get("/analytics/suppliers", headers=admin_h)
        assert r.status_code == 200 and isinstance(r.json(), list)

    def test_warehouse_analytics(self, client, admin_h):
        r = client.get("/analytics/warehouses", headers=admin_h)
        assert r.status_code == 200 and isinstance(r.json(), list)


# ── Alerts ────────────────────────────────────────────────────────────────────
class TestAlerts:
    def test_list_alerts(self, client, admin_h):
        r = client.get("/alerts", headers=admin_h)
        assert r.status_code == 200 and isinstance(r.json(), list)

    def test_acknowledge_alert(self, client, admin_h):
        alerts = client.get("/alerts?acknowledged=false", headers=admin_h).json()
        if alerts:
            r = client.put(f"/alerts/{alerts[0]['id']}/acknowledge", headers=admin_h)
            assert r.status_code == 200
