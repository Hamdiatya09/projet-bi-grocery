-- TP2 DWH-VENTE : alimentation des dimensions et du fait (équivalent SQL des jobs Talend)
-- À exécuter dans la base DWH-VENTE (les tables dwh.* existent déjà, créées par dwh-vente.sql)

CREATE SCHEMA IF NOT EXISTS stg;
DROP TABLE IF EXISTS stg.product, stg.customers, stg.vendors_raw, stg.vendors_product, stg.orders;
CREATE TABLE stg.product (productid int, productnumber text, productname text, modelname text, price numeric);
CREATE TABLE stg.customers (customerid int, firstname text, lastname text);
CREATE TABLE stg.vendors_raw (line text);
CREATE TABLE stg.vendors_product (productid int, vendorid int);
CREATE TABLE stg.orders (salesorderdetailid int, orderdate text, productid int, customerid int, orderqty int);

COPY stg.product         FROM 'C:/Users/user/Downloads/product.csv'         WITH (FORMAT csv, DELIMITER ';', HEADER true);
COPY stg.customers       FROM 'C:/Users/user/Downloads/customers.csv'       WITH (FORMAT csv, DELIMITER ';', HEADER true);
COPY stg.vendors_product FROM 'C:/Users/user/Downloads/vendors_product.csv' WITH (FORMAT csv, DELIMITER ',', HEADER true);
COPY stg.orders          FROM 'C:/Users/user/Downloads/orders.csv'          WITH (FORMAT csv, DELIMITER ';', HEADER true);
-- vendors.csv : la ligne 1614 contient une virgule dans le nom ("Reliance Fitness, Inc."), donc lecture ligne par ligne
COPY stg.vendors_raw     FROM 'C:/Users/user/Downloads/vendors.csv'         WITH (FORMAT text, DELIMITER E'\x01');

-- Dimensions
TRUNCATE dwh.fait, dwh.dim_product, dwh.dim_vendors, dwh.dim_customers, dwh.dim_periode;

INSERT INTO dwh.dim_product (id_product, product_name, model_name, price)
SELECT productid, productname, modelname, price FROM stg.product;

INSERT INTO dwh.dim_customers (id_customers, customers_name)
SELECT customerid, firstname || ' ' || lastname FROM stg.customers;

INSERT INTO dwh.dim_vendors (id_vendors, vendors_name)
SELECT split_part(line, ',', 1)::int,
       regexp_replace(line, '^[0-9]+,(.*),[^,]*,[^,]*,[^,]*$', '\1')
FROM stg.vendors_raw
WHERE line ~ '^[0-9]+,';

INSERT INTO dwh.dim_periode (id_periode, order_date, jours, mois, annee)
SELECT row_number() OVER (ORDER BY d), d,
       to_char(d, 'DD'), to_char(d, 'MM'), to_char(d, 'YYYY')
FROM (SELECT DISTINCT to_date(orderdate, 'DD-MM-YYYY') AS d FROM stg.orders) x;

-- Fait : jointures internes comme dans l'énoncé, chiffre_affaire = prix x quantité
INSERT INTO dwh.fait (id_product, id_vendors, id_customers, id_periode, chiffre_affaire)
SELECT p.id_product, v.id_vendors, c.id_customers, pe.id_periode, p.price * o.orderqty
FROM stg.orders o
JOIN stg.vendors_product vp ON vp.productid = o.productid
JOIN dwh.dim_vendors v      ON v.id_vendors = vp.vendorid
JOIN dwh.dim_periode pe     ON pe.order_date = to_date(o.orderdate, 'DD-MM-YYYY')
JOIN dwh.dim_customers c    ON c.id_customers = o.customerid
JOIN dwh.dim_product p      ON p.id_product = o.productid;

-- Contrôle : attendu 268 / 635 / 104 / 40 / 13580 lignes de fait, CA 1941665.18
SELECT 'dim_product' AS table_name, count(*) AS lignes FROM dwh.dim_product
UNION ALL SELECT 'dim_customers', count(*) FROM dwh.dim_customers
UNION ALL SELECT 'dim_vendors',   count(*) FROM dwh.dim_vendors
UNION ALL SELECT 'dim_periode',   count(*) FROM dwh.dim_periode
UNION ALL SELECT 'fait',          count(*) FROM dwh.fait
UNION ALL SELECT 'CA total',      round(sum(chiffre_affaire), 2) FROM dwh.fait;
