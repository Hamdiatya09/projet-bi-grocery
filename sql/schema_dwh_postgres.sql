-- Entrepôt de données DWH_GROCERY (PostgreSQL) - schéma en étoile
CREATE SCHEMA IF NOT EXISTS dwh;
SET search_path TO dwh;

CREATE TABLE dim_localisation (
  id_loc       INT PRIMARY KEY,
  city         VARCHAR(60) NOT NULL,
  zipcode      VARCHAR(10),
  country      VARCHAR(60) NOT NULL,
  countrycode  VARCHAR(5)
);

CREATE TABLE dim_customer (
  id_customer   INT PRIMARY KEY,
  customername  VARCHAR(120) NOT NULL
);

CREATE TABLE dim_product (
  id_product    INT PRIMARY KEY,
  productname   VARCHAR(120) NOT NULL,
  categoryname  VARCHAR(60),
  price         NUMERIC(12,4),
  class         VARCHAR(20),
  resistant     VARCHAR(20),
  isallergic    VARCHAR(20)
);

CREATE TABLE dim_employee (
  id_employee   INT PRIMARY KEY,
  employeename  VARCHAR(120) NOT NULL,
  gender        CHAR(1),
  hiredate      DATE
);

CREATE TABLE dim_date (
  id_date    INT PRIMARY KEY,      -- format AAAAMMJJ
  date       DATE NOT NULL,
  jour       SMALLINT,
  nomjour    VARCHAR(12),
  semaine    SMALLINT,
  mois       SMALLINT,
  nommois    VARCHAR(12),
  trimestre  SMALLINT,
  annee      SMALLINT
);

CREATE TABLE fact_sales (
  id_loc       INT NOT NULL REFERENCES dim_localisation(id_loc),
  id_customer  INT NOT NULL REFERENCES dim_customer(id_customer),
  id_product   INT NOT NULL REFERENCES dim_product(id_product),
  id_employee  INT NOT NULL REFERENCES dim_employee(id_employee),
  id_date      INT NOT NULL REFERENCES dim_date(id_date),
  quantity     INT NOT NULL,
  discount     NUMERIC(4,2),
  totalprice   NUMERIC(14,2)       -- Quantity x Price x (1 - Discount)
);

CREATE INDEX ix_fact_date ON fact_sales(id_date);
CREATE INDEX ix_fact_loc  ON fact_sales(id_loc);
CREATE INDEX ix_fact_prod ON fact_sales(id_product);

-- Chargement (exemple avec COPY, si les CSV de l'ETL sont utilisés) :
-- \copy dwh.dim_localisation FROM 'dim_localisation.csv' CSV HEADER
-- \copy dwh.dim_customer     FROM 'dim_customer.csv'     CSV HEADER
-- \copy dwh.dim_product      FROM 'dim_product.csv'      CSV HEADER
-- \copy dwh.dim_employee     FROM 'dim_employee.csv'     CSV HEADER
-- \copy dwh.dim_date         FROM 'dim_date.csv'         CSV HEADER
-- \copy dwh.fact_sales       FROM 'fact_sales.csv'       CSV HEADER
