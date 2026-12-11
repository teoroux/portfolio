{
const id = new URLSearchParams(location.search).get('p');
const i = PROJETS.findIndex(p => p.id === id);
const page = document.getElementById('page');

if (i < 0) {
  page.innerHTML = `<div class="in"><h1 class="ptitle">Projet introuvable</h1><p><a class="btn red" href="index.html#projets">Voir tous les projets</a></p></div>`;
} else {
  const p = PROJETS[i];
  const prev = PROJETS[(i - 1 + PROJETS.length) % PROJETS.length];
  const next = PROJETS[(i + 1) % PROJETS.length];
  const [a, m] = p.date.split('-');
  document.title = `${p.titre} · Téo Roux`;

  const lecteur = ([vid, t]) => `<div class="yt" data-id="${vid}" data-t="${t}"></div>`;
  const media = p.videos.length
    ? `<div class="vids">${p.videos.map(lecteur).join('')}</div>`
    : p.images.length ? '' : `<div class="vis big">${visuel(p, false)}<small>Visuels à venir</small></div>`;
  const galerie = p.images.length
    ? `<div class="gal">${p.images.map(src => `<img src="${src}" alt="${p.titre}" loading="lazy">`).join('')}</div>` : '';

  page.innerHTML = `<div class="in">
    <a class="back" href="index.html#projets">← Tous les projets</a>
    <header class="phead">
      <p class="meta"><span>${p.cat}</span><span>${MOIS[+m - 1]} ${a}</span></p>
      <h1 class="ptitle">${p.titre}</h1>
      <p class="client">${p.client}</p>
    </header>
    ${media}
    <div class="ptext">${p.texte.map(t => `<p>${t}</p>`).join('')}</div>
    ${galerie}
    <div class="pn">
      <a href="projet.html?p=${prev.id}"><span>← Précédent</span>${prev.titre}</a>
      <a href="projet.html?p=${next.id}"><span>Suivant →</span>${next.titre}</a>
    </div>
  </div>`;

  // YouTube : miniature d'abord, lecteur chargé au clic
  page.querySelectorAll('.yt').forEach(el => {
    const { id: vid, t } = el.dataset;
    el.innerHTML = `<button type="button" aria-label="Lire la vidéo : ${t}"><img src="https://i.ytimg.com/vi/${vid}/hqdefault.jpg" alt="" loading="lazy"><span class="t">${t}</span></button>`;
    el.querySelector('button').addEventListener('click', () => {
      el.innerHTML = `<iframe src="https://www.youtube-nocookie.com/embed/${vid}?autoplay=1&rel=0" title="${t}" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe>`;
    });
  });
}
document.querySelectorAll('.y').forEach(s => s.textContent = new Date().getFullYear());
}
