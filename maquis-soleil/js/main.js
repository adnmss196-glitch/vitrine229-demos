/* Le Maquis du Soleil v4 : la table (commande), les liens WhatsApp et les horaires. Sans dépendance. */
const CONFIG = {
  demo: true,                     // vrai client : false, et renseigner whatsapp
  numeroAgence: "2290155703872",  // en démo, tout arrive à l'agence
  whatsapp: "22900000000",        // [À fournir par le client] format international, sans + ni espaces
  fuseau: "Africa/Porto-Novo",
  qteMax: 20,
  // 0 = dimanche ... 6 = samedi, heures décimales
  heures: { 0: [12, 21], 1: [11, 22], 2: [11, 22], 3: [11, 22], 4: [11, 22], 5: [11, 22], 6: [11, 23.5] },
};
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const prix = (n) => `${n.toLocaleString("fr-FR")}\u00a0FCFA`;
const lien = (t) => `https://wa.me/${CONFIG.demo ? CONFIG.numeroAgence : CONFIG.whatsapp}?text=${encodeURIComponent(t)}`;

// ---------- La carte, lue dans la page : un prix ne se trouve qu'à un endroit ----------
const carte = {};
$$(".plat[data-id]").forEach((p) => { carte[p.dataset.id] = { nom: p.dataset.name, prix: Number(p.dataset.price) }; });

// ---------- La table ----------
const CLE = "maquis-table";
let table = {};
try {
  const lu = JSON.parse(localStorage.getItem(CLE)) || {};
  for (const id in lu) if (carte[id] && lu[id] > 0) table[id] = Math.min(CONFIG.qteMax, Math.floor(lu[id]));
} catch { table = {}; }

const bulle = $("[data-bulle]");
let minuterie;
function dire(t) {
  bulle.textContent = t;
  bulle.classList.add("vue");
  clearTimeout(minuterie);
  minuterie = setTimeout(() => bulle.classList.remove("vue"), 2200);
}

function changer(id, delta) {
  const n = Math.min(CONFIG.qteMax, (table[id] || 0) + delta);
  if (n > 0) table[id] = n; else delete table[id];
  try { localStorage.setItem(CLE, JSON.stringify(table)); } catch { /* navigation privée */ }
  dessinerTable();
}
const total = () => Object.entries(table).reduce((s, [id, n]) => s + carte[id].prix * n, 0);

function dessinerTable() {
  const n = Object.values(table).reduce((a, b) => a + b, 0);
  $$("[data-nombre]").forEach((e) => { e.textContent = n; });
  $$("[data-total]").forEach((e) => { e.textContent = prix(total()); });
  $(".barre").classList.toggle("pleine", n > 0);
  $("[data-vide]").hidden = n > 0;
  $("[data-pied]").hidden = n === 0;
  $("[data-lignes]").replaceChildren(...Object.entries(table).map(([id, q]) => {
    const li = document.createElement("li");
    const img = new Image(62, 62);
    img.src = $(`.plat[data-id="${id}"] img`).src;
    img.alt = "";
    const txt = document.createElement("div");
    const nom = document.createElement("strong");
    nom.textContent = carte[id].nom;
    const m = document.createElement("span");
    m.className = "montant";
    m.textContent = prix(carte[id].prix * q);
    txt.append(nom, m);
    const qte = document.createElement("div");
    qte.className = "qte";
    const bouton = (d) => {
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = d > 0 ? "+" : "−";
      b.dataset.id = id;
      b.dataset.delta = d;
      b.setAttribute("aria-label", `${d > 0 ? "Ajouter" : "Retirer"} un ${carte[id].nom}`);
      return b;
    };
    const o = document.createElement("output");
    o.textContent = q;
    qte.append(bouton(-1), o, bouton(1));
    li.append(img, txt, qte);
    return li;
  }));
  majEnvoi();
}

function majEnvoi() {
  const lignes = Object.entries(table).map(([id, q]) => `- ${q} × ${carte[id].nom} : ${prix(carte[id].prix * q)}`);
  const note = $("#precision").value.trim();
  let t = CONFIG.demo ? "Bonjour, j'ai testé la démo Le Maquis du Soleil. Voici la commande test :\n\n" : "Bonjour, je voudrais commander :\n\n";
  t += `${lignes.join("\n")}\n\nTotal : ${prix(total())}\nMode : ${$('input[name="mode"]:checked').value}`;
  if (note) t += `\nPrécision : ${note}`;
  if (CONFIG.demo) t += "\n\nJe voudrais un site comme celui-ci pour mon commerce.";
  $("[data-envoyer]").href = lien(t);
}
$$('input[name="mode"]').forEach((r) => r.addEventListener("change", majEnvoi));
$("#precision").addEventListener("input", majEnvoi);

document.addEventListener("click", (e) => {
  const plus = e.target.closest(".plus");
  if (plus) {
    const id = plus.closest("[data-id]").dataset.id;
    changer(id, 1);
    dire(`Sur la table : ${table[id]} × ${carte[id].nom}`);
  }
  const q = e.target.closest("[data-delta]");
  if (q) {
    const { id, delta } = q.dataset;
    changer(id, Number(delta));
    ($(`[data-lignes] [data-id="${id}"][data-delta="${delta}"]`) || $(".fermer")).focus();
  }
});
const tiroir = $("#commande");
$$("[data-ouvrir]").forEach((b) => b.addEventListener("click", () => tiroir.showModal()));
tiroir.addEventListener("click", (e) => { if (e.target === tiroir) tiroir.close(); });

// ---------- Liens WhatsApp ----------
$$(".js-wa").forEach((a) => {
  a.href = lien(CONFIG.demo
    ? "Bonjour, j'ai vu la démo Le Maquis du Soleil et je voudrais un site comme celui-ci pour mon commerce."
    : a.dataset.message || "Bonjour !");
  a.target = "_blank";
  a.rel = "noopener";
});

// ---------- Ouvert ou fermé, à l'heure du Bénin ----------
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
  const [a, b] = CONFIG.heures[jour];
  const ouvert = h >= a && h < b;
  $("#statut").className = `statut ${ouvert ? "ouvert" : "ferme"}`;
  $("#statut").textContent = ouvert ? `Ouvert jusqu'à ${heure(b)}`
    : h < a ? `Fermé, ouvre à ${heure(a)}` : `Fermé, ouvre demain à ${heure(CONFIG.heures[(jour + 1) % 7][0])}`;
}
majStatut();
setInterval(majStatut, 60000);
dessinerTable();
