# Grocery Insight : site + assistant IA

Même principe que le site Borgdena du stage : écran de mot de passe, tableau de bord, assistant IA protégé par une clé d'accès.

## Ouvrir le site
1. Double-cliquer sur index.html.
2. Mot de passe d'accès : à définir (voir « Changer le mot de passe » plus bas)

## Ce que contient le site
- Tableau de bord : 6 KPI et 6 graphiques (données de l'entrepôt dwh).
- Onglet « Les KPI expliqués » : définition, lecture et formule DAX de chaque KPI.
- Onglet « Rapport Power BI » : coller l'URL ou l'iframe du rapport publié.
- Assistant : fonctionne tout de suite et gratuitement en « mode local » (CA, mois, catégorie, ville, employé, produit, top N, explication des KPI). Avec n8n, il peut utiliser une vraie IA (voir ci-dessous).

## Option gratuite : Gemini (Google AI Studio)
1. Créer une clé gratuite sur aistudio.google.com (Get API key). Pas de carte bancaire.
2. n8n : importer n8n_workflow_grocery_GEMINI_gratuit.json.
3. Credentials > Header Auth : nom `x-goog-api-key`, valeur = la clé Gemini.
4. Publier, copier l'URL de production du Webhook, la coller dans les réglages du site.

## Option payante : Claude (n8n + clé API Anthropic, crédit nécessaire)
1. Dans n8n : Workflows > Import from file > n8n_workflow_grocery.json.
2. Credentials > Header Auth : nom `x-api-key`, valeur = votre clé API Anthropic (à saisir vous-même). L'associer au nœud « Claude ».
3. Activer le workflow, copier l'URL de production du Webhook.
4. Dans le site : « Réglages de l'assistant IA » > coller l'URL.

## Clé d'accès
La clé est dans script.js (GROCERY_API_KEY) et dans le nœud « Clé d'accès valide ? » du workflow. Les deux doivent être identiques. Le site l'envoie dans l'en-tête X-Grocery-Key ; n8n répond 401 sinon. Protection de niveau « équipe interne » : la clé est lisible dans le code du site.

## Changer le mot de passe
Calculer le SHA-256 du nouveau mot de passe (par exemple avec un outil en ligne ou `printf %s "mot" | sha256sum`) et le coller dans LOCK_PASSWORD_HASH (script.js).

## Mettre à jour les données
Relancer le calcul des agrégats depuis le DWH et remplacer data.js.
