/* La table se dresse : l'assiette-soleil se lève, le pagne monte, puis chaque plat se pose.
   Sans ce fichier, l'accueil et la table déjà mise s'affichent l'un sous l'autre. */
(() => {
  const scene = document.querySelector("#scene");
  if (!scene || matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  const stage = scene.querySelector(".stage");
  const accueil = scene.querySelector(".accueil");
  const pagne = scene.querySelector(".pagne");
  const rayons = scene.querySelector(".rayons");
  const plats = [...scene.querySelectorAll(".plat")];
  // D'où arrive chaque plat (en largeurs et hauteurs de scène), et sa rotation de départ
  const DEPART = [null, [0.7, -0.5, 60], [-0.7, -0.4, -60], [-0.6, 0.6, -90], [0.6, 0.6, 90]];

  let L, H, soleil, attente = 0;
  const borne = (v, a, b) => Math.min(1, Math.max(0, (v - a) / (b - a)));
  const doux = (t) => t * t * (3 - 2 * t);
  const rebond = (t) => 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2; // dépasse un peu, puis se pose

  function mesurer() {
    L = stage.clientWidth;
    H = stage.clientHeight;
    const p = plats[0], d = p.offsetWidth;
    const haut = accueil.offsetHeight - 14;                       // le soleil commence sous le texte
    const D = Math.min(L * 1.12, H * 0.98, (H - haut) * 1.75);    // son diamètre
    soleil = { x: L / 2 - (p.offsetLeft + d / 2), y: haut + D / 2 - (p.offsetTop + d / 2), k: D / d };
  }

  function dessiner() {
    attente = 0;
    const r = scene.getBoundingClientRect();
    const p = borne(parseFloat(getComputedStyle(stage).top) - r.top, 0, r.height - H);
    const a = doux(borne(p, 0.02, 0.3));
    accueil.style.transform = `translateY(${-a * H * 0.9}px)`;
    accueil.style.visibility = a > 0.98 ? "hidden" : "";
    pagne.style.transform = `translateY(${(1 - doux(borne(p, 0.06, 0.3))) * 101}%)`;
    rayons.style.transform = `rotate(${p * 60}deg)`;

    const m = 1 - a;
    plats[0].style.transform = `translate(${soleil.x * m}px, ${soleil.y * m}px) rotate(${-24 * m}deg) scale(${1 + (soleil.k - 1) * m})`;
    plats[0].classList.toggle("pose", p > 0.3);
    for (let i = 1; i < plats.length; i++) {
      const t = borne(p, 0.24 + i * 0.1, 0.38 + i * 0.1), e = 1 - rebond(t), [x, y, rot] = DEPART[i];
      plats[i].style.visibility = t ? "" : "hidden";
      plats[i].style.transform = `translate(${x * L * e}px, ${y * H * e}px) rotate(${rot * e}deg) scale(${1 + 0.35 * e})`;
      plats[i].classList.toggle("pose", t > 0.85);
    }
  }
  const demander = () => { if (!attente) attente = requestAnimationFrame(dessiner); };
  const refaire = () => { mesurer(); demander(); };

  document.documentElement.classList.add("vivant");
  refaire();
  addEventListener("scroll", demander, { passive: true });
  addEventListener("resize", refaire);
  addEventListener("load", refaire);
  document.fonts?.ready.then(refaire);
})();
