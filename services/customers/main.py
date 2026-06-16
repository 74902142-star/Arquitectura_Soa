import os, logging
from datetime import datetime
from contextlib import asynccontextmanager
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel
from typing import Optional
from sqlalchemy.ext.asyncio import create_async_engine, AsyncSession
from sqlalchemy.orm import sessionmaker, declarative_base
from sqlalchemy import Column, Integer, String, Float, DateTime, select, func

logging.basicConfig(level=logging.INFO, format="%(levelname)s | %(name)s | %(message)s")
logger = logging.getLogger("customers")

DATABASE_URL = os.getenv("DATABASE_URL", "postgresql+asyncpg://crm:crm_pass@localhost:5432/crm_customers")

engine = create_async_engine(DATABASE_URL, echo=False)
async_session = sessionmaker(engine, class_=AsyncSession, expire_on_commit=False)
Base = declarative_base()


class Customer(Base):
    __tablename__ = "customers"
    id = Column(Integer, primary_key=True, autoincrement=True)
    name = Column(String(255), nullable=False)
    email = Column(String(255), unique=True, nullable=False)
    phone = Column(String(50))
    company = Column(String(255))
    total_spent = Column(Float, default=0.0)
    last_purchase = Column(DateTime)
    status = Column(String(20), default="Active")
    created_at = Column(DateTime, default=datetime.utcnow)


class CustomerCreate(BaseModel):
    name: str
    email: str
    phone: Optional[str] = None
    company: Optional[str] = None


class CustomerUpdate(BaseModel):
    name: Optional[str] = None
    email: Optional[str] = None
    phone: Optional[str] = None
    company: Optional[str] = None


CustomerResponse = dict


@asynccontextmanager
async def lifespan(app: FastAPI):
    logger.info("Customers service starting")
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    yield
    logger.info("Customers service shutting down")


app = FastAPI(title="Customer Service", version="1.0.0", lifespan=lifespan)


@app.get("/health")
async def health():
    return {"service": "customers", "status": "healthy"}


@app.get("/customers")
async def get_customers(page: int = 1, limit: int = 10, search: str = ""):
    logger.info("GET /customers")
    async with async_session() as session:
        query = select(Customer)
        if search:
            query = query.where(
                Customer.name.ilike(f"%{search}%") | Customer.email.ilike(f"%{search}%")
            )
        count_query = select(func.count()).select_from(query.subquery())
        total = (await session.execute(count_query)).scalar()
        query = query.order_by(Customer.created_at.desc()).offset((page - 1) * limit).limit(limit)
        result = await session.execute(query)
        customers = result.scalars().all()
        return {
            "customers": [{
                "id": c.id, "name": c.name, "email": c.email,
                "phone": c.phone, "company": c.company,
                "total_spent": c.total_spent,
                "last_purchase": c.last_purchase.isoformat() if c.last_purchase else None,
                "status": c.status,
                "created_at": c.created_at.isoformat(),
            } for c in customers],
            "total": total,
            "page": page,
            "limit": limit,
        }


@app.get("/customers/{customer_id}")
async def get_customer(customer_id: int):
    logger.info("GET /customers/%d", customer_id)
    async with async_session() as session:
        result = await session.execute(select(Customer).where(Customer.id == customer_id))
        c = result.scalar_one_or_none()
        if not c:
            raise HTTPException(status_code=404, detail="Customer not found")
        return {
            "id": c.id, "name": c.name, "email": c.email,
            "phone": c.phone, "company": c.company,
            "total_spent": c.total_spent,
            "last_purchase": c.last_purchase.isoformat() if c.last_purchase else None,
            "status": c.status,
            "created_at": c.created_at.isoformat(),
        }


@app.post("/customers", status_code=201)
async def create_customer(data: CustomerCreate):
    logger.info("POST /customers -> %s", data.name)
    async with async_session() as session:
        existing = await session.execute(select(Customer).where(Customer.email == data.email))
        if existing.scalar_one_or_none():
            raise HTTPException(status_code=400, detail="Email already registered")
        customer = Customer(
            name=data.name, email=data.email,
            phone=data.phone, company=data.company,
            total_spent=0.0, status="Active",
            created_at=datetime.utcnow(),
        )
        session.add(customer)
        await session.commit()
        await session.refresh(customer)
        return {"id": customer.id, "name": customer.name, "email": customer.email, "status": "created"}


