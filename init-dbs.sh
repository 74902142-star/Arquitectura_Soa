#!/bin/bash
set -e

psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "postgres" <<-EOSQL
    CREATE DATABASE crm_customers;
    CREATE DATABASE crm_products;
    CREATE DATABASE crm_orders;
    CREATE DATABASE crm_notifications;
EOSQL
