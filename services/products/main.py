import os, logging
from datetime import datetime
from contextlib import asynccontextmanager
from fastapi import FastAPI, HTTPException, Query
from pydantic import BaseModel
from typing import Optional
from sqlalchemy.ext.asyncio import create_async_engine, AsyncSession
from sqlalchemy.orm import sessionmaker, declarative_base
from sqlalchemy import Column, Integer, String, Float, DateTime, select, func, and_

logging.basicConfig(level=logging.INFO, format="%(levelname)s | %(name)s | %(message)s")
logger = logging.getLogger("products")

DATABASE_URL = os.getenv("DATABASE_URL", "postgresql+asyncpg://crm:crm_pass@localhost:5432/crm_products")

engine = create_async_engine(DATABASE_URL, echo=False)
async_session = sessionmaker(engine, class_=AsyncSession, expire_on_commit=False)
Base = declarative_base()


class Product(Base):
    __tablename__ = "products"
    id = Column(Integer, primary_key=True, autoincrement=True)
    name = Column(String(255), nullable=False)
    description = Column(String(500))
    sku = Column(String(50), unique=True)
    price = Column(Float, nullable=False)
    stock = Column(Integer, default=0)
    max_stock = Column(Integer, default=100)
    category = Column(String(100))
    image_url = Column(String(500))
    sales = Column(Integer, default=0)
    created_at = Column(DateTime, default=datetime.utcnow)


class ProductCreate(BaseModel):
    name: str
    description: Optional[str] = None
    sku: Optional[str] = None
    price: float
    stock: int = 0
    category: Optional[str] = None
    image_url: Optional[str] = None


class StockUpdate(BaseModel):
    stock: int


@asynccontextmanager
async def lifespan(app: FastAPI):
    logger.info("Products service starting")
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    yield
    logger.info("Products service shutting down")


app = FastAPI(title="Product Service", version="1.0.0", lifespan=lifespan)


@app.get("/health")
async def health():
    return {"service": "products", "status": "healthy"}


@app.get("/products")
async def get_products(
    low_stock: bool = Query(False),
    category: str = Query(None),
    page: int = 1,
    limit: int = 20,
):
    logger.info("GET /products (low_stock=%s)", low_stock)
    async with async_session() as session:
        query = select(Product)
        if low_stock:
            query = query.where(Product.stock < 20)
        if category:
            query = query.where(Product.category == category)
        count_query = select(func.count()).select_from(query.subquery())
        total = (await session.execute(count_query)).scalar()
        query = query.order_by(Product.id).offset((page - 1) * limit).limit(limit)
        result = await session.execute(query)
        products = result.scalars().all()
        return {
            "products": [{
                "id": p.id, "name": p.name, "description": p.description,
                "sku": p.sku, "price": p.price, "stock": p.stock,
                "max_stock": p.max_stock, "category": p.category,
                "image_url": p.image_url, "sales": p.sales,
            } for p in products],
            "total": total,
            "page": page,
            "limit": limit,
        }


@app.get("/products/{product_id}")
async def get_product(product_id: int):
    logger.info("GET /products/%d", product_id)
    async with async_session() as session:
        result = await session.execute(select(Product).where(Product.id == product_id))
        p = result.scalar_one_or_none()
        if not p:
            raise HTTPException(status_code=404, detail="Product not found")
        return {
            "id": p.id, "name": p.name, "description": p.description,
            "sku": p.sku, "price": p.price, "stock": p.stock,
            "max_stock": p.max_stock, "category": p.category,
            "image_url": p.image_url, "sales": p.sales,
        }


@app.post("/products", status_code=201)
async def create_product(data: ProductCreate):
    logger.info("POST /products -> %s", data.name)
    async with async_session() as session:
        product = Product(
            name=data.name, description=data.description, sku=data.sku,
            price=data.price, stock=data.stock, category=data.category,
            image_url=data.image_url, sales=0,
        )
        session.add(product)
        await session.commit()
        await session.refresh(product)
        return {"id": product.id, "name": product.name, "status": "created"}


@app.patch("/products/{product_id}/stock")
async def update_stock(product_id: int, data: StockUpdate, deduct: bool = Query(False)):
    logger.info("PATCH /products/%d/stock (deduct=%s)", product_id, deduct)
    async with async_session() as session:
        result = await session.execute(select(Product).where(Product.id == product_id))
        p = result.scalar_one_or_none()
        if not p:
            raise HTTPException(status_code=404, detail="Product not found")
        if deduct:
            if p.stock < data.stock:
                raise HTTPException(status_code=400, detail=f"Insufficient stock. Available: {p.stock}, requested: {data.stock}")
            p.stock -= data.stock
            p.sales = (p.sales or 0) + data.stock
        else:
            p.stock = data.stock
        await session.commit()
        return {
            "id": p.id, "name": p.name,
            "stock": p.stock, "sales": p.sales,
            "status": "updated",
        }


