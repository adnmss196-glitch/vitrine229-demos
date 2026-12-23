/* Le burger s'ouvre au défilement, montre ses couches, puis se referme d'un coup : « smashé ».
   Sans ce fichier, la page reste complète : burger fermé, ingrédients et bouton visibles. */
(() => {
  const scene = document.querySelector("#scene");
  const calme = matchMedia("(prefers-reduced-motion: reduce)");
  if (!scene || calme.matches) return;

  const root = document.documentElement;
  const stage = scene.querySelector(".stage");
  const burger = scene.querySelector(".burger");
  const couches = [...scene.querySelectorAll("[data-layer]")].sort((a, b) => a.dataset.layer - b.dataset.layer);
  const notes = [...scene.querySelectorAll(".notes li")];
  const mots = [...scene.querySelectorAll(".giant span")];
  const intro = scene.querySelector(".intro");
  const large = matchMedia("(min-width: 960px)");

  // Écart de chaque couche une fois ouvert, et position de sa légende, en fraction de la hauteur du burger
  const ECART = [-0.40, -0.17, 0.02, 0.21, 0.40];
  const CENTRE = [0.17, 0.44, 0.55, 0.73, 0.89]; // milieu de la couche (ordinateur)
  const DESSUS = [-0.03, 0.22, 0.41, 0.595, 0.735]; // juste au-dessus de la couche (téléphone)
  const FERME = 0.7; // à partir d'ici, on referme

  let cur = 0, anim = 0, m = null;
  const borne = (v, a, b) => Math.min(1, Math.max(0, (v - a) / (b - a)));
  const doux = (t) => t * t * (3 - 2 * t);

  function mesurer() {
    const h = burger.offsetHeight, H = stage.clientHeight;
    const k = Math.min(1.06, (H * 0.93) / (h * 1.80));      // le burger ouvert tient toujours dans l'écran
    m = { h, H, k, dy: H / 2 - (burger.offsetTop + h / 2) };  // et se place au milieu
  }

  function dessiner(p) {
    const ferme = p >= FERME;
    const cible = ferme ? 0 : doux(borne(p, 0.04, 0.42));
    cur += (cible - cur) * (ferme ? 0.34 : 0.2);
    if (Math.abs(cible - cur) < 0.002) cur = cible;

    const centre = ferme ? 1 : borne(cur, 0, 0.6);
    const bas = large.matches ? 0.06 : 0.09;
    const dy = m.dy * centre + (ferme ? m.H * bas : 0);
    const k = 1 + (m.k - 1) * cur;
    burger.style.transform = `translateY(${dy}px) scale(${k})`;
    couches.forEach((c, i) => { c.style.transform = `translateY(${ECART[i] * cur * 100}%)`; });
    scene.classList.toggle("is-open", cur > 0.004);

    const milieu = burger.offsetTop + m.h / 2 + dy;
    notes.forEach((n, i) => {
      const y = milieu + ((large.matches ? CENTRE[i] : DESSUS[i]) - 0.5 + ECART[i] * cur) * m.h * k;
      n.style.transform = `translateY(${y}px)`;
      n.style.opacity = ferme ? 0 : borne(p, 0.24 + i * 0.045, 0.3 + i * 0.045);
    });

    const sortie = ferme ? 1 : borne(p, 0.02, 0.26);
    mots.forEach((s, i) => { s.style.transform = `translateX(${(i ? 1 : -1) * doux(sortie) * 110}vw)`; });
    const o = 1 - borne(p, 0.02, 0.1);
    intro.style.opacity = o;
    intro.style.visibility = o ? "" : "hidden";

    const claque = ferme && cur < 0.06;
    if (claque && !scene.classList.contains("smashed")) {
      scene.classList.add("smashed");
      burger.classList.add("smash");
    } else if (!ferme) {
      scene.classList.remove("smashed");
      burger.classList.remove("smash");
    }
    return cur !== cible;
  }

  function boucle() {
    anim = 0;
    const r = scene.getBoundingClientRect();
    const p = borne(-r.top + (parseFloat(getComputedStyle(stage).top) || 0), 0, r.height - stage.clientHeight);
    root.classList.toggle("past-hero", p > 0.12);
    if (dessiner(p)) demander();
  }
  const demander = () => { if (!anim) anim = requestAnimationFrame(boucle); };

  root.classList.add("is-live");
  mesurer();
  demander();
  addEventListener("scroll", demander, { passive: true });
  addEventListener("resize", () => { mesurer(); demander(); });
  addEventListener("load", () => { mesurer(); demander(); });
})();
