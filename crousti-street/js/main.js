/* ==========================================================
   Crousti Street v4 — scripts (vanilla, sans dépendance)
   Fiche produit, panier, commande WhatsApp, horaires.
   ========================================================== */

// ---------- Réglages du commerce (à adapter pour chaque client) ----------
const CONFIG = {
  // Mode démo (portfolio) : les commandes et messages vont à l'agence, jamais à un numéro fictif.
  // Pour un vrai client : demo = false et renseigner whatsapp.
  demo: true,
  numeroAgence: "2290155703872", // WhatsApp de l'agence (+229 01 55 70 38 72)
  whatsapp: "22900000000",       // [À fournir par le client] format international sans + ni espaces
  devise: "FCFA",
  fuseau: "Africa/Porto-Novo", // le badge suit l'heure du restaurant, pas celle du visiteur
  qteMax: 20,
  // 0 = dimanche … 6 = samedi ; [ouverture, fermeture] en heures décimales ; null = fermé
  hours: { 0: [12, 24], 1: [12, 24], 2: [12, 24], 3: [12, 24], 4: [12, 24], 5: [12, 24], 6: [12, 24] },
};

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
const prix = (n) => `${n.toLocaleString("fr-FR")}\u00a0${CONFIG.devise}`;
const numeroCible = () => (CONFIG.demo ? CONFIG.numeroAgence : CONFIG.whatsapp);
const lienWhatsApp = (texte) => `https://wa.me/${numeroCible()}?text=${encodeURIComponent(texte)}`;

// ---------- Message éphémère ----------
const toast = $("[data-toast]");
let toastTimer;
function afficherToast(texte) {
  toast.textContent = texte;
  toast.classList.add("is-visible");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("is-visible"), 2400);
}

// ---------- Panier (gardé dans le navigateur) ----------
const STORAGE_KEY = "crousti-panier-fcfa";
let panier = [];
try { panier = JSON.parse(localStorage.getItem(STORAGE_KEY)) || []; } catch { panier = []; }
// On ne garde que des lignes valides (protection contre des données anciennes ou modifiées)
panier = Array.isArray(panier)
  ? panier.filter((l) => l && typeof l.id === "string" && typeof l.name === "string" && Number.isFinite(l.price) && l.qty > 0)
  : [];

function produitDepuis(el) {
  return { id: el.dataset.id, name: el.dataset.name, price: Number(el.dataset.price), desc: el.dataset.desc, img: el.dataset.img };
}

function ajouter(produit, quantite = 1) {
  const ligne = panier.find((l) => l.id === produit.id);
  if (ligne) ligne.qty = Math.min(CONFIG.qteMax, ligne.qty + quantite);
  else panier.push({ id: produit.id, name: produit.name, price: produit.price, qty: Math.min(CONFIG.qteMax, quantite) });
  enregistrer();
  afficherToast(`Ajouté : ${quantite} × ${produit.name}`);
  const bouton = $(".cart-button");
  bouton.classList.remove("bump"); void bouton.offsetWidth; bouton.classList.add("bump");
}

function changerQuantite(id, delta) {
  const ligne = panier.find((l) => l.id === id);
  if (!ligne) return;
  ligne.qty = Math.min(CONFIG.qteMax, ligne.qty + delta);
  if (ligne.qty <= 0) panier = panier.filter((l) => l.id !== id);
  enregistrer();
}

function enregistrer() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(panier)); } catch { /* navigation privée */ }
  rendrePanier();
}

const totalPanier = () => panier.reduce((s, l) => s + l.price * l.qty, 0);
const nombreArticles = () => panier.reduce((s, l) => s + l.qty, 0);

// Construit un bouton de quantité sans injecter de HTML
function boutonQte(ligne, delta) {
  const b = document.createElement("button");
  b.type = "button";
  b.className = "qty__btn";
  b.dataset.line = ligne.id;
  b.dataset.delta = String(delta);
  b.setAttribute("aria-label", `${delta > 0 ? "Ajouter" : "Retirer"} un ${ligne.name}`);
  b.textContent = delta > 0 ? "+" : "−";
  if (delta > 0 && ligne.qty >= CONFIG.qteMax) b.disabled = true;
  return b;
}

