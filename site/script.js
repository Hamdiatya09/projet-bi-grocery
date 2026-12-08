// ===== Grocery Insight — logique du site =====
// Les données (DATA) viennent de data.js : agrégats calculés depuis l'entrepôt dwh.

const fmt = (n, d = 0) => Number(n).toLocaleString('fr-FR', { maximumFractionDigits: d });
const fmtMd = n => n >= 1e9 ? fmt(n / 1e9, 2) + ' Md' : n >= 1e6 ? fmt(n / 1e6, 1) + ' M' : fmt(n);

function storageGet(k) { try { return localStorage.getItem(k) || ''; } catch (e) { return ''; } }
function storageSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }

// --- Écran de verrouillage (filtre léger côté navigateur, pas une vraie sécurité serveur) ---
// Le mot de passe est haché en SHA-256. Pour le changer : voir LISEZMOI.md.
const LOCK_PASSWORD_HASH = '182663db173c5782450b5fc67c0125c39c9c3487360172c6dbcb0be217813ab4';
async function sha256(t) {
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t));
  return Array.from(new Uint8Array(b)).map(x => x.toString(16).padStart(2, '0')).join('');
}
function unlockApp() {
  document.getElementById('lock-screen').style.display = 'none';
  document.getElementById('app-content').style.display = '';
  initDashboard();
}
async function checkLockPassword() {
  const input = document.getElementById('lock-input');
  if (await sha256(input.value) === LOCK_PASSWORD_HASH) {
    try { sessionStorage.setItem('gi_unlocked', '1'); } catch (e) {}
    unlockApp();
  } else {
    document.getElementById('lock-error').textContent = 'Mot de passe incorrect.';
    input.value = '';
  }
}
function initLockScreen() {
  let ok = false;
  try { ok = sessionStorage.getItem('gi_unlocked') === '1'; } catch (e) {}
  if (ok) unlockApp();
  else document.getElementById('lock-input').addEventListener('keydown', e => { if (e.key === 'Enter') checkLockPassword(); });
}

// --- Clé d'accès partagée avec le webhook n8n ---
// Le workflow n8n refuse toute requête dont l'en-tête X-Grocery-Key est différent.
// Niveau de protection « équipe interne » : elle est visible dans le code du site.
const GROCERY_API_KEY = 'METTRE_LA_CLE_ICI';

// --- Onglets ---
document.querySelectorAll('.tab').forEach(b => b.addEventListener('click', () => {
  document.querySelectorAll('.tab').forEach(x => x.classList.toggle('active', x === b));
  document.querySelectorAll('.tabpane').forEach(p => p.classList.toggle('active', p.id === 'tab-' + b.dataset.tab));
}));

