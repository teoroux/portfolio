{
const grid = document.getElementById('grid');
const fl = document.getElementById('filters');
const cats = ["Tous", "Vidéo", "Photo", "Design"];

const carte = p => `
  <a class="card" href="projet.html?p=${p.id}">
    <div class="vis">${visuel(p)}${p.videos.length ? '<i class="play" aria-hidden="true"></i>' : ''}</div>
    <div class="body">
      <p class="meta"><span>${p.cat}</span><span>${annee(p)}</span></p>
      <h3>${p.titre}</h3>
      <p>${p.court}</p>
    </div>
  </a>`;

const filtrer = c => {
  grid.innerHTML = PROJETS.filter(p => c === "Tous" || p.cat === c).map(carte).join('');
  fl.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.c === c));
  try { sessionStorage.setItem('filtre', c); } catch {}
};

fl.innerHTML = cats.map(c => {
  const n = c === "Tous" ? PROJETS.length : PROJETS.filter(p => p.cat === c).length;
  return `<button type="button" id="f-${c}" data-c="${c}">${c} <small>${n}</small></button>`;
}).join('');
fl.addEventListener('click', e => { const b = e.target.closest('button'); if (b) filtrer(b.dataset.c); });

let depart = "Tous";
try { depart = sessionStorage.getItem('filtre') || "Tous"; } catch {}
filtrer(cats.includes(depart) ? depart : "Tous");

// Projet à la une
const une = PROJETS.find(p => p.id === "stade-poitevin") || PROJETS[0];
const feat = document.getElementById('feat');
feat.href = `projet.html?p=${une.id}`;
feat.innerHTML = `<div class="vis">${visuel(une, false)}<i class="play" aria-hidden="true"></i></div>
  <span class="cap">À la une · <b>${une.titre}</b> · ${une.court}</span>`;

document.getElementById('copy').addEventListener('click', async e => {
  try { await navigator.clipboard.writeText('teoroux86@gmail.com'); e.target.textContent = 'Adresse copiée'; }
  catch { e.target.textContent = 'teoroux86@gmail.com'; }
});
document.querySelectorAll('.y').forEach(s => s.textContent = new Date().getFullYear());
}
