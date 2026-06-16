import httpx
import pytest

BASE = {
    "gateway": "http://localhost:8000",
    "customers": "http://localhost:8001",
    "products": "http://localhost:8002",
    "orders": "http://localhost:8003",
    "notifications": "http://localhost:8004",
}

@pytest.fixture
def client():
    with httpx.Client(timeout=10) as c:
        yield c

@pytest.fixture
def admin_token(client):
    r = client.post(f"{BASE['gateway']}/auth/login", json={"username": "admin", "password": "admin123"})
    return r.json()["access_token"]

@pytest.fixture
def auth_headers(admin_token):
    return {"Authorization": f"Bearer {admin_token}"}