// --- KPI ---
const K = DATA.kpi;
const KPI_LIST = [
  { name: 'CA (chiffre d\'affaires)', val: fmtMd(K.ca), full: fmt(K.ca, 2),
    what: 'Somme des montants de toutes les ventes (colonne TotalPrice). C\'est la mesure principale : elle dit combien l\'entreprise a encaissé.',
    dax: 'CA = SUM ( Fact_Sales[TotalPrice] )',
    read: 'À suivre par mois, catégorie, ville. Une baisse sur un mois doit être comparée au nombre de jours disponibles (mai est incomplet).' },
  { name: 'Nb ventes', val: fmtMd(K.ventes), full: fmt(K.ventes),
    what: 'Nombre de lignes de vente (transactions) dans la table de faits.',
    dax: 'Nb ventes = COUNTROWS ( Fact_Sales )',
    read: 'Mesure l\'activité. Si le CA monte sans que le nombre de ventes monte, c\'est que chaque vente vaut plus.' },
  { name: 'Panier moyen', val: fmt(K.panier, 2), full: fmt(K.panier, 2),
    what: 'Valeur moyenne d\'une vente : CA divisé par le nombre de ventes.',
    dax: 'Panier moyen = DIVIDE ( [CA], [Nb ventes] )',
    read: 'Sert à juger la qualité des ventes. On peut l\'augmenter avec des produits plus chers ou des quantités plus grandes.' },
  { name: 'Quantité', val: fmtMd(K.qte), full: fmt(K.qte),
    what: 'Total des unités vendues (colonne Quantity).',
    dax: 'Quantité = SUM ( Fact_Sales[Quantity] )',
    read: 'Mesure le volume. À comparer au CA : si le volume monte mais pas le CA, les prix ou les remises pèsent.' },
  { name: 'Nombre de clients', val: fmt(K.clients), full: fmt(K.clients),
    what: 'Nombre de clients différents qui ont acheté au moins une fois (comptage distinct de ID_Customer).',
    dax: 'Nb clients = DISTINCTCOUNT ( Fact_Sales[ID_Customer] )',
    read: 'Mesure la taille de la clientèle. CA divisé par clients donne la valeur moyenne d\'un client (' + fmt(K.ca / K.clients, 0) + ').' },
  { name: 'Remise moyenne', val: (K.remise * 100).toFixed(1).replace('.', ',') + ' %', full: K.remise,
    what: 'Taux de remise moyen accordé sur les ventes (moyenne de la colonne Discount).',
    dax: 'Remise moyenne = AVERAGE ( Fact_Sales[Discount] )',
    read: 'Une remise faible (3 %) montre que les promotions pèsent peu sur le CA. À surveiller si elle augmente.' }
];
const KPI_STYLE = [
  { c: '#16A34A', i: '💰', n: K.ca, f: v => fmtMd(v) },
  { c: '#2563EB', i: '🧾', n: K.ventes, f: v => fmtMd(v) },
  { c: '#7C3AED', i: '🛒', n: K.panier, f: v => fmt(v, 2) },
  { c: '#F59E0B', i: '📦', n: K.qte, f: v => fmtMd(v) },
  { c: '#0891B2', i: '👥', n: K.clients, f: v => fmt(v) },
  { c: '#DC2626', i: '🏷️', n: K.remise * 100, f: v => v.toFixed(1).replace('.', ',') + ' %' }
];
function countUp() {
  document.querySelectorAll('.kpi b').forEach((el, i) => {
    const st = KPI_STYLE[i]; if (!st) return;
    const t0 = performance.now(), dur = 1400;
    (function step(t) {
      const p = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - p, 3);
      el.textContent = st.f(st.n * e);
      if (p < 1) requestAnimationFrame(step); else el.textContent = KPI_LIST[i].val;
    })(t0);
  });
}
function initKpis() {
  document.getElementById('kpis').innerHTML = KPI_LIST.map((k, i) => { const st = KPI_STYLE[i] || {};
    return '<div class="kpi" style="--c:' + st.c + ';animation-delay:' + (i * 90) + 'ms"><em>' + st.i + '</em><span>' + k.name + '</span><b>' + k.val + '</b></div>'; }).join('');
  countUp();
  document.getElementById('kpi-doc').innerHTML = KPI_LIST.map(k =>
    '<div class="kpi-item"><h3>' + k.name + '<em>' + k.val + '</em></h3><p><b>Définition :</b> ' + k.what + '</p><p><b>Comment lire :</b> ' + k.read + '</p><code>' + k.dax + '</code></div>').join('');
}

