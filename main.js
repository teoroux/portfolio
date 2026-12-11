{
const list = document.getElementById('list');
const fl = document.getElementById('filters');
const cats = ["Tous", ...CATEGORIES];

const ligne = p => `
  <a class="row" href="projet.html?p=${p.id}">
    <div class="thumb">${visuel(p)}${p.videos.length ? '<i class="play" aria-hidden="true"></i>' : ''}</div>
    <div class="info">
      <h3>${p.titre} <span>${p.client}</span></h3>
      <p>${p.court}</p>
      <div class="chips"><span>${p.cat}</span><span>${annee(p)}</span></div>
    </div>
  </a>`;

const filtrer = c => {
  list.innerHTML = PROJETS.filter(p => c === "Tous" || p.cat === c).map(ligne).join('');
  fl.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.c === c));
  try { sessionStorage.setItem('filtre', c); } catch {}
};

fl.innerHTML = cats.map(c => {
  const n = c === "Tous" ? PROJETS.length : PROJETS.filter(p => p.cat === c).length;
  return `<button type="button" class="pill" id="f-${c}" data-c="${c}">${c} <small>${n}</small></button>`;
}).join('');
fl.addEventListener('click', e => { const b = e.target.closest('button'); if (b) filtrer(b.dataset.c); });

let depart = "Tous";
try { depart = sessionStorage.getItem('filtre') || "Tous"; } catch {}
filtrer(cats.includes(depart) ? depart : "Tous");

document.getElementById('copy').addEventListener('click', async e => {
  try { await navigator.clipboard.writeText('teoroux86@gmail.com'); e.target.textContent = 'E-mail copié'; }
  catch { e.target.textContent = 'teoroux86@gmail.com'; }
});
document.querySelectorAll('.y').forEach(s => s.textContent = new Date().getFullYear());
}