function rendrePanier() {
  const n = nombreArticles();
  const total = totalPanier();
  $$("[data-cart-count]").forEach((el) => { el.textContent = n; });
  $("[data-cart-label-bar]").textContent = n ? `Panier (${n})` : "Mon panier";
  $("[data-cart-total-bar]").textContent = prix(total);
  $("[data-cart-total-bar]").hidden = n === 0;
  $(".cart-button").classList.toggle("has-items", n > 0);
  $("[data-bar]").classList.toggle("has-items", n > 0);
  $(".cart-button").setAttribute("aria-label", `Ouvrir le panier, ${n} article${n > 1 ? "s" : ""}`);

  const liste = $("[data-cart-lines]");
  liste.replaceChildren();
  panier.forEach((l) => {
    const li = document.createElement("li");
    li.className = "line";

    const nom = document.createElement("span");
    nom.className = "line__name";
    nom.textContent = l.name;

    const montant = document.createElement("span");
    montant.className = "line__price";
    montant.textContent = prix(l.price * l.qty);

    const qte = document.createElement("div");
    qte.className = "qty";
    qte.setAttribute("role", "group");
    qte.setAttribute("aria-label", `Quantité de ${l.name}`);
    const valeur = document.createElement("output");
    valeur.className = "qty__value";
    valeur.textContent = l.qty;
    qte.append(boutonQte(l, -1), valeur, boutonQte(l, 1));

    const retirer = document.createElement("button");
    retirer.type = "button";
    retirer.className = "line__remove";
    retirer.dataset.remove = l.id;
    retirer.setAttribute("aria-label", `Retirer ${l.name} du panier`);
    retirer.textContent = "Retirer";

    li.append(nom, montant, qte, retirer);
    liste.appendChild(li);
  });
  $("[data-cart-empty]").hidden = n > 0;
  $("[data-cart-foot]").hidden = n === 0;
  $("[data-cart-total]").textContent = prix(total);
  majLienCommande();
}

// +, − et Retirer dans le panier, en gardant le focus clavier au bon endroit
$("[data-cart-lines]").addEventListener("click", (e) => {
  const btnQty = e.target.closest("[data-delta]");
  const btnRetirer = e.target.closest("[data-remove]");
  if (btnQty) {
    const { line, delta } = btnQty.dataset;
    changerQuantite(line, Number(delta));
    const memeBouton = $(`[data-line="${CSS.escape(line)}"][data-delta="${delta}"]`);
    if (memeBouton && !memeBouton.disabled) memeBouton.focus();
    else ($(`[data-line="${CSS.escape(line)}"][data-delta="-1"]`) || $("#cart .icon-btn")).focus();
  }
  if (btnRetirer) {
    panier = panier.filter((l) => l.id !== btnRetirer.dataset.remove);
    enregistrer();
    ($("#cart .line__remove") || $("#cart .icon-btn")).focus();
  }
});

// ---------- Ouvrir / fermer le panier ----------
const dialogPanier = $("#cart");
$$('[aria-controls="cart"]').forEach((b) => b.addEventListener("click", () => dialogPanier.showModal()));
dialogPanier.addEventListener("click", (e) => { if (e.target === dialogPanier) dialogPanier.close(); });

// ---------- Commande WhatsApp : un vrai lien, mis à jour en continu ----------
// (plus fiable qu'une fenêtre ouverte par script, notamment dans les navigateurs intégrés
// de Facebook, Instagram et WhatsApp, d'où les prospects ouvrent souvent la démo)
const lienCommande = $("[data-send-order]");
function texteCommande() {
  const mode = $('input[name="mode"]:checked').value;
  const note = $("#cart-note").value.trim();
  const lignes = panier.map((l) => `- ${l.qty} × ${l.name} : ${prix(l.price * l.qty)}`);
  let texte = CONFIG.demo
    ? "Bonjour, j'ai testé la démo Crousti Street. Voici la commande test générée par le site :\n\n"
    : "Bonjour, je voudrais commander :\n\n";
  texte += `${lignes.join("\n")}\n\nTotal : ${prix(totalPanier())}\nMode : ${mode}`;
  if (note) texte += `\nPrécision : ${note}`;
  if (CONFIG.demo) texte += "\n\nJe voudrais un site comme celui-ci pour mon commerce.";
  return texte;
}
function majLienCommande() { lienCommande.href = lienWhatsApp(texteCommande()); }
$$('input[name="mode"]').forEach((r) => r.addEventListener("change", majLienCommande));
$("#cart-note").addEventListener("input", majLienCommande);
lienCommande.addEventListener("click", majLienCommande);

// ---------- Fiche produit ----------
const sheet = $("#sheet");
const sheetImg = $(".sheet__img", sheet);
const sheetQty = $(".qty__value", sheet);
let produitCourant = null;
let quantite = 1;

function ouvrirFiche(produit) {
  produitCourant = produit;
  quantite = 1;
  $(".sheet__name", sheet).textContent = produit.name;
  $(".sheet__desc", sheet).textContent = produit.desc;
  if (produit.img) {
    sheetImg.src = `${produit.img}-800.webp`;
    sheetImg.alt = produit.name;
    sheetImg.hidden = false;
  } else {
    sheetImg.removeAttribute("src");
    sheetImg.hidden = true;
  }
  majFiche();
  sheet.showModal();
}

function majFiche() {
  sheetQty.textContent = quantite;
  $('[data-qty="-1"]', sheet).disabled = quantite <= 1;
  $('[data-qty="1"]', sheet).disabled = quantite >= CONFIG.qteMax;
  $(".sheet__add", sheet).textContent = `Ajouter ${prix(produitCourant.price * quantite)}`;
}

$$(".qty__btn", sheet).forEach((b) => b.addEventListener("click", () => {
  quantite = Math.max(1, Math.min(CONFIG.qteMax, quantite + Number(b.dataset.qty)));
  majFiche();
}));