// --- Graphiques ---
const TEAL = '#14B8A6', NAVY = '#1F2A44';
// Vert = au-dessus de la moyenne (+5 %), orange = proche de la moyenne, rouge = en dessous (-5 %)
const GOOD = '#16A34A', MID = '#F59E0B', BAD = '#DC2626';
const INCOMPLET = '#94A3B8';
function colorFor(v, avg) { return v >= avg * 1.05 ? GOOD : v <= avg * 0.95 ? BAD : MID; }
function bar(id, rows, label, horizontal) {
  const full = rows.filter(r => r.nom !== 'Mai');
  const avg = full.reduce((a, r) => a + r.ca, 0) / full.length;
  const JM = { Janvier: 31, 'Février': 28, Mars: 31, Avril: 30 };
  const pj = r => r.ca / (JM[r.nom] || 1);
  const avgj = full.length && JM[full[0].nom] ? full.reduce((a, r) => a + pj(r), 0) / full.length : 0;
  // Pour les mois, on compare le CA par jour (février a moins de jours)
  const col = r => r.nom === 'Mai' ? INCOMPLET : (avgj ? colorFor(pj(r), avgj) : colorFor(r.ca, avg));
  const delay = c => c.type === 'data' ? c.dataIndex * 90 : 0;
  new Chart(document.getElementById(id), { type: 'bar',
    data: { labels: rows.map(label), datasets: [{ data: rows.map(r => r.ca), backgroundColor: rows.map(r => col(r)), borderRadius: 6, hoverBackgroundColor: rows.map(r => col(r) + 'CC') }] },
    options: { animation: { duration: 1200, easing: 'easeOutQuart', delay },
      plugins: { legend: { display: false }, tooltip: { callbacks: { label: c => fmtMd(c.parsed[horizontal ? 'x' : 'y']) + ' (' + (c.parsed[horizontal ? 'x' : 'y'] / avg * 100 - 100).toFixed(0).replace('-', '−') + ' % vs moyenne)' } } },
      indexAxis: horizontal ? 'y' : 'x',
      scales: { [horizontal ? 'x' : 'y']: { beginAtZero: true, ticks: { callback: v => fmtMd(v) } }, [horizontal ? 'y' : 'x']: { ticks: { autoSkip: false } } } } });
}
let dashDone = false;
function initDashboard() {
  initKpis();
  if (dashDone || typeof Chart === 'undefined') return;
  dashDone = true;
  bar('c-mois', DATA.mois, r => r.nom);
  bar('c-cat', DATA.categories, r => r.CategoryName, true);
  bar('c-ville', DATA.villes.slice(0, 10), r => r.City, true);
  bar('c-emp', DATA.employes, r => r.EmployeeName, true);
  bar('c-prod', DATA.produits.slice(0, 10), r => r.ProductName, true);
  initPrev();
  new Chart(document.getElementById('c-jour'), { type: 'doughnut',
    data: { labels: DATA.jours.map(r => r.NomJour), datasets: [{ data: DATA.jours.map(r => r.ca), backgroundColor: DATA.jours.map(r => colorFor(r.ca, DATA.jours.reduce((a, x) => a + x.ca, 0) / DATA.jours.length)), borderColor: '#fff', borderWidth: 3, hoverOffset: 12 }] },
    options: { animation: { animateRotate: true, animateScale: true, duration: 1400 }, plugins: { legend: { position: 'right' }, tooltip: { callbacks: { label: c => c.label + ' : ' + fmtMd(c.parsed) } } } } });
}

