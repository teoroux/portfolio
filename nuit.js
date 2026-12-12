// Bouton mode nuit : inverse les couleurs et mémorise le choix
{
const root = document.documentElement;
const btn = document.querySelector('.nuitbtn');
const maj = () => {
  const on = root.classList.contains('nuit');
  btn.setAttribute('aria-pressed', on);
  btn.setAttribute('aria-label', on ? 'Mode jour' : 'Mode nuit');
};
btn.addEventListener('click', () => {
  root.classList.toggle('nuit');
  try { localStorage.setItem('nuit', root.classList.contains('nuit') ? '1' : '0'); } catch (e) {}
  maj();
});
maj();
}
