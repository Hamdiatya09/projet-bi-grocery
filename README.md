# Projet BI Grocery

Entrepôt de données (schéma en étoile) sur le jeu Grocery Sales de Kaggle, avec PostgreSQL, Talend et Power BI.
6 690 599 ventes, janvier à mai 2018, chiffre d'affaires de 4,29 milliards.

## Contenu

| Dossier | Contenu |
| --- | --- |
| docs | PDF des étapes expliquées, guide Talend, dossier du projet |
| sql | Création du schéma `dwh`, chargement, script de démarrage de PostgreSQL |
| etl | `etl_grocery.py` : version Python de l'ETL (génère les CSV du DWH) |
| powerbi | Rapport v5, code de chargement (M) et mesures (DAX) |
| site | Site Grocery Insight (tableau de bord, prévision, assistant) |
| n8n | Workflow de l'assistant IA |
| data | CSV des dimensions et un fichier de faits |

## Étapes

1. Créer la base `dwh_grocery` dans pgAdmin, puis le schéma avec `sql/Projet_charger_grocery.sql` (partie CREATE).
2. Charger les tables avec le job Talend `Alimentation_DWH_Grocery` (voir `docs/GUIDE_Talend_detaille.md`).
3. Contrôler : `SELECT count(*), round(sum(totalprice),2) FROM dwh.fact_sales;` doit donner 6 690 599 et 4 289 242 086,33.
4. Ouvrir `powerbi/Projet_BI_Grocery_v5.pbix`.

## Notes

- `data/fact_sales_part2_7.csv` n'est pas dans le dépôt (fichier trop gros). Le régénérer : `python etl/etl_grocery.py <dossier_csv_kaggle> <sortie>`.
- Les clés et mots de passe ont été retirés. Mettre sa propre clé dans `site/script.js` (`GROCERY_API_KEY`) et dans le workflow n8n.