$(".sheet__add", sheet).addEventListener("click", () => {
  sheet.close();
  ajouter(produitCourant, quantite);
});
sheet.addEventListener("click", (e) => { if (e.target === sheet) sheet.close(); });

// Ouvrir la fiche depuis la grille ou la carte ; « + » ajoute directement
document.addEventListener("click", (e) => {
  const ouvrir = e.target.closest(".product__open, .item__open");
  const plus = e.target.closest(".add");
  if (ouvrir) ouvrirFiche(produitDepuis(ouvrir.closest("[data-id]")));
  if (plus) ajouter(produitDepuis(plus.closest("[data-id]")));
});

// ---------- Liens WhatsApp (bouton flottant, barre mobile, bandeau démo) ----------
$$(".js-whatsapp").forEach((lien) => {
  const message = CONFIG.demo
    ? "Bonjour, j'ai vu la démo Crousti Street et je voudrais un site comme celui-ci pour mon commerce."
    : lien.dataset.message || "Bonjour !";
  lien.href = lienWhatsApp(message);
  lien.target = "_blank";
  lien.rel = "noopener";
});

// ---------- Formulaire de contact : prépare le message WhatsApp ----------
// Un vrai lien, mis à jour à chaque frappe : il s'ouvre aussi dans les navigateurs de Facebook et d'Instagram.
const lienContact = $("[data-send-contact]");
function majLienContact() {
  const nom = $("#c-nom").value.trim();
  const msg = $("#c-msg").value.trim();
  lienContact.href = lienWhatsApp(`Bonjour${nom ? `, je suis ${nom}` : ""}.\n${msg || "J'ai une question."}${CONFIG.demo ? "\n\n(Message envoyé depuis la démo Crousti Street)" : ""}`);
}
["#c-nom", "#c-msg"].forEach((s) => $(s).addEventListener("input", majLienContact));
majLienContact();

// ---------- Mode démo : les appels vers un numéro fictif sont bloqués ----------
if (CONFIG.demo) {
  $$('a[href^="tel:"]').forEach((a) => a.addEventListener("click", (e) => {
    e.preventDefault();
    afficherToast("Démo : sur le vrai site, ce bouton appelle le restaurant.");
  }));
}

// ---------- Catégorie active dans la barre ----------
// On fait défiler la barre horizontalement, jamais la page : sinon le défilement
// déclenché par un clic sur une catégorie serait interrompu en route.
const barreCategories = $(".categories__inner");
const liensCategories = $$(".categories a");
const sections = liensCategories.map((a) => $(a.getAttribute("href"))).filter(Boolean);
function activerCategorie(id) {
  liensCategories.forEach((a) => {
    const actif = a.getAttribute("href") === `#${id}`;
    a.classList.toggle("is-active", actif);
    if (actif) {
      a.setAttribute("aria-current", "true");
      const cible = a.offsetLeft - (barreCategories.clientWidth - a.offsetWidth) / 2;
      barreCategories.scrollTo({ left: Math.max(0, cible), behavior: "smooth" });
    } else {
      a.removeAttribute("aria-current");
    }
  });
}
if ("IntersectionObserver" in window) {
  const observer = new IntersectionObserver((entrees) => {
    entrees.forEach((entree) => { if (entree.isIntersecting) activerCategorie(entree.target.id); });
  }, { rootMargin: "-35% 0px -60% 0px" });
  sections.forEach((s) => observer.observe(s));
}

// ---------- Badge « Ouvert / Fermé » ----------
const statut = $("#status");
function heure(h) {
  h %= 24;
  if (h === 0) return "minuit";
  const hh = Math.floor(h);
  const mm = Math.round((h - hh) * 60);
  return `${hh}h${mm ? String(mm).padStart(2, "0") : ""}`;
}
function majStatut() {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone: CONFIG.fuseau, weekday: "short", hour: "numeric", minute: "numeric", hourCycle: "h23" })
    .formatToParts(new Date()).map((x) => [x.type, x.value]));
  const jour = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(p.weekday);
  const h = Number(p.hour) + Number(p.minute) / 60;
  const auj = CONFIG.hours[jour];
  const hier = CONFIG.hours[(jour + 6) % 7];
  const label = $(".status__label", statut);
  let fermeture = null;
  if (auj && h >= auj[0] && h < auj[1]) fermeture = auj[1];
  else if (hier && hier[1] > 24 && h < hier[1] - 24) fermeture = hier[1] - 24;
  if (fermeture !== null) {
    statut.className = "status is-open";
    label.textContent = `Ouvert jusqu'à ${heure(fermeture)}`;
    return;
  }
  statut.className = "status is-closed";
  for (let i = 0; i < 7; i++) {
    const plage = CONFIG.hours[(jour + i) % 7];
    if (!plage || (i === 0 && h >= plage[0])) continue;
    label.textContent = `Fermé, ouvre ${i === 0 ? "" : i === 1 ? "demain " : ""}à ${heure(plage[0])}`;
    return;
  }
  label.textContent = "Fermé";
}
majStatut();
setInterval(majStatut, 60000);

// ---------- Démarrage ----------
$("#year").textContent = new Date().getFullYear();
rendrePanier();
