import os, httpx, logging
from datetime import datetime, timedelta
from contextlib import asynccontextmanager
from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from pydantic import BaseModel
from jose import jwt, JWTError
from passlib.context import CryptContext

logging.basicConfig(level=logging.INFO, format="%(levelname)s | %(name)s | %(message)s")
logger = logging.getLogger("gateway")

SECRET_KEY = os.getenv("JWT_SECRET_KEY", "crm-soa-secret-key-2024")
ALGORITHM = os.getenv("JWT_ALGORITHM", "HS256")
ACCESS_TOKEN_EXPIRE = int(os.getenv("JWT_ACCESS_TOKEN_EXPIRE_HOURS", "24"))

CUSTOMERS_SERVICE = os.getenv("CUSTOMERS_SERVICE", "http://localhost:8001")
PRODUCTS_SERVICE = os.getenv("PRODUCTS_SERVICE", "http://localhost:8002")
ORDERS_SERVICE = os.getenv("ORDERS_SERVICE", "http://localhost:8003")
NOTIFICATIONS_SERVICE = os.getenv("NOTIFICATIONS_SERVICE", "http://localhost:8004")

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")

USERS_DB = {
    "admin": {
        "name": "Admin User",
        "password": pwd_context.hash("admin123"),
        "role": "admin",
    },
    "user": {
        "name": "Demo User",
        "password": pwd_context.hash("user123"),
        "role": "user",
    },
}

_http_client: httpx.AsyncClient | None = None

def get_http_client() -> httpx.AsyncClient:
    global _http_client
    if _http_client is None:
        _http_client = httpx.AsyncClient(timeout=30.0)
    return _http_client

@asynccontextmanager
async def lifespan(app: FastAPI):
    global _http_client
    logger.info("Gateway starting — shared httpx client pool created")
    _http_client = httpx.AsyncClient(timeout=30.0)
    yield
    await _http_client.aclose()
    logger.info("Gateway shutting down — httpx client pool closed")

app = FastAPI(title="CRM API Gateway", version="1.0.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class LoginRequest(BaseModel):
    username: str
    password: str


def create_token(username: str):
    user = USERS_DB.get(username)
    expire = datetime.utcnow() + timedelta(hours=ACCESS_TOKEN_EXPIRE)
    payload = {
        "sub": username, "name": user["name"], "role": user["role"],
        "exp": expire,
    }
    return jwt.encode(payload, SECRET_KEY, algorithm=ALGORITHM)


def verify_token(auth_header: str) -> dict:
    if not auth_header.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Missing token")
    try:
        return jwt.decode(auth_header[7:], SECRET_KEY, algorithms=[ALGORITHM])
    except JWTError:
        raise HTTPException(status_code=401, detail="Invalid or expired token")


@app.post("/auth/login")
async def login(data: LoginRequest):
    logger.info("POST /auth/login -> %s", data.username)
    user = USERS_DB.get(data.username)
    if not user or not pwd_context.verify(data.password, user["password"]):
        raise HTTPException(status_code=401, detail="Invalid credentials")
    token = create_token(data.username)
    return {
        "access_token": token,
        "token_type": "bearer",
        "user": {
            "username": data.username,
            "name": user["name"],
            "role": user["role"],
        },
    }


@app.get("/auth/verify")
async def verify_token_endpoint(request: Request):
    payload = verify_token(request.headers.get("Authorization", ""))
    return {"valid": True, "user": payload.get("sub"), "name": payload.get("name")}


SERVICE_MAP = {
    "customers": CUSTOMERS_SERVICE,
    "products": PRODUCTS_SERVICE,
    "orders": ORDERS_SERVICE,
    "notifications": NOTIFICATIONS_SERVICE,
}


@app.post("/api/{service}/{path:path}")
@app.get("/api/{service}/{path:path}")
@app.put("/api/{service}/{path:path}")
@app.patch("/api/{service}/{path:path}")
@app.delete("/api/{service}/{path:path}")
async def proxy(service: str, path: str, request: Request):
    verify_token(request.headers.get("Authorization", ""))
    base_url = SERVICE_MAP.get(service)
    if not base_url:
        raise HTTPException(status_code=404, detail=f"Service '{service}' not found")
    target_url = f"{base_url}/{path}"
    if request.url.query:
        target_url += f"?{request.url.query}"
    logger.info("%s /api/%s/%s", request.method, service, path)
    body = await request.body()
    client = get_http_client()
    try:
        resp = await client.request(
            method=request.method,
            url=target_url,
            content=body,
            headers={"Content-Type": "application/json"},
        )
        content = resp.json() if resp.content else {}
        return JSONResponse(content=content, status_code=resp.status_code)
    except httpx.TimeoutException:
        raise HTTPException(status_code=504, detail=f"Service '{service}' timeout")
    except httpx.RequestError as e:
        raise HTTPException(status_code=502, detail=f"Service '{service}' unavailable: {str(e)}")


@app.post("/api/seed")
async def seed_all(request: Request):
    verify_token(request.headers.get("Authorization", ""))
    logger.info("POST /api/seed")
    results = {}
    client = get_http_client()
    for name, path, url in [
        ("customers", "customers/seed", CUSTOMERS_SERVICE),
        ("products", "products/seed", PRODUCTS_SERVICE),
        ("orders", "orders/seed", ORDERS_SERVICE),
    ]:
        try:
            r = await client.post(f"{url}/{path}", timeout=10)
            results[name] = r.json()
        except Exception as e:
            results[name] = {"error": str(e)}
    try:
        r = await client.post(f"{NOTIFICATIONS_SERVICE}/notifications/test", timeout=10)
        results["notifications"] = r.json()
    except Exception as e:
        results["notifications"] = {"error": str(e)}
    return results


@app.get("/health")
async def health():
    services_status = {}
    client = get_http_client()
    for name, url in [
        ("customers", CUSTOMERS_SERVICE),
        ("products", PRODUCTS_SERVICE),
        ("orders", ORDERS_SERVICE),
        ("notifications", NOTIFICATIONS_SERVICE),
    ]:
        try:
            r = await client.get(f"{url}/health", timeout=3)
            services_status[name] = "healthy" if r.status_code == 200 else "degraded"
        except Exception:
            services_status[name] = "down"
    return {
        "gateway": "healthy",
        "services": services_status,
        "timestamp": datetime.utcnow().isoformat(),
    }


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
