import os, asyncio, logging
from datetime import datetime
from contextlib import asynccontextmanager
from fastapi import FastAPI
from pydantic import BaseModel
from typing import Optional
from sqlalchemy.ext.asyncio import create_async_engine, AsyncSession
from sqlalchemy.orm import sessionmaker, declarative_base
from sqlalchemy import Column, Integer, String, DateTime, select, func

logging.basicConfig(level=logging.INFO, format="%(levelname)s | %(name)s | %(message)s")
logger = logging.getLogger("notifications")

DATABASE_URL = os.getenv("DATABASE_URL", "postgresql+asyncpg://crm:crm_pass@localhost:5432/crm_notifications")

engine = create_async_engine(DATABASE_URL, echo=False)
async_session = sessionmaker(engine, class_=AsyncSession, expire_on_commit=False)
Base = declarative_base()


class Notification(Base):
    __tablename__ = "notifications"
    id = Column(Integer, primary_key=True, autoincrement=True)
    type = Column(String(50))
    recipient = Column(String(255))
    subject = Column(String(255))
    message = Column(String(500))
    status = Column(String(20), default="pending")
    created_at = Column(DateTime, default=datetime.utcnow)
    sent_at = Column(DateTime)


app = FastAPI(title="Notification Service", version="1.0.0")


class NotificationCreate(BaseModel):
    type: str = "info"
    recipient: str
    subject: str
    message: str
    status: Optional[str] = "pending"


@asynccontextmanager
async def lifespan(app: FastAPI):
    logger.info("Notifications service starting")
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    yield
    logger.info("Notifications service shutting down")


app = FastAPI(title="Notification Service", version="1.0.0", lifespan=lifespan)


@app.get("/health")
async def health():
    return {"service": "notifications", "status": "healthy"}


@app.get("/notifications")
async def get_notifications(page: int = 1, limit: int = 20):
    logger.info("GET /notifications")
    async with async_session() as session:
        total = (await session.execute(select(func.count(Notification.id)))).scalar()
        query = select(Notification).order_by(Notification.created_at.desc()).offset((page - 1) * limit).limit(limit)
        result = await session.execute(query)
        notifications = result.scalars().all()
        return {
            "notifications": [{
                "id": n.id, "type": n.type, "recipient": n.recipient,
                "subject": n.subject, "message": n.message,
                "status": n.status, "created_at": n.created_at.isoformat(),
                "sent_at": n.sent_at.isoformat() if n.sent_at else None,
            } for n in notifications],
            "total": total,
        }


@app.post("/notifications", status_code=201)
async def create_notification(data: NotificationCreate):
    logger.info("POST /notifications -> %s", data.subject)
    async with async_session() as session:
        notif = Notification(
            type=data.type, recipient=data.recipient,
            subject=data.subject, message=data.message,
            status=data.status, created_at=datetime.utcnow(),
        )
        session.add(notif)
        await session.commit()
        await session.refresh(notif)
    asyncio.create_task(simulate_send(notif.id, data.subject))
    return {"id": notif.id, "subject": data.subject, "status": "queued"}


@app.post("/notifications/test")
async def test_notification():
    logger.info("POST /notifications/test")
    async with async_session() as session:
        notif = Notification(
            type="test", recipient="system@admin.internal",
            subject="Test Notification",
            message="This is a system test notification from the CRM.",
            status="pending", created_at=datetime.utcnow(),
        )
        session.add(notif)
        await session.commit()
        await session.refresh(notif)
    asyncio.create_task(simulate_send(notif.id, "Test Notification"))
    return {"id": notif.id, "subject": "Test Notification", "status": "queued", "message": "Notification sent successfully"}


async def simulate_send(notif_id: int, subject: str):
    await asyncio.sleep(0.5)
    logger.info("Email sent: '%s' (simulated)", subject)
    async with async_session() as session:
        result = await session.execute(select(Notification).where(Notification.id == notif_id))
        n = result.scalar_one_or_none()
        if n:
            n.status = "sent"
            n.sent_at = datetime.utcnow()
            await session.commit()


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
