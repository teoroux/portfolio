{
const id = new URLSearchParams(location.search).get('p');
const i = PROJETS.findIndex(p => p.id === id);
const page = document.getElementById('page');

if (i < 0) {
  page.innerHTML = `<h1 class="ptitle">Projet introuvable</h1><p><a class="pill" href="index.html#projets">Voir les projets</a></p>`;
} else {
  const p = PROJETS[i];
  const prev = PROJETS[(i - 1 + PROJETS.length) % PROJETS.length];
  const next = PROJETS[(i + 1) % PROJETS.length];
  const [a, m] = p.date.split('-');
  document.title = `${p.titre} · Téo Roux`;

  const lecteur = ([vid, t]) => `<div class="yt" data-id="${vid}" data-t="${t}"></div>`;
  const media = p.videos.length
    ? `<div class="vids">${p.videos.map(lecteur).join('')}</div>`
    : (p.images.length || p.pays) ? '' : `<div class="thumb big">${visuel(p, false)}</div>`;
  const galerie = p.images.length
    ? `<div class="gal">${p.images.map(src => `<img src="${src}" alt="${p.titre}" loading="lazy">`).join('')}</div>` : '';

  page.innerHTML = `
    <header class="phead">
      <div class="chips"><span>${p.cat}</span><span>${MOIS[+m - 1]} ${a}</span></div>
      <h1 class="ptitle">${p.titre}</h1>
      <p class="client">${p.client}</p>
    </header>
    ${media}
    <div class="box ptext">${p.texte.map(t => `<p>${t}</p>`).join('')}</div>
    ${galerie}
    ${(p.pays || []).map(pays => `
    <section class="pays">
      <div class="pays-h">
        <h2>${pays.nom} <span>${pays.photos.length} photos</span></h2>
        <div class="fl">
          <button type="button" class="pill" data-d="-1" aria-label="Photos précédentes">←</button>
          <button type="button" class="pill" data-d="1" aria-label="Photos suivantes">→</button>
        </div>
      </div>
      <div class="track" tabindex="0" aria-label="Photos : ${pays.nom}">${pays.photos.map(([src, w, h]) =>
        `<img src="${src}" width="${w}" height="${h}" style="--r:${w}/${h}" alt="${p.titre}, ${pays.nom}" loading="lazy">`).join('')}</div>
    </section>`).join('')}
    <div class="pn">
      <a class="pill" href="projet.html?p=${prev.id}">← ${prev.titre}</a>
      <a class="pill" href="projet.html?p=${next.id}">${next.titre} →</a>
    </div>`;

  // Séries par pays : défilement latéral
  page.querySelectorAll('.pays').forEach(sec => {
    const track = sec.querySelector('.track');
    const go = d => track.scrollBy({ left: d * track.clientWidth * 0.8, behavior: 'smooth' });
    sec.querySelectorAll('[data-d]').forEach(b => b.addEventListener('click', () => go(+b.dataset.d)));
    track.addEventListener('keydown', e => {
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); go(e.key === 'ArrowRight' ? 1 : -1); }
    });
  });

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
