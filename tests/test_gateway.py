import httpx

BASE = "http://localhost:8000"


def test_login_success(client):
    r = client.post(f"{BASE}/auth/login", json={"username": "admin", "password": "admin123"})
    assert r.status_code == 200
    data = r.json()
    assert "access_token" in data
    assert data["token_type"] == "bearer"
    assert data["user"]["username"] == "admin"
    assert data["user"]["role"] == "admin"


def test_login_invalid_credentials(client):
    r = client.post(f"{BASE}/auth/login", json={"username": "admin", "password": "wrong"})
    assert r.status_code == 401
    assert "Invalid credentials" in r.json()["detail"]


def test_proxy_auth_required(client):
    r = client.get(f"{BASE}/api/customers/customers")
    assert r.status_code == 401
    assert "Missing token" in r.json()["detail"]


def test_proxy_route_customers(client, auth_headers):
    r = client.get(f"{BASE}/api/customers/customers?page=1&limit=2", headers=auth_headers)
    assert r.status_code == 200
    data = r.json()
    assert "customers" in data
    assert len(data["customers"]) <= 2


def test_health_aggregator(client, auth_headers):
    r = client.get(f"{BASE}/health", headers=auth_headers)
    assert r.status_code == 200
    data = r.json()
    assert data["gateway"] == "healthy"
    assert data["services"]["customers"] == "healthy"
    assert data["services"]["products"] == "healthy"
    assert data["services"]["orders"] == "healthy"
    assert data["services"]["notifications"] == "healthy"