@app.put("/customers/{customer_id}")
async def update_customer(customer_id: int, data: CustomerUpdate):
    logger.info("PUT /customers/%d", customer_id)
    async with async_session() as session:
        result = await session.execute(select(Customer).where(Customer.id == customer_id))
        c = result.scalar_one_or_none()
        if not c:
            raise HTTPException(status_code=404, detail="Customer not found")
        if data.name is not None:
            c.name = data.name
        if data.email is not None:
            c.email = data.email
        if data.phone is not None:
            c.phone = data.phone
        if data.company is not None:
            c.company = data.company
        await session.commit()
        return {"id": c.id, "status": "updated"}


@app.delete("/customers/{customer_id}")
async def delete_customer(customer_id: int):
    logger.info("DELETE /customers/%d", customer_id)
    async with async_session() as session:
        result = await session.execute(select(Customer).where(Customer.id == customer_id))
        c = result.scalar_one_or_none()
        if not c:
            raise HTTPException(status_code=404, detail="Customer not found")
        await session.delete(c)
        await session.commit()
        return {"id": customer_id, "status": "deleted"}


@app.post("/customers/seed", status_code=201)
async def seed_customers():
    logger.info("POST /customers/seed")
    async with async_session() as session:
        existing = (await session.execute(select(func.count(Customer.id)))).scalar()
        if existing > 0:
            return {"message": "Customers already seeded", "count": existing}
        sample = [
            Customer(name="Carlos Garcia Lopez", email="carlos.garcia@gmail.com", phone="+51 999 123 456", company="TecnoPeru SAC", total_spent=12500.0, last_purchase=datetime(2025, 12, 15), status="Active"),
            Customer(name="Maria Rodriguez Fernandez", email="maria.rodriguez@hotmail.com", phone="+51 987 654 321", company="Insumos Lima", total_spent=8700.0, last_purchase=datetime(2025, 11, 20), status="Active"),
            Customer(name="Juan Carlos Mendoza", email="juan.mendoza@outlook.com", phone="+51 976 543 210", company="Distribuciones Andinas", total_spent=5400.0, last_purchase=datetime(2025, 10, 5), status="Active"),
            Customer(name="Ana Lucia Torres", email="ana.torres@gmail.com", phone="+51 965 432 109", company="Comercial San Martin", total_spent=22000.0, last_purchase=datetime(2026, 1, 10), status="Active"),
            Customer(name="Pedro Luis Ramirez", email="pedro.ramirez@yahoo.com", phone="+51 954 321 098", company="Ferreteria Central", total_spent=45000.0, last_purchase=datetime(2026, 2, 1), status="Active"),
            Customer(name="Rosa Maria Castillo", email="rosa.castillo@gmail.com", phone="+51 943 210 987", company="Textiles del Sur", total_spent=31000.0, last_purchase=datetime(2026, 1, 28), status="Active"),
            Customer(name="Miguel Angel Vargas", email="miguel.vargas@outlook.com", phone="+51 932 109 876", company="Tech Solutions Peru", total_spent=1800.0, last_purchase=datetime(2025, 9, 15), status="Inactive"),
            Customer(name="Luis Fernando Herrera", email="luis.herrera@gmail.com", phone="+51 921 098 765", company="Constructora Lima", total_spent=9200.0, last_purchase=datetime(2025, 12, 1), status="Active"),
            Customer(name="Patricia Gonzales", email="patricia.gonzales@hotmail.com", phone="+51 910 987 654", company="Importaciones Express", total_spent=15600.0, last_purchase=datetime(2026, 1, 5), status="Active"),
            Customer(name="Francisco Javier Morales", email="francisco.morales@gmail.com", phone="+51 909 876 544", company="Minera Los Andes", total_spent=28000.0, last_purchase=datetime(2026, 2, 10), status="Active"),
        ]
        session.add_all(sample)
        await session.commit()
        return {"message": "Customers seeded", "count": len(sample)}


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
