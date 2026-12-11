{
const grid = document.getElementById('grid');
const fl = document.getElementById('filters');
const cats = ["Tous", "Vidéo", "Photo", "Design"];

const carte = p => `
  <a class="card" href="projet.html?p=${p.id}">
    <div class="vis">${visuel(p)}${p.videos.length ? '<i class="play" aria-hidden="true"></i>' : ''}</div>
    <p class="meta"><span>${p.cat}</span><span>${annee(p)}</span></p>
    <h3>${p.titre}</h3>
    <p class="court">${p.court}</p>
    <span class="go">Découvrir <span aria-hidden="true">→</span></span>
  </a>`;

const filtrer = c => {
  grid.innerHTML = PROJETS.filter(p => c === "Tous" || p.cat === c).map(carte).join('');
  fl.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.c === c));
  try { sessionStorage.setItem('filtre', c); } catch {}
};

fl.innerHTML = cats.map(c => {
  const n = c === "Tous" ? PROJETS.length : PROJETS.filter(p => p.cat === c).length;
  return `<button type="button" id="f-${c}" data-c="${c}">${c}<small>${n}</small></button>`;
}).join('');
fl.addEventListener('click', e => { const b = e.target.closest('button'); if (b) filtrer(b.dataset.c); });

let depart = "Tous";
try { depart = sessionStorage.getItem('filtre') || "Tous"; } catch {}
filtrer(cats.includes(depart) ? depart : "Tous");

// Chiffres calculés à partir des projets
const nbVideos = PROJETS.reduce((n, p) => n + p.videos.length, 0);
const debut = PROJETS.map(annee).sort()[0];
document.getElementById('stats').innerHTML = [
  ["Projets", PROJETS.length, "vidéo, photo, design"],
  ["Vidéos", nbVideos, "à regarder en ligne"],
  ["Depuis", debut, "premier projet"]
].map(([l, v, s]) => `<div><span>${l}</span><b>${v}</b><small>${s}</small></div>`).join('');

// Projet à la une
const une = PROJETS.find(p => p.id === "stade-poitevin") || PROJETS[0];
const feat = document.getElementById('feat');
feat.href = `projet.html?p=${une.id}`;
feat.setAttribute('aria-label', `À la une : ${une.titre}`);
feat.innerHTML = `${visuel(une, false)}<i class="play" aria-hidden="true"></i><span class="cap">À la une · ${une.titre}</span>`;

document.getElementById('copy').addEventListener('click', async e => {
  try { await navigator.clipboard.writeText('teoroux86@gmail.com'); e.target.textContent = 'Adresse copiée'; }
  catch { e.target.textContent = 'teoroux86@gmail.com'; }
});
document.querySelectorAll('.y').forEach(s => s.textContent = new Date().getFullYear());
}
