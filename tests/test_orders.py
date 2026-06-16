import httpx

BASE = "http://localhost:8003"


def test_health_check(client):
    r = client.get(f"{BASE}/health")
    assert r.status_code == 200
    data = r.json()
    assert data["service"] == "orders"
    assert data["status"] == "healthy"


def test_get_orders_pagination(client, auth_headers):
    r = client.get(f"{BASE}/orders?page=1&limit=5", headers=auth_headers)
    assert r.status_code == 200
    data = r.json()
    assert "orders" in data
    assert "total" in data
    assert data["page"] == 1


def test_get_order_detail(client, auth_headers):
    r = client.get(f"{BASE}/orders/1", headers=auth_headers)
    assert r.status_code == 200
    data = r.json()
    assert data["id"] == 1
    assert "items" in data
    assert "timeline" in data
    assert isinstance(data["timeline"], list)


def test_create_order_success(client, auth_headers):
    r = client.post(f"{BASE}/orders", json={
        "customer_id": 1,
        "customer_name": "Test Order",
        "shipping_address": "123 Test St",
        "items": [{
            "product_id": 1,
            "product_name": "Wireless Mouse",
            "quantity": 2,
            "unit_price": 29.99,
        }],
    }, headers=auth_headers)
    assert r.status_code == 201
    data = r.json()
    assert data["status"] == "Pending"
    assert data["message"] == "created"


def test_create_order_insufficient_stock(client, auth_headers):
    r = client.post(f"{BASE}/orders", json={
        "customer_id": 1,
        "customer_name": "Fail Order",
        "items": [{
            "product_id": 1,
            "product_name": "Wireless Mouse",
            "quantity": 999999,
            "unit_price": 29.99,
        }],
    }, headers=auth_headers)
    assert r.status_code == 400
    assert "Insufficient stock" in r.json()["detail"]


def test_update_order_status(client, auth_headers):
    r = client.put(f"{BASE}/orders/1/status", json={"status": "Shipped"}, headers=auth_headers)
    assert r.status_code == 200
    data = r.json()
    assert data["status"] == "Shipped"
    assert data["updated"] is True


def test_daily_stats(client, auth_headers):
    r = client.get(f"{BASE}/orders/daily-stats?days=7", headers=auth_headers)
    assert r.status_code == 200
    data = r.json()
    assert "stats" in data
    assert isinstance(data["stats"], list)
