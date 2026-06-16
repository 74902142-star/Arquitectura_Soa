import os, httpx, asyncio, logging
from datetime import datetime, date, timedelta
from contextlib import asynccontextmanager
from fastapi import FastAPI, HTTPException, Query
from pydantic import BaseModel
from typing import Optional, List
from sqlalchemy.ext.asyncio import create_async_engine, AsyncSession
from sqlalchemy.orm import sessionmaker, declarative_base
from sqlalchemy import Column, Integer, String, Float, DateTime, ForeignKey, select, func, and_

logging.basicConfig(level=logging.INFO, format="%(levelname)s | %(name)s | %(message)s")
logger = logging.getLogger("orders")

DATABASE_URL = os.getenv("DATABASE_URL", "postgresql+asyncpg://crm:crm_pass@localhost:5432/crm_orders")
PRODUCTS_SERVICE = os.getenv("PRODUCTS_SERVICE", "http://localhost:8002")
NOTIFICATIONS_SERVICE = os.getenv("NOTIFICATIONS_SERVICE", "http://notifications:8000")

engine = create_async_engine(DATABASE_URL, echo=False)
async_session = sessionmaker(engine, class_=AsyncSession, expire_on_commit=False)
Base = declarative_base()


class Order(Base):
    __tablename__ = "orders"
    id = Column(Integer, primary_key=True, autoincrement=True)
    order_code = Column(String(20), unique=True)
    customer_id = Column(Integer, nullable=False)
    customer_name = Column(String(255))
    total = Column(Float, default=0.0)
    status = Column(String(20), default="Pending")
    shipping_address = Column(String(500))
    created_at = Column(DateTime, default=datetime.utcnow)


class OrderItem(Base):
    __tablename__ = "order_items"
    id = Column(Integer, primary_key=True, autoincrement=True)
    order_id = Column(Integer, ForeignKey("orders.id"))
    product_id = Column(Integer, nullable=False)
    product_name = Column(String(255))
    quantity = Column(Integer, default=1)
    unit_price = Column(Float)
    subtotal = Column(Float)


class OrderStatusLog(Base):
    __tablename__ = "order_status_logs"
    id = Column(Integer, primary_key=True, autoincrement=True)
    order_id = Column(Integer, ForeignKey("orders.id"), nullable=False)
    status = Column(String(20), nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow)


app = FastAPI(title="Order Service", version="1.0.0")


class OrderItemCreate(BaseModel):
    product_id: int
    product_name: str
    quantity: int
    unit_price: float


class OrderCreate(BaseModel):
    customer_id: int
    customer_name: str
    items: List[OrderItemCreate]
    shipping_address: Optional[str] = None


class StatusUpdate(BaseModel):
    status: str


_http_client: httpx.AsyncClient | None = None

def get_http_client() -> httpx.AsyncClient:
    global _http_client
    if _http_client is None:
        _http_client = httpx.AsyncClient(timeout=10.0)
    return _http_client


@asynccontextmanager
async def lifespan(app: FastAPI):
    global _http_client
    logger.info("Orders service starting")
    _http_client = httpx.AsyncClient(timeout=10.0)
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    yield
    await _http_client.aclose()
    logger.info("Orders service shutting down")


app = FastAPI(title="Order Service", version="1.0.0", lifespan=lifespan)


async def notify_order_event(order_code: str, event: str):
    client = get_http_client()
    try:
        await client.post(
            f"{NOTIFICATIONS_SERVICE}/notifications",
            json={
                "type": "order",
                "recipient": "system@admin.internal",
                "subject": f"Order {order_code} - {event}",
                "message": f"Order {order_code} has been {event.lower()}",
            },
            timeout=5,
        )
    except Exception as e:
        logger.warning("Notification failed for order %s: %s", order_code, e)


def generate_order_code():
    import random, string
    return f"ORD-{random.randint(1000, 9999)}"


@app.get("/health")
async def health():
    return {"service": "orders", "status": "healthy"}


def parse_date(date_str: str | None) -> datetime | None:
    if not date_str:
        return None
    try:
        return datetime.fromisoformat(date_str)
    except (ValueError, TypeError):
        raise HTTPException(status_code=400, detail=f"Invalid date format: '{date_str}'. Use ISO format (YYYY-MM-DD)")


