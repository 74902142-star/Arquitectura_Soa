import httpx

BASE = "http://localhost:8001"


def test_health_check(client):
    r = client.get(f"{BASE}/health")
    assert r.status_code == 200
    data = r.json()
    assert data["service"] == "customers"
    assert data["status"] == "healthy"


def test_get_customers_pagination(client, auth_headers):
    r = client.get(f"{BASE}/customers?page=1&limit=5", headers=auth_headers)
    assert r.status_code == 200
    data = r.json()
    assert "customers" in data
    assert "total" in data
    assert data["page"] == 1
    assert data["limit"] == 5
    assert isinstance(data["customers"], list)


def test_get_customer_by_id(client, auth_headers):
    r = client.get(f"{BASE}/customers/1", headers=auth_headers)
    assert r.status_code == 200
    data = r.json()
    assert data["id"] == 1
    assert "name" in data
    assert "email" in data
    assert "status" in data


def test_create_customer_success(client, auth_headers):
    import time
    email = f"test-{int(time.time()*1000)}@example.com"
    r = client.post(f"{BASE}/customers", json={
        "name": "Test Customer",
        "email": email,
        "phone": "+1 555-9999",
        "company": "Test Corp",
    }, headers=auth_headers)
    assert r.status_code == 201
    data = r.json()
    assert data["status"] == "created"
    assert data["email"] == email


def test_create_customer_duplicate_email_error(client, auth_headers):
    r1 = client.post(f"{BASE}/customers", json={
        "name": "First",
        "email": "dup-test@example.com",
    }, headers=auth_headers)
    r2 = client.post(f"{BASE}/customers", json={
        "name": "Second",
        "email": "dup-test@example.com",
    }, headers=auth_headers)
    assert r2.status_code == 400
    assert "already registered" in r2.json()["detail"]


def test_update_customer(client, auth_headers):
    r = client.put(f"{BASE}/customers/1", json={
        "phone": "+1 555-0000",
    }, headers=auth_headers)
    assert r.status_code == 200
    data = r.json()
    assert data["status"] == "updated"
    assert data["id"] == 1


def test_delete_customer(client, auth_headers):
    import time
    email = f"del-{int(time.time()*1000)}@example.com"
    r1 = client.post(f"{BASE}/customers", json={
        "name": "To Delete", "email": email,
    }, headers=auth_headers)
    assert r1.status_code == 201
    cid = r1.json()["id"]
    r2 = client.delete(f"{BASE}/customers/{cid}", headers=auth_headers)
    assert r2.status_code == 200
    assert r2.json()["status"] == "deleted"
    r3 = client.get(f"{BASE}/customers/{cid}", headers=auth_headers)
    assert r3.status_code == 404


def test_search_customers(client, auth_headers):
    r = client.get(f"{BASE}/customers?search=Carlos&limit=5", headers=auth_headers)
    assert r.status_code == 200
    data = r.json()
    assert data["total"] >= 1
    assert any("Carlos" in c["name"] for c in data["customers"])
