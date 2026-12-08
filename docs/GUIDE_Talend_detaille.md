# Job Talend détaillé : Alimentation_DWH_Grocery

Prérequis : PostgreSQL démarre, la base `dwh_grocery` existe, et le script de création du schéma a été exécuté (tables vides dans `dwh`). Pour cela, dans pgAdmin, exécutez seulement la partie CREATE TABLE de `Projet_charger_grocery.sql`, sans les COPY.

## A. Métadonnées (une seule fois)
1. Repository > Metadata > Db Connections > clic droit > Create connection.
   - Nom : `PG_DWH` ; DB Type : PostgreSQL ; Version : V9 and later
   - Host `localhost`, Port `5432`, Database `dwh_grocery`, Schema `dwh`
   - User `postgres`, mot de passe choisi à l'installation
   - Check puis Finish.
2. Repository > Metadata > File delimited > Create. Un par CSV (7 fichiers : localisation, customer, product, employee, date, fact_sales_part1, fact_sales_part2_7).
   - Étape 2 : Format Windows, parcourez le CSV.
   - Étape 3 : Encoding UTF-8 ; Field separator `,` ; Row separator `\n` ; Header = 1 ; cochez « Set heading row as column names » ; Text enclosure `"`.
   - Étape 4 : vérifiez les types (voir tableaux ci-dessous).

## B. Types des colonnes (schémas)
| Fichier / table | Colonnes (type Talend) |
|---|---|
| dim_localisation | ID_Loc Integer ; City String ; Zipcode String ; Country String ; CountryCode String |
| dim_customer | ID_Customer Integer ; CustomerName String |
| dim_product | ID_Product Integer ; ProductName String ; CategoryName String ; Price Double ; Class String ; Resistant String ; IsAllergic String |
| dim_employee | ID_Employee Integer ; EmployeeName String ; Gender String ; HireDate Date (pattern `yyyy-MM-dd`) |
| dim_date | ID_Date Integer ; Date Date (`yyyy-MM-dd`) ; Jour Integer ; NomJour String ; Semaine Integer ; Mois Integer ; NomMois String ; Trimestre Integer ; Annee Integer |
| fact_sales | ID_Loc, ID_Customer, ID_Product, ID_Employee, ID_Date, Quantity : Integer ; Discount Double ; TotalPrice Double |

Attention : pour `Zipcode`, gardez String (zéros au début).

## C. Le job
1. Repository > Job Designs > Create job : `Alimentation_DWH_Grocery`.
2. Placez en premier un `tDBConnection` (Property Type : Repository, choisir `PG_DWH`). Les composants de sortie utiliseront « Use an existing connection ».
3. Reliez-le (OnSubjobOk) à un `tDBRow` :
   - Query : `"TRUNCATE dwh.fact_sales, dwh.dim_localisation, dwh.dim_customer, dwh.dim_product, dwh.dim_employee, dwh.dim_date"`
4. Pour chaque dimension (ordre : localisation, customer, product, employee, date) :
   - Glissez la métadonnée du CSV : composant `tFileInputDelimited`.
   - Ajoutez `tMap` ; reliez Main > tMap.
   - Ajoutez `tDBOutput` ; reliez la sortie du tMap (nommez-la `out`).
   - Dans le tMap : glissez toutes les colonnes d'entrée vers `out`. Pour customer et product, ajoutez un nettoyage si besoin : `row1.CustomerName.trim()`.
   - `tDBOutput` : Use existing connection, Table `"dim_xxx"` (en minuscules), Action on table : Default, Action on data : Insert, Schema : Edit schema > Sync columns (les noms Talend `ID_Loc` doivent correspondre à `id_loc` : PostgreSQL ignore la casse dans ce cas).
   - Reliez les sous-jobs entre eux par OnSubjobOk.
5. Fact : deux `tFileInputDelimited` (part1 puis part2_7), chacun vers un `tMap` simple, puis `tDBOutput` sur `"fact_sales"`.
   - Advanced settings : cochez « Use batch », Batch size `10000`.
   - Pour aller plus vite : à la place de tDBOutput, utilisez `tDBBulkExec` ou le `COPY` dans `tDBRow` (voir D).
6. Dernier sous-job : `tDBRow`, avec ces requêtes (une par tDBRow) :
   - `"CREATE INDEX IF NOT EXISTS ix_fact_date ON dwh.fact_sales(id_date)"` (idem ix_fact_loc sur id_loc et ix_fact_prod sur id_product)
   - `"ANALYZE"`
7. `tDBCommit` puis `tDBClose` à la fin.
8. Lancez : onglet Run > Run. La fact (6,7 millions de lignes) peut prendre 20 à 40 minutes avec tDBOutput.

## D. Option rapide pour la fact
Si c'est trop lent : un `tDBRow` avec
`"COPY dwh.fact_sales FROM 'C:/Users/user/Downloads/dwh_grocery/fact_sales_part1.csv' WITH (FORMAT csv, HEADER true)"`
(puis le même pour part2_7). Le chemin doit être lisible par le serveur PostgreSQL.

## E. Contrôle
Dans pgAdmin : `SELECT count(*), round(sum(totalprice),2) FROM dwh.fact_sales;`
Attendu : 6690599 et 4289242086.33.

## F. Captures pour la présentation
Le job complet, le tMap d'une dimension, et le résultat du Run (lignes traitées).
