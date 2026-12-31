const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
/* ---------- navbar ad banner: drops in, then the right-hand chain snaps ---------- */
const banner = document.getElementById('banner');
banner.querySelectorAll('.chain').forEach(c => {
  const n = +c.dataset.n, broken = c.dataset.broken;
  for (let i = 0; i < n; i++) {
    const l = document.createElement('i'); l.className = 'lk';
    if (broken && i === n - 1) l.classList.add('open');            // the last link is snapped open
    c.appendChild(l);
  }
});
const startBanner = (delay) => setTimeout(() => {
  banner.classList.add('in');
  setTimeout(() => banner.classList.add('broken'), reduce ? 0 : 1700);   // CRACK
}, delay);
startBanner(location.search.includes('nopre') ? 300 : 3600);