// --- Prévision ---
function initPrev() {
  const hist = DATA.mois.slice(0, 4).map(m => ({ nom: m.nom, ca: m.ca }));
  const may = { nom: 'Mai (9 j observés + 22 j prévus)', ca: PREV.mai.total };
  const fut = PREV.mois;
  const labels = [...hist.map(r => r.nom), may.nom, ...fut.map(r => r.nom)];
  const nh = hist.length + 1;
  new Chart(document.getElementById('c-prev'), { type: 'bar',
    data: { labels, datasets: [
      { label: 'Historique', data: [...hist.map(r => r.ca), null, ...fut.map(() => null)], backgroundColor: '#2563EB', borderRadius: 6 },
      { label: 'Mai estimé', data: [...hist.map(() => null), may.ca, ...fut.map(() => null)], backgroundColor: '#9FE9DF', borderRadius: 4 },
      { label: 'Prévision', data: [...Array(nh).fill(null), ...fut.map(r => r.ca)], backgroundColor: '#8B5CF6', borderRadius: 6 },
      { type: 'line', label: 'Borne haute 95 %', data: [...Array(nh).fill(null), ...fut.map(r => r.haut)], borderColor: NAVY, borderDash: [5, 4], pointRadius: 3, fill: false },
      { type: 'line', label: 'Borne basse 95 %', data: [...Array(nh).fill(null), ...fut.map(r => r.bas)], borderColor: NAVY, borderDash: [5, 4], pointRadius: 3, fill: false } ] },
    options: { animation: { duration: 1400, easing: 'easeOutQuart' }, plugins: { tooltip: { callbacks: { label: c => c.dataset.label + ' : ' + fmtMd(c.parsed.y) } } },
      scales: { y: { beginAtZero: true, ticks: { callback: v => fmtMd(v) } }, x: { ticks: { autoSkip: false } } } } });
  document.getElementById('prev-table').innerHTML = '<table class="pt"><tr><th>Mois</th><th>Jours</th><th>CA prévu</th><th>Intervalle 95 %</th><th>Ventes prévues</th></tr>' +
    fut.map(r => '<tr><td>' + r.nom + ' 2018</td><td>' + r.jours + '</td><td><b>' + fmtMd(r.ca) + '</b></td><td>' + fmtMd(r.bas) + ' à ' + fmtMd(r.haut) + '</td><td>' + fmt(r.ventes) + '</td></tr>').join('') +
    '<tr><td><b>Total 6 mois</b></td><td>' + fut.reduce((a, r) => a + r.jours, 0) + '</td><td><b>' + fmtMd(fut.reduce((a, r) => a + r.ca, 0)) + '</b></td><td></td><td>' + fmt(fut.reduce((a, r) => a + r.ventes, 0)) + '</td></tr></table>';
  document.getElementById('prev-method').innerHTML =
    '<p><b>Méthode.</b> ' + PREV.methode + '</p>' +
    '<ul><li>Historique : ' + PREV.jours_historique + ' jours (1er janvier au 9 mai 2018). Niveau moyen : ' + fmtMd(PREV.niveau_jour) + ' par jour.</li>' +
    '<li>Tendance : pente de +' + fmt(PREV.tendance.pente_jour) + ' par jour, non significative (p = ' + PREV.tendance.p + '). On garde donc un niveau stable.</li>' +
    '<li>Effet du jour de la semaine : non significatif (test ANOVA, p = 0,87).</li>' +
    '<li>Mai : seulement 9 jours existent dans les données. Les 22 jours restants sont estimés avec le même niveau.</li></ul>' +
    '<p><b>Test de fiabilité (le modèle prédit des mois déjà connus) :</b></p><ul>' + PREV.backtest.map(b => '<li>' + b.test + ' : erreur de ' + String(b.erreur_pct).replace('.', ',') + ' %</li>').join('') + '</ul>' +
    '<p><b>Limites.</b> Avec 4 mois d\'historique, on ne peut pas mesurer une saisonnalité annuelle (fêtes, été). La prévision suppose que le rythme actuel continue. Un événement exceptionnel (promotion, fermeture) ne peut pas être prévu.</p>';
}

