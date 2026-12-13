// Fenêtres penchées : en descendant, elles pivotent vers l'angle inverse ; en remontant, elles reprennent leur place
{
const els = [['.tilt', -3], ['.win-a', -2], ['.win-c', 2]]
  .map(([s, a]) => [document.querySelector(s), a]).filter(([e]) => e);
if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
  let tick = false;
  const maj = () => {
    tick = false;
    const vh = innerHeight;
    els.forEach(([el, a]) => {
      const r = el.getBoundingClientRect();
      const c = r.top + r.height / 2;
      const centre = c + scrollY;                                   // centre de la fenêtre dans la page
      const bas = document.documentElement.scrollHeight - vh;       // défilement maximum
      const debut = Math.min(vh * 0.9, centre);                     // entre dans l'écran (ou en haut de page)
      const fin = Math.min(debut - 1, Math.max(centre - bas, debut - vh * 0.9)); // atteint au plus tard en bas de page
      const p = Math.min(Math.max((debut - c) / (debut - fin), 0), 1);
      el.style.setProperty('--rot', `${a * (1 - 2 * p)}deg`);
    });
  };
  const demande = () => { if (!tick) { tick = true; requestAnimationFrame(maj); } };
  addEventListener('scroll', demande, { passive: true });
  addEventListener('resize', demande);
  maj();
}
}