@app.get("/products/stats/summary")
async def product_summary():
    logger.info("GET /products/stats/summary")
    async with async_session() as session:
        total = (await session.execute(select(func.count(Product.id)))).scalar()
        in_stock = (await session.execute(select(func.count(Product.id)).where(Product.stock >= 20))).scalar()
        low_stock = (await session.execute(select(func.count(Product.id)).where(and_(Product.stock > 0, Product.stock < 20)))).scalar()
        out_of_stock = (await session.execute(select(func.count(Product.id)).where(Product.stock == 0))).scalar()
        return {"total": total, "in_stock": in_stock, "low_stock": low_stock, "out_of_stock": out_of_stock}


@app.post("/products/seed", status_code=201)
async def seed_products():
    logger.info("POST /products/seed")
    async with async_session() as session:
        existing = (await session.execute(select(func.count(Product.id)))).scalar()
        if existing > 0:
            return {"message": "Products already seeded", "count": existing}
        sample = [
            Product(name="Mouse Inalambrico Ergonomico", description="Mouse inalambrico ergonomico con sensor optico", sku="MO-001", price=89.90, stock=150, max_stock=200, category="Perifericos", image_url="https://images.unsplash.com/photo-1527864550417-7fd91fc51a46?w=400&h=400&fit=crop", sales=320),
            Product(name="Teclado Mecanico RGB", description="Teclado mecanico con retroiluminacion RGB", sku="TK-002", price=259.90, stock=45, max_stock=100, category="Perifericos", image_url="https://images.unsplash.com/photo-1587829741301-dc798b83add3?w=400&h=400&fit=crop", sales=180),
            Product(name="Hub USB-C 7 en 1", description="Hub USB-C con HDMI, USB 3.0 y lector de tarjetas", sku="UB-003", price=149.90, stock=12, max_stock=80, category="Accesorios", image_url="https://images.unsplash.com/photo-1625842268584-8f3296236761?w=400&h=400&fit=crop", sales=95),
            Product(name="Camara Web Full HD 1080p", description="Camara web con microfono integrado y autofocus", sku="CW-004", price=199.90, stock=3, max_stock=60, category="Perifericos", image_url="https://images.unsplash.com/photo-1587826080692-f439cd0b70da?w=400&h=400&fit=crop", sales=210),
            Product(name="Soporte para Laptop Ajustable", description="Soporte de aluminio ajustable para laptop", sku="SL-005", price=119.90, stock=88, max_stock=150, category="Accesorios", image_url="https://images.unsplash.com/photo-1611078489935-0cb964de46d6?w=400&h=400&fit=crop", sales=145),
            Product(name="Audifonos con Cancelacion de Ruido", description="Audifonos over-ear con ANC activo", sku="AC-006", price=699.90, stock=25, max_stock=50, category="Audio", image_url="https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=400&h=400&fit=crop", sales=312),
            Product(name="SSD Portatil 1TB", description="SSD externo USB 3.2 de 1TB", sku="SD-007", price=349.90, stock=60, max_stock=100, category="Almacenamiento", image_url="https://images.unsplash.com/photo-1597872200969-2b65d56bd16b?w=400&h=400&fit=crop", sales=78),
            Product(name="Lampara LED de Escritorio", description="Lampara LED tactil con 5 niveles de brillo", sku="LP-008", price=169.90, stock=0, max_stock=40, category="Iluminacion", image_url="https://images.unsplash.com/photo-1507473885765-e6ed057ab6fe?w=400&h=400&fit=crop", sales=55),
            Product(name='Monitor 27" 4K UHD', description="Monitor IPS 27 pulgadas resolucion 4K", sku="MN-009", price=1299.90, stock=8, max_stock=30, category="Pantallas", image_url="https://images.unsplash.com/photo-1527443224154-c4a3942d3acf?w=400&h=400&fit=crop", sales=134),
            Product(name="Silla Ergonomica de Malla", description="Silla ergonomica con soporte lumbar y reposabrazos", sku="SE-010", price=1149.90, stock=20, max_stock=25, category="Muebles", image_url="https://images.unsplash.com/photo-1580480055273-228ff5388ef8?w=400&h=400&fit=crop", sales=67),
        ]
        session.add_all(sample)
        await session.commit()
        return {"message": "Products seeded", "count": len(sample)}


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