// --- Power BI ---
// Lien privé du rapport publié (Mon espace de travail). Il s'ouvre dans un nouvel onglet quand on est connecté à Power BI.
const PBI_REPORT_URL = 'https://app.powerbi.com/groups/me/reports/28a3c3bd-e599-4c5e-b179-e75f0a0f1cae?ctid=604f1a96-cbe8-43f8-abbf-f8eaf5d85730&pbi_source=linkShare';
function isEmbeddable(u) { return /reportEmbed|\/view\?r=/.test(u); }
function showPbi(url) {
  const setup = document.getElementById('pbi-setup'), f = document.getElementById('pbi-iframe');
  if (isEmbeddable(url)) { f.src = url; f.style.display = 'block'; setup.style.display = 'none'; }
  else { f.style.display = 'none'; setup.style.display = ''; }
  document.getElementById('pbi-open').href = url;
}
function loadPowerBI() {
  const raw = document.getElementById('pbi-url-input').value.trim();
  if (!raw) return;
  const m = raw.match(/src=["']([^"']+)["']/i);
  const url = m ? m[1] : raw;
  storageSet('gi_pbi_url', url);
  showPbi(url);
}
document.getElementById('pbi-url-input').value = storageGet('gi_pbi_url') || PBI_REPORT_URL;
showPbi(storageGet('gi_pbi_url') || PBI_REPORT_URL);

// --- Assistant ---
const SESSION_ID = 'gi-' + Math.random().toString(36).slice(2) + '-' + Date.now();
function getWebhookUrl() {
  const v = document.getElementById('webhook-url-input').value.trim();
  if (v) storageSet('gi_webhook_url', v);
  return v;
}
document.getElementById('webhook-url-input').value = storageGet('gi_webhook_url');
function updateMode() {
  document.getElementById('mode-label').textContent = getWebhookUrl() ? 'Connecté à Claude via n8n' : 'Mode local · sans IA';
}
document.getElementById('webhook-url-input').addEventListener('change', updateMode);
updateMode();

function appendMessage(role, text) {
  const s = document.getElementById('chat-scroll'), d = document.createElement('div');
  d.className = 'msg ' + (role === 'user' ? 'user' : 'bot'); d.textContent = text;
  s.appendChild(d); s.scrollTop = s.scrollHeight; return d;
}
function appendLoading() {
  const s = document.getElementById('chat-scroll'), d = document.createElement('div');
  d.className = 'msg bot loading'; d.innerHTML = '<span></span><span></span><span></span>';
  s.appendChild(d); s.scrollTop = s.scrollHeight; return d;
}

