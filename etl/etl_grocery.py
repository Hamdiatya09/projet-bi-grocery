"""ETL Grocery Sales -> schéma en étoile (équivalent Python des jobs Talend).
Usage : python etl_grocery.py <dossier_csv> <dossier_sortie>
"""
import sys, os
import pandas as pd

src = sys.argv[1] if len(sys.argv) > 1 else "."
dst = sys.argv[2] if len(sys.argv) > 2 else "dwh"
os.makedirs(dst, exist_ok=True)

# ---------- EXTRACT ----------
cat = pd.read_csv(f"{src}/categories.csv")
cit = pd.read_csv(f"{src}/cities.csv")
cou = pd.read_csv(f"{src}/countries.csv")
cus = pd.read_csv(f"{src}/customers.csv")
emp = pd.read_csv(f"{src}/employees.csv")
pro = pd.read_csv(f"{src}/products.csv")
sal = pd.read_csv(f"{src}/sales.csv", parse_dates=["SalesDate"])

# ---------- TRANSFORM : dimensions ----------
dim_loc = cit.merge(cou, on="CountryID", how="left").rename(columns={
    "CityID": "ID_Loc", "CityName": "City", "Zipcode": "Zipcode",
    "CountryName": "Country", "CountryCode": "CountryCode"})[
    ["ID_Loc", "City", "Zipcode", "Country", "CountryCode"]]

dim_customer = cus.assign(CustomerName=(cus.FirstName.fillna("") + " " +
    cus.MiddleInitial.fillna("").astype(str) + " " + cus.LastName.fillna("")).str.replace(r"\s+", " ", regex=True).str.strip()
    ).rename(columns={"CustomerID": "ID_Customer"})[["ID_Customer", "CustomerName"]]

dim_product = pro.merge(cat, on="CategoryID", how="left").rename(columns={"ProductID": "ID_Product"})[
    ["ID_Product", "ProductName", "CategoryName", "Price", "Class", "Resistant", "IsAllergic"]]

dim_employee = emp.assign(EmployeeName=emp.FirstName + " " + emp.LastName,
    HireDate=pd.to_datetime(emp.HireDate).dt.date).rename(columns={"EmployeeID": "ID_Employee"})[
    ["ID_Employee", "EmployeeName", "Gender", "HireDate"]]

# ---------- TRANSFORM : fait ----------
rejets = sal[sal.SalesDate.isna()]                      # ventes sans date
s = sal.dropna(subset=["SalesDate"]).copy()
s = s.merge(pro[["ProductID", "Price"]], on="ProductID", how="left")
s = s.merge(cus[["CustomerID", "CityID"]], on="CustomerID", how="left")
s["TotalPrice"] = (s.Quantity * s.Price * (1 - s.Discount)).round(2)   # TotalPrice source = 0
s["ID_Date"] = s.SalesDate.dt.strftime("%Y%m%d").astype(int)

fact = s.rename(columns={"CityID": "ID_Loc", "CustomerID": "ID_Customer",
    "ProductID": "ID_Product", "SalesPersonID": "ID_Employee"})[
    ["ID_Loc", "ID_Customer", "ID_Product", "ID_Employee", "ID_Date", "Quantity", "Discount", "TotalPrice"]]

# dimension date générée à partir des dates présentes
d = pd.DataFrame({"Date": pd.date_range(s.SalesDate.min().normalize(), s.SalesDate.max().normalize())})
d["ID_Date"] = d.Date.dt.strftime("%Y%m%d").astype(int)
d["Jour"] = d.Date.dt.day
d["NomJour"] = d.Date.dt.day_name()
d["Semaine"] = d.Date.dt.isocalendar().week.astype(int)
d["Mois"] = d.Date.dt.month
d["NomMois"] = d.Date.dt.month_name()
d["Trimestre"] = d.Date.dt.quarter
d["Annee"] = d.Date.dt.year
dim_date = d[["ID_Date", "Date", "Jour", "NomJour", "Semaine", "Mois", "NomMois", "Trimestre", "Annee"]]

# ---------- LOAD (CSV prêts pour PostgreSQL / Power BI) ----------
for name, df in [("dim_localisation", dim_loc), ("dim_customer", dim_customer),
                 ("dim_product", dim_product), ("dim_employee", dim_employee),
                 ("dim_date", dim_date), ("fact_sales", fact), ("rejets_sans_date", rejets)]:
    df.to_csv(f"{dst}/{name}.csv", index=False)
    print(name, len(df))