@app.get("/orders")
async def get_orders(
    page: int = 1, limit: int = 10,
    from_date: str = Query(None),
    to_date: str = Query(None),
    customer_id: int = Query(None),
):
    logger.info("GET /orders")
    async with async_session() as session:
        query = select(Order)
        from_dt = parse_date(from_date)
        to_dt = parse_date(to_date)
        if from_dt:
            query = query.where(Order.created_at >= from_dt)
        if to_dt:
            query = query.where(Order.created_at <= to_dt)
        if customer_id:
            query = query.where(Order.customer_id == customer_id)
        count_query = select(func.count()).select_from(query.subquery())
        total = (await session.execute(count_query)).scalar()
        query = query.order_by(Order.created_at.desc()).offset((page - 1) * limit).limit(limit)
        result = await session.execute(query)
        orders = result.scalars().all()
        return {
            "orders": [{
                "id": o.id, "order_code": o.order_code,
                "customer_id": o.customer_id, "customer_name": o.customer_name,
                "total": o.total, "status": o.status,
                "shipping_address": o.shipping_address,
                "created_at": o.created_at.isoformat(),
            } for o in orders],
            "total": total, "page": page, "limit": limit,
        }


@app.get("/orders/daily-stats")
async def daily_stats(days: int = 7):
    logger.info("GET /orders/daily-stats?days=%d", days)
    async with async_session() as session:
        since = datetime.utcnow() - timedelta(days=days)
        query = select(
            func.date(Order.created_at).label("date"),
            func.count(Order.id).label("count"),
            func.coalesce(func.sum(Order.total), 0).label("revenue"),
        ).where(Order.created_at >= since).group_by(func.date(Order.created_at)).order_by(func.date(Order.created_at))
        result = await session.execute(query)
        stats = result.all()
        return {"stats": [{"date": str(s.date), "count": s.count, "revenue": float(s.revenue)} for s in stats]}


@app.get("/orders/top-sellers")
async def top_sellers():
    logger.info("GET /orders/top-sellers")
    async with async_session() as session:
        query = select(
            OrderItem.product_id, OrderItem.product_name,
            func.sum(OrderItem.quantity).label("total_units"),
            func.sum(OrderItem.subtotal).label("total_revenue"),
        ).group_by(OrderItem.product_id, OrderItem.product_name).order_by(func.sum(OrderItem.quantity).desc()).limit(5)
        result = await session.execute(query)
        sellers = result.all()
        return {"top_sellers": [{
            "product_id": s.product_id, "product_name": s.product_name,
            "total_units": int(s.total_units), "total_revenue": float(s.total_revenue),
        } for s in sellers]}


@app.get("/orders/{order_id}")
async def get_order(order_id: int):
    logger.info("GET /orders/%d", order_id)
    async with async_session() as session:
        result = await session.execute(select(Order).where(Order.id == order_id))
        o = result.scalar_one_or_none()
        if not o:
            raise HTTPException(status_code=404, detail="Order not found")
        items_result = await session.execute(select(OrderItem).where(OrderItem.order_id == order_id))
        items = items_result.scalars().all()
        logs_result = await session.execute(
            select(OrderStatusLog).where(OrderStatusLog.order_id == order_id).order_by(OrderStatusLog.created_at)
        )
        logs = logs_result.scalars().all()
        return {
            "id": o.id, "order_code": o.order_code,
            "customer_id": o.customer_id, "customer_name": o.customer_name,
            "total": o.total, "status": o.status,
            "shipping_address": o.shipping_address,
            "created_at": o.created_at.isoformat(),
            "items": [{
                "product_id": i.product_id, "product_name": i.product_name,
                "quantity": i.quantity, "unit_price": i.unit_price, "subtotal": i.subtotal,
            } for i in items],
            "timeline": [{
                "status": log.status,
                "created_at": log.created_at.isoformat(),
            } for log in logs],
        }


