-- Projet BI Grocery : création du schéma en étoile et chargement (à exécuter dans la base DWH_GROCERY)
-- Les CSV sont dans C:/Users/user/Downloads/dwh_grocery/

DROP SCHEMA IF EXISTS dwh CASCADE;
CREATE SCHEMA dwh;

CREATE TABLE dwh.dim_localisation (id_loc int PRIMARY KEY, city varchar(60) NOT NULL, zipcode varchar(10), country varchar(60) NOT NULL, countrycode varchar(5));
CREATE TABLE dwh.dim_customer (id_customer int PRIMARY KEY, customername varchar(120) NOT NULL);
CREATE TABLE dwh.dim_product (id_product int PRIMARY KEY, productname varchar(120) NOT NULL, categoryname varchar(60), price numeric(12,4), class varchar(20), resistant varchar(20), isallergic varchar(20));
CREATE TABLE dwh.dim_employee (id_employee int PRIMARY KEY, employeename varchar(120) NOT NULL, gender char(1), hiredate date);
CREATE TABLE dwh.dim_date (id_date int PRIMARY KEY, date date NOT NULL, jour smallint, nomjour varchar(12), semaine smallint, mois smallint, nommois varchar(12), trimestre smallint, annee smallint);
CREATE TABLE dwh.fact_sales (id_loc int NOT NULL, id_customer int NOT NULL, id_product int NOT NULL, id_employee int NOT NULL, id_date int NOT NULL, quantity int NOT NULL, discount numeric(4,2), totalprice numeric(14,2));

COPY dwh.dim_localisation FROM 'C:/Users/user/Downloads/dwh_grocery/dim_localisation.csv' WITH (FORMAT csv, HEADER true);
COPY dwh.dim_customer     FROM 'C:/Users/user/Downloads/dwh_grocery/dim_customer.csv'     WITH (FORMAT csv, HEADER true);
COPY dwh.dim_product      FROM 'C:/Users/user/Downloads/dwh_grocery/dim_product.csv'      WITH (FORMAT csv, HEADER true);
COPY dwh.dim_employee     FROM 'C:/Users/user/Downloads/dwh_grocery/dim_employee.csv'     WITH (FORMAT csv, HEADER true);
COPY dwh.dim_date         FROM 'C:/Users/user/Downloads/dwh_grocery/dim_date.csv'         WITH (FORMAT csv, HEADER true);
COPY dwh.fact_sales       FROM 'C:/Users/user/Downloads/dwh_grocery/fact_sales_part1.csv'   WITH (FORMAT csv, HEADER true);
COPY dwh.fact_sales       FROM 'C:/Users/user/Downloads/dwh_grocery/fact_sales_part2_7.csv' WITH (FORMAT csv, HEADER true);

-- Clés étrangères et index après le chargement (plus rapide)
ALTER TABLE dwh.fact_sales ADD FOREIGN KEY (id_loc) REFERENCES dwh.dim_localisation(id_loc);
ALTER TABLE dwh.fact_sales ADD FOREIGN KEY (id_customer) REFERENCES dwh.dim_customer(id_customer);
ALTER TABLE dwh.fact_sales ADD FOREIGN KEY (id_product) REFERENCES dwh.dim_product(id_product);
ALTER TABLE dwh.fact_sales ADD FOREIGN KEY (id_employee) REFERENCES dwh.dim_employee(id_employee);
ALTER TABLE dwh.fact_sales ADD FOREIGN KEY (id_date) REFERENCES dwh.dim_date(id_date);
CREATE INDEX ix_fact_date ON dwh.fact_sales(id_date);
CREATE INDEX ix_fact_loc  ON dwh.fact_sales(id_loc);
CREATE INDEX ix_fact_prod ON dwh.fact_sales(id_product);
ANALYZE;

-- Contrôle : attendu 6690599 lignes de fait et CA d'environ 4289242086.33
SELECT count(*) AS lignes_fait, round(sum(totalprice), 2) AS ca_total FROM dwh.fact_sales;
