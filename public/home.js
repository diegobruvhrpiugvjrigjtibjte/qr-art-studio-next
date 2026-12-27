// QR Art Studio: home page. The codes on this page are drawn live and can really be scanned.
(() => {
  'use strict';
  const lang = () => (document.documentElement.dataset.lang === 'it' ? 'it' : 'en');
  const HOME = 'https://qr-art-studio.vaultsemplice.com/', still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const get = (id) => QRTemplates.list.find((t) => t.id === id);
  const svg = (t) => QRArt.toSVG(QRArt.build(HOME, QRTemplates.design(t, lang())));
  const show = document.getElementById('show'), gallery = document.getElementById('gallery');
  const HERO = ['wifi', 'cafe', 'terracotta', 'menu', 'garden', 'focus', 'whatsapp', 'ocean', 'ticket'];
  let upNext = 0, timer = 0;
  function hero() { show.innerHTML = [0, 1, 2].map((i) => `<div class="show__c show__c--${i}">${svg(get(HERO[i]))}</div>`).join(''); upNext = 3; }
  function next() { // one card at a time changes
    if (document.hidden) return;
    const n = upNext % HERO.length, c = show.children[n % 3]; upNext += 1; c.classList.add('is-out');
    setTimeout(() => { c.innerHTML = svg(get(HERO[n])); c.classList.remove('is-out'); }, 280);
  }
  function paint() {
    hero();
    gallery.innerHTML = ['studio', 'menu', 'confetti', 'cafe', 'terracotta', 'wedding', 'whatsapp', 'night', 'botanic', 'app', 'instagram', 'ticket'].map((id) => { const t = get(id); return `<a href="/create/?t=${id}"><span>${svg(t)}</span><b><span class="en">${t.name.en}</span><span class="it">${t.name.it}</span></b></a>`; }).join('');
  }
  paint();
  document.addEventListener('vs:lang', paint);
  if (!still) timer = setInterval(next, 2600);
  show.addEventListener('mouseenter', () => clearInterval(timer));
  show.addEventListener('mouseleave', () => { clearInterval(timer); if (!still) timer = setInterval(next, 2600); });
})();
