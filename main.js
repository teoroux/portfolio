{
// ---- Contenu du site : modifiez ces listes pour ajouter des projets ----

const VIDEOS = [
  {
    t: "Reportage sur le Stade Poitevin",
    m: "Documentaire · Stade Poitevin FC",
    d: [
      "« Ambitions d'un club centenaire » retrace l'histoire du Stade Poitevin des années 90 à aujourd'hui, avec son parcours en Coupe de France et la victoire face à l'AS Monaco de Lilian Thuram et Didier Deschamps.",
      "Plus de vingt ans d'évolution du club : sa formation, sa direction et ses ambitions. Trois teasers ont accompagné la sortie, relayés par une campagne d'affichage dans tout Poitiers."
    ],
    v: [["1-j3IhDQ3hI", "Ambitions d'un club centenaire"]]
  },
  {
    t: "Vidéo de promotion pour un salon de tatouage",
    m: "Clip · Joseph Bottreau, tatoueur",
    d: [
      "Une vidéo de rentrée réalisée en totale liberté créative : un univers où le salon de tatouage s'installe au cœur de la nature, avec des plans en slow motion, de l'intelligence artificielle et des textes d'Albert Camus.",
      "La seconde vidéo est notre toute première collaboration, quelques années plus tôt : le témoin de mon évolution."
    ],
    v: [["yF5LWyvgkcM", "Le Créateur"], ["AdnnCGa-SJM", "Première vidéo tatouage"]]
  },
  {
    t: "Vidéos pour le domaine Ampelidæ",
    m: "Domaine viticole · Haut-Poitou",
    d: [
      "Présentations de l'entreprise, reels Instagram et interviews de l'équipe : une série de vidéos pour raconter les métiers, les vendanges et le château du domaine."
    ],
    v: [["tBHkcnOSIU8", "Métier Ampelidæ"], ["xQliIbBVLmg", "Vendanges manuelles"], ["wU11AMwSSfs", "Vendange"], ["Ege4_cYBYqk", "Chaîne de production"], ["_RQZ6-Ux4lg", "Château"]]
  }
];

// img : liste de fichiers dans le dossier images/ (ex. "images/vendanges-1.jpg")
const PHOTOS = [
  { t: "Gymnastique rythmique à l'Arena Futuroscope", k: "GR", c: "#3b2a6b", d: ["Shooting d'une compétition de gymnastique rythmique à l'Arena du Futuroscope."], img: [] },
  { t: "Reportage des vendanges 2023", k: "Vendanges", c: "#6b1f2a", d: ["Reportage sur les vendanges d'août à octobre au domaine Ampelidæ.", "Plus de 500 photos finalisées pour les réseaux sociaux, la presse et les sites internet."], img: [] },
  { t: "Football, saison 2022/2023", k: "USJM", c: "#1f4a3a", d: ["Photos officielles de l'US Jaunay-Clan avant la trêve hivernale, pour les réseaux sociaux et les sponsors du club.", "Un match sous haute tension, conclu par une victoire arrachée."], img: [] }
];

const DESIGN = [
  { t: "Charte graphique d'Ampelidæ", k: "Ampelidæ", c: "#1d3557", d: [
      "Affiches pour les portes ouvertes du domaine (2 à 3 par an) : panneaux publicitaires, posters pour les cavistes et déclinaisons pour les réseaux sociaux.",
      "Étiquette de la gamme « Monsieur Pépin » : un dessin en une ligne du chien de la direction, et un nœud papillon de couleur par cépage (rouge pinot noir, jaune sauvignon du Val de Loire, vert sauvignon de France).",
      "Dépliant triptyque pour le lancement des visites guidées du domaine."
    ], img: [] },
  { t: "Marque de vêtements FC Nevada", k: "Nevada", c: "#8a3b12", d: [
      "Le FC Nevada, club de futsal fondé entre amis et inspiré de la mythique Renault Nevada, joue au Game Parc de Migné-Auxances.",
      "La collection de sweats « Nevada Park » s'est vendue à près de 50 exemplaires et a financé un des 20 matchs de la saison. Un compte Instagram au ton décalé fait vivre la communauté."
    ], img: [] },
  { t: "Logo du club de Coussay-en-Mirebeau", k: "Coussay", c: "#a3161a", d: [
      "Refonte du logo de 1993 pour les survêtements de la saison 2020/2021 : la tour du château de Coussay dans un blason circulaire minimaliste, avec le nom de la ville et la date de fondation.",
      "Deux versions, rouge et blanche, aux couleurs historiques du club. Le logo figure aujourd'hui sur les sweats, les maillots d'entraînement et le maillot de match."
    ], img: [] }
];

// ---- Rendu ----

const yt = (id, t) => `<div class="yt" data-id="${id}" data-t="${t}"></div>`;
const paras = a => a.map(x => `<p>${x}</p>`).join('');

document.getElementById('v').innerHTML = VIDEOS.map(p => `
  <article class="proj">
    <div><h3>${p.t}</h3><p class="meta">${p.m}</p>${paras(p.d)}</div>
    <div class="vids">${p.v.map(([id, t]) => yt(id, t)).join('')}</div>
  </article>`).join('');

const card = p => `
  <article class="card">
    <div class="vis" style="background:${p.c}">
      ${p.img.length ? `<img src="${p.img[0]}" alt="${p.t}" loading="lazy">` : `<b>${p.k}</b><small>Visuels à venir</small>`}
    </div>
    <div><h3>${p.t}</h3><p>${p.d[0]}</p>
      ${p.d.length > 1 ? `<details><summary>Lire la suite</summary>${paras(p.d.slice(1))}</details>` : ''}
    </div>
  </article>`;
document.getElementById('p').innerHTML = PHOTOS.map(card).join('');
document.getElementById('d').innerHTML = DESIGN.map(card).join('');

// Vidéos YouTube : la miniature s'affiche, le lecteur ne se charge qu'au clic (site plus rapide)
document.querySelectorAll('.yt').forEach(el => {
  const { id, t } = el.dataset;
  el.innerHTML = `<button type="button" aria-label="Lire la vidéo : ${t}"><img src="https://i.ytimg.com/vi/${id}/hqdefault.jpg" alt="" loading="lazy"><span class="t">${t}</span></button>`;
  el.querySelector('button').addEventListener('click', () => {
    el.innerHTML = `<iframe src="https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0" title="${t}" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe>`;
  });
});

document.getElementById('copy').addEventListener('click', async e => {
  try { await navigator.clipboard.writeText('teoroux86@gmail.com'); e.target.textContent = 'Adresse copiée'; }
  catch { e.target.textContent = 'teoroux86@gmail.com'; }
});
document.getElementById('y').textContent = new Date().getFullYear();
}
