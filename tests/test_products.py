import httpx

BASE = "http://localhost:8002"


def test_health_check(client):
    r = client.get(f"{BASE}/health")
    assert r.status_code == 200
    data = r.json()
    assert data["service"] == "products"
    assert data["status"] == "healthy"


def test_get_products_pagination(client, auth_headers):
    r = client.get(f"{BASE}/products?page=1&limit=5", headers=auth_headers)
    assert r.status_code == 200
    data = r.json()
    assert "products" in data
    assert "total" in data
    assert data["page"] == 1
    assert len(data["products"]) <= 5


def test_get_products_low_stock_filter(client, auth_headers):
    r = client.get(f"{BASE}/products?low_stock=true", headers=auth_headers)
    assert r.status_code == 200
    data = r.json()
    for p in data["products"]:
        assert p["stock"] < 20


def test_patch_stock_success(client, auth_headers):
    r = client.patch(f"{BASE}/products/1/stock", json={"stock": 999}, headers=auth_headers)
    assert r.status_code == 200
    data = r.json()
    assert data["stock"] == 999
    assert data["status"] == "updated"


def test_patch_stock_insufficient_error(client, auth_headers):
    r = client.patch(f"{BASE}/products/1/stock?deduct=true", json={"stock": 999999}, headers=auth_headers)
    assert r.status_code == 400
    assert "Insufficient stock" in r.json()["detail"]


def test_get_stats_summary(client, auth_headers):
    r = client.get(f"{BASE}/products/stats/summary", headers=auth_headers)
    assert r.status_code == 200
    data = r.json()
    assert "total" in data
    assert "in_stock" in data
    assert "low_stock" in data
    assert "out_of_stock" in data
    assert data["total"] >= 0