@app.post("/orders", status_code=201)
async def create_order(data: OrderCreate):
    logger.info("POST /orders (customer=%d, items=%d)", data.customer_id, len(data.items))
    client = get_http_client()
    for item in data.items:
        stock_resp = await client.get(
            f"{PRODUCTS_SERVICE}/products/{item.product_id}",
            timeout=5,
        )
        if stock_resp.status_code != 200:
            raise HTTPException(status_code=400, detail=f"Product {item.product_id} not found")
        product = stock_resp.json()
        if product["stock"] < item.quantity:
            raise HTTPException(status_code=400, detail=f"Insufficient stock for {product['name']}. Available: {product['stock']}")
    async with async_session() as session:
        order_code = generate_order_code()
        total = sum(i.quantity * i.unit_price for i in data.items)
        order = Order(
            order_code=order_code, customer_id=data.customer_id,
            customer_name=data.customer_name,
            total=total, status="Pending",
            shipping_address=data.shipping_address,
            created_at=datetime.utcnow(),
        )
        session.add(order)
        await session.flush()
        session.add(OrderStatusLog(order_id=order.id, status="Pending", created_at=datetime.utcnow()))
        for item in data.items:
            oi = OrderItem(
                order_id=order.id, product_id=item.product_id,
                product_name=item.product_name, quantity=item.quantity,
                unit_price=item.unit_price, subtotal=item.quantity * item.unit_price,
            )
            session.add(oi)
        await session.commit()
        await session.refresh(order)
    for item in data.items:
        try:
            await client.patch(
                f"{PRODUCTS_SERVICE}/products/{item.product_id}/stock?deduct=true",
                json={"stock": item.quantity},
                timeout=5,
            )
        except Exception as e:
            logger.error("Stock deduction failed for product %d: %s", item.product_id, e)
    asyncio.create_task(notify_order_event(order_code, "Created"))
    return {
        "id": order.id, "order_code": order_code,
        "total": total, "status": "Pending", "message": "created",
    }


@app.put("/orders/{order_id}/status")
async def update_order_status(order_id: int, data: StatusUpdate):
    logger.info("PUT /orders/%d/status -> %s", order_id, data.status)
    async with async_session() as session:
        result = await session.execute(select(Order).where(Order.id == order_id))
        o = result.scalar_one_or_none()
        if not o:
            raise HTTPException(status_code=404, detail="Order not found")
        o.status = data.status
        session.add(OrderStatusLog(order_id=order_id, status=data.status, created_at=datetime.utcnow()))
        await session.commit()
        asyncio.create_task(notify_order_event(o.order_code, data.status))
        return {"id": o.id, "order_code": o.order_code, "status": data.status, "updated": True}


@app.post("/orders/seed", status_code=201)
async def seed_orders():
    logger.info("POST /orders/seed")
    async with async_session() as session:
        existing = (await session.execute(select(func.count(Order.id)))).scalar()
        if existing > 0:
            return {"message": "Orders already seeded", "count": existing}
        base = datetime.utcnow()
        sample = [
            {"customer_id": 1, "customer_name": "Carlos Garcia Lopez", "status": "Delivered", "total": 899.00, "items": [{"product_id": 1, "product_name": "Mouse Inalambrico Ergonomico", "quantity": 10, "unit_price": 89.90}]},
            {"customer_id": 2, "customer_name": "Maria Rodriguez Fernandez", "status": "Delivered", "total": 2599.00, "items": [{"product_id": 2, "product_name": "Teclado Mecanico RGB", "quantity": 10, "unit_price": 259.90}]},
            {"customer_id": 3, "customer_name": "Juan Carlos Mendoza", "status": "Shipped", "total": 699.90, "items": [{"product_id": 6, "product_name": "Audifonos con Cancelacion de Ruido", "quantity": 1, "unit_price": 699.90}]},
            {"customer_id": 4, "customer_name": "Ana Lucia Torres", "status": "Paid", "total": 1299.90, "items": [{"product_id": 9, "product_name": 'Monitor 27" 4K UHD', "quantity": 1, "unit_price": 1299.90}]},
            {"customer_id": 5, "customer_name": "Pedro Luis Ramirez", "status": "Pending", "total": 349.90, "items": [{"product_id": 7, "product_name": "SSD Portatil 1TB", "quantity": 1, "unit_price": 349.90}]},
        ]
        for i, s in enumerate(sample):
            order = Order(
                order_code=f"ORD-{4000 + i}", customer_id=s["customer_id"],
                customer_name=s["customer_name"], total=s["total"],
                status=s["status"], created_at=base - timedelta(hours=i * 24),
            )
            session.add(order)
            await session.flush()
            session.add(OrderStatusLog(order_id=order.id, status=s["status"], created_at=base - timedelta(hours=i * 24)))
            for item in s["items"]:
                session.add(OrderItem(
                    order_id=order.id, product_id=item["product_id"],
                    product_name=item["product_name"], quantity=item["quantity"],
                    unit_price=item["unit_price"], subtotal=item["quantity"] * item["unit_price"],
                ))
        await session.commit()
        return {"message": "Orders seeded", "count": len(sample)}


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