// Réponses locales (sans IA, gratuites) : règles sur les agrégats de data.js
const norm = t => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
function localAnswer(q) {
  const t = norm(q);
  const top = (rows, key, n) => rows.slice(0, n).map((r, i) => (i + 1) + '. ' + r[key] + ' : ' + fmtMd(r.ca)).join('\n');
  const total = K.ca;
  // 0) Prévisions
  if (/(previ|predi|futur|prochain|projection|estim)/.test(t) || PREV.mois.some(m => t.includes(norm(m.nom)))) {
    const fm = PREV.mois.find(m => t.includes(norm(m.nom)));
    if (fm) return fm.nom + ' 2018 (prévision) : CA ' + fmtMd(fm.ca) + ', intervalle à 95 % de ' + fmtMd(fm.bas) + ' à ' + fmtMd(fm.haut) + ', environ ' + fmt(fm.ventes) + ' ventes.';
    const tot = PREV.mois.reduce((a, r) => a + r.ca, 0);
    return 'Prévision du CA, juin à novembre 2018 :\n' + PREV.mois.map(r => r.nom + ' : ' + fmtMd(r.ca) + ' (' + fmtMd(r.bas) + ' à ' + fmtMd(r.haut) + ')').join('\n') + '\nTotal 6 mois : ' + fmtMd(tot) + '.\nMéthode : CA journalier stable (' + fmtMd(PREV.niveau_jour) + ' par jour) × nombre de jours. Erreur mesurée sur les mois connus : moins de 0,3 %. Limite : 4 mois d\'historique, pas de saisonnalité annuelle mesurable. Détails dans l\'onglet Prévision 6 mois.';
  }
  // 1) Explication d'un KPI
  if (/(explique|definition|c.est quoi|signifie|formule|comment.*calcul)/.test(t)) {
    const map = [['panier', 2], ['nb vente|nombre de vente|transaction', 1], ['quantite', 3], ['client', 4], ['remise', 5], ['\\bca\\b|chiffre', 0]];
    for (const [re, i] of map) if (new RegExp(re).test(t)) { const k = KPI_LIST[i]; return k.name + ' : ' + k.what + '\nFormule : ' + k.dax + '\n' + k.read; }
    return 'Les 6 KPI : CA, Nb ventes, Panier moyen, Quantité, Nombre de clients, Remise moyenne. Demandez « explique le panier moyen » par exemple (voir aussi l\'onglet Les KPI expliqués).';
  }
  // 2) Un mois précis
  const mois = DATA.mois.find(m => t.includes(norm(m.nom)));
  if (mois) return mois.nom + ' : CA ' + fmtMd(mois.ca) + ' (' + fmt(mois.ventes) + ' ventes, ' + fmt(mois.qte) + ' unités), soit ' + (mois.ca / total * 100).toFixed(1) + ' % du CA total.' + (mois.Mois === 5 ? ' Mai est incomplet.' : '');
  // 3) Une catégorie, une ville, un employé, un produit, un jour précis
  const cat = DATA.categories.find(r => t.includes(norm(r.CategoryName)));
  if (cat) { const rang = DATA.categories.indexOf(cat) + 1; return 'Catégorie ' + cat.CategoryName + ' : CA ' + fmtMd(cat.ca) + ', ' + (cat.ca / total * 100).toFixed(1) + ' % du total, rang ' + rang + ' sur ' + DATA.categories.length + '.'; }
  const ville = DATA.villes.find(r => t.includes(norm(r.City)));
  if (ville) return 'Ville ' + ville.City + ' : CA ' + fmtMd(ville.ca) + ' (rang ' + (DATA.villes.indexOf(ville) + 1) + ' des 96 villes).';
  const emp = DATA.employes.find(r => t.includes(norm(r.EmployeeName)));
  if (emp) return emp.EmployeeName + ' : CA ' + fmtMd(emp.ca) + ' (rang ' + (DATA.employes.indexOf(emp) + 1) + ' des 23 employés).';
  const prod = DATA.produits.find(r => t.includes(norm(r.ProductName)));
  if (prod) return prod.ProductName + ' : CA ' + fmtMd(prod.ca) + ' (rang ' + (DATA.produits.indexOf(prod) + 1) + ' des 452 produits).';
  const jour = { lundi: 'Monday', mardi: 'Tuesday', mercredi: 'Wednesday', jeudi: 'Thursday', vendredi: 'Friday', samedi: 'Saturday', dimanche: 'Sunday' };
  for (const [fr, en] of Object.entries(jour)) if (t.includes(fr)) { const j = DATA.jours.find(r => r.NomJour === en); return fr[0].toUpperCase() + fr.slice(1) + ' : CA ' + fmtMd(j.ca) + ' sur la période.'; }
  // 4) Classements et questions générales
  const n = parseInt((t.match(/top\s*(\d+)/) || t.match(/(\d+)\s*(premier|meilleur)/) || [])[1]) || 3;
  if (/(meilleur|plus fort|plus eleve).*mois|mois.*(meilleur|plus)/.test(t)) { const m = [...DATA.mois].sort((a, b) => b.ca - a.ca)[0]; return 'Le meilleur mois est ' + m.nom + ' : ' + fmtMd(m.ca) + '. Mai est incomplet, donc plus bas.'; }
  if (/(pire|plus faible|moins).*mois/.test(t)) { const m = [...DATA.mois].sort((a, b) => a.ca - b.ca)[0]; return 'Le mois le plus faible est ' + m.nom + ' : ' + fmtMd(m.ca) + ' (mois incomplet).'; }
  if (/mois|evolution|tendance/.test(t)) return 'CA par mois :\n' + DATA.mois.map(m => m.nom + ' : ' + fmtMd(m.ca)).join('\n') + '\nMai est incomplet.';
  if (/cat[ée]gor|rayon/.test(t) || /categor/.test(t)) return 'CA par catégorie (top ' + Math.max(n, 5) + ') :\n' + top(DATA.categories, 'CategoryName', Math.max(n, 5));
  if (/ville/.test(t)) return 'Top ' + n + ' des villes :\n' + top(DATA.villes, 'City', Math.min(n, 15));
  if (/employ|vendeur/.test(t)) return 'Top ' + n + ' des employés :\n' + top(DATA.employes, 'EmployeeName', Math.min(n, 10));
  if (/produit|article/.test(t)) return 'Top ' + n + ' des produits :\n' + top(DATA.produits, 'ProductName', Math.min(n, 15));
  if (/jour|semaine/.test(t)) return 'CA par jour de la semaine :\n' + top(DATA.jours, 'NomJour', 7);
  if (/panier/.test(t)) return 'Le panier moyen est de ' + fmt(K.panier, 2) + ' (CA divisé par le nombre de ventes).';
  if (/client/.test(t)) return fmt(K.clients) + ' clients différents ont acheté, soit environ ' + fmt(K.ca / K.clients, 0) + ' de CA par client.';
  if (/remise|promo/.test(t)) return 'La remise moyenne est de ' + (K.remise * 100).toFixed(1) + ' %. Elle pèse peu sur le CA.';
  if (/quantit|unite|volume/.test(t)) return fmt(K.qte) + ' unités vendues (' + fmt(K.qte / K.ventes, 1) + ' par vente en moyenne).';
  if (/vente|transaction/.test(t)) return fmt(K.ventes) + ' ventes (lignes de transaction).';
  if (/\bca\b|chiffre|total|revenu/.test(t)) return 'Le chiffre d\'affaires total est de ' + fmt(K.ca, 2) + ' (' + fmtMd(K.ca) + '), pour ' + fmt(K.ventes) + ' ventes.';
  if (/(periode|donnee|dataset|base)/.test(t)) return 'Données : ventes de janvier à mai 2018 (mai incomplet), États-Unis uniquement, ' + K.villes + ' villes, ' + K.produits + ' produits, ' + K.employes + ' employés.';
  return 'Je peux répondre sur : CA, ventes, panier moyen, quantité, clients, remise ; un mois (« CA en mars »), une catégorie (« Meat »), une ville, un employé, un produit ; des classements (« top 5 des villes ») ; et l\'explication des KPI (« explique le panier moyen »).';
}

