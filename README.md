# CRM SOA — Arquitectura de Microservicios

Sistema CRM full-stack construido con **FastAPI** (microservicios), **React** (frontend), **PostgreSQL** (base de datos) y **Docker Compose** (orquestación).

## Arquitectura

```
┌─────────────┐
│   React UI  │  (Vite + Tailwind, puerto 5173)
└──────┬──────┘
       │ /api/*, /auth/*
┌──────▼──────┐
│   Gateway   │  FastAPI + JWT (puerto 8000)
└──┬───┬───┬──┘
   │   │   │
┌──▼─┐┌▼──┐┌▼───────────┐
│Cust││Prod││  Orders     │  4 microservicios independientes
│8001││8002││  8003       │
└──┬─┘└─┬─┘└──┬──────────┘
   │    │     │    ┌──────────────┐
   │    │     └────│ Notifications │  (puerto 8004)
   │    │          └──────────────┘
┌──▼────▼──┐
│PostgreSQL │  4 bases de datos independientes
│  5432     │  (crm_customers, crm_products, crm_orders, crm_notifications)
└───────────┘
```

## Servicios

| Servicio | Puerto | Base de datos | Endpoints principales |
|----------|--------|---------------|----------------------|
| **Gateway** | 8000 | — | `/auth/login`, `/api/{service}/*`, `/health`, `/api/seed` |
| **Customers** | 8001 | crm_customers | `/customers`, `/customers/{id}`, `/customers/seed` |
| **Products** | 8002 | crm_products | `/products`, `/products/{id}/stock`, `/products/stats/summary` |
| **Orders** | 8003 | crm_orders | `/orders`, `/orders/{id}/status`, `/orders/daily-stats`, `/orders/top-sellers` |
| **Notifications** | 8004 | crm_notifications | `/notifications`, `/notifications/test` |

## Stack Tecnológico

- **Backend**: FastAPI, SQLAlchemy (asyncpg), uvicorn, python-jose (JWT), passlib/bcrypt
- **Frontend**: React 18, Vite, Tailwind CSS, axios, react-router-dom
- **Base de datos**: PostgreSQL 15
- **Infraestructura**: Docker Compose
- **Testing**: pytest, httpx, pytest-asyncio

## Inicio Rápido

### 1. Clonar y levantar

```bash
git clone <repo-url>
cd crm-soa

# Levantar backend + PostgreSQL
docker compose up -d --build

# Instalar dependencias del frontend
cd frontend && npm install

# Iniciar frontend (otra terminal)
npx vite --host 0.0.0.0 --port 5173
```

### 2. Cargar datos de demo

- Abrir http://localhost:5173
- Login: `admin` / `admin123`
- O usar el botón **"Load Demo Data"** en la pantalla de login

### 3. Ejecutar tests

```bash
# Crear virtualenv e instalar dependencias
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements-dev.txt

# Asegurar que Docker esté corriendo
python -m pytest tests/ -v
```

## Variables de Entorno

Definidas en `.env` (ver `.env.example`):

```
JWT_SECRET_KEY=clave-secreta-para-jwt
POSTGRES_USER=crm
POSTGRES_PASSWORD=crm_pass
CUSTOMERS_DB_URL=postgresql+asyncpg://crm:crm_pass@postgres:5432/crm_customers
PRODUCTS_DB_URL=postgresql+asyncpg://crm:crm_pass@postgres:5432/crm_products
ORDERS_DB_URL=postgresql+asyncpg://crm:crm_pass@postgres:5432/crm_orders
NOTIFICATIONS_DB_URL=postgresql+asyncpg://crm:crm_pass@postgres:5432/crm_notifications
CUSTOMERS_SERVICE=http://customers:8000
PRODUCTS_SERVICE=http://products:8000
ORDERS_SERVICE=http://orders:8000
NOTIFICATIONS_SERVICE=http://notifications:8000
```

## Funcionalidades

### Backend
- CRUD completo de clientes con búsqueda y paginación
- Gestión de inventario con alertas de stock bajo
- Creación de órdenes con validación de stock y timeline de estados
- Sistema de notificaciones con cola simulada
- Autenticación JWT con proxy inverso en el Gateway
- Health checks agregados y logging en todos los servicios
- Seed de datos demo (10 clientes, 10 productos, 5 órdenes)

### Frontend
- Login con JWT y persistencia de sesión
- Dashboard con KPIs, gráfico de ventas diarias y top vendedores
- Tabla de clientes con paginación, búsqueda y creación
- Grid de productos con badges de stock y actualización
- Órrenes con timeline de estados y log de comunicaciones
- Skeleton loading en todas las vistas
- Diseño responsive con dark mode

## Estructura del Proyecto

```
crm-soa/
├── docker-compose.yml
├── .env / .env.example
├── init-dbs.sh
├── requirements-dev.txt
├── services/
│   ├── gateway/          # API Gateway + JWT auth
│   ├── customers/        # Microservicio de clientes
│   ├── products/         # Microservicio de productos
│   ├── orders/           # Microservicio de órdenes
│   └── notifications/    # Microservicio de notificaciones
├── frontend/
│   ├── src/
│   │   ├── components/   # Dashboard, Customers, Products, Orders, Login
│   │   ├── context/      # AuthContext
│   │   ├── layouts/      # ProtectedLayout
│   │   ├── services/     # api.js + per-domain services
│   │   └── index.css     # Tailwind + animaciones
│   ├── vite.config.js
│   └── tailwind.config.js
└── tests/
    ├── conftest.py
    ├── test_customers.py
    ├── test_products.py
    ├── test_orders.py
    └── test_gateway.py
```
# Arquitectura_Soa