async function callAssistant(text) {
  const url = getWebhookUrl();
  if (!url) { appendMessage('bot', localAnswer(text)); return; }
  const loading = appendLoading();
  try {
    const r = await fetch(url, { method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Grocery-Key': GROCERY_API_KEY },
      body: JSON.stringify({ message: text, sessionId: SESSION_ID }) });
    if (r.status === 401) throw new Error('clé d\'accès refusée par le webhook');
    const d = await r.json();
    loading.remove();
    appendMessage('bot', d.error ? 'Erreur : ' + d.error : (d.reply || d.output || 'Pas de réponse.'));
  } catch (e) {
    loading.remove();
    appendMessage('bot', 'Erreur de connexion au webhook : ' + e.message);
  }
}
function sendMessage() {
  const i = document.getElementById('chat-input'), t = i.value.trim();
  if (!t) return;
  appendMessage('user', t); i.value = ''; callAssistant(t);
}
function askSuggestion(el) { appendMessage('user', el.textContent); callAssistant(el.textContent); }
document.getElementById('chat-input').addEventListener('keydown', e => {
  if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMessage(); }
});

initLockScreen();

// --- Animations d'apparition ---
document.querySelectorAll('.card').forEach((c, i) => { c.style.animationDelay = (i * 80) + 'ms'; });
document.querySelectorAll('.tab').forEach(b => b.addEventListener('click', () => { if (b.dataset.tab === 'dash') countUp(); }));
