/* Vault Semplice project kit: theme + language selectors, mobile menu, shared footer columns.
   Master copy: secure-vault-web/sites/_kit (deploy.mjs copies it into every site).
   Content is bilingual with <span class="en">/<span class="it">; attributes use data-en-<attr> / data-it-<attr>.
   Page scripts can listen to the "vs:lang" event (detail = "en" | "it"). */
(() => {
  'use strict';
  const KEY = 'vs-site-prefs';
  const root = document.documentElement;
  const VS = 'https://vaultsemplice.com';

  const PROJECTS = [
    { id: 'vault', name: { en: 'Simple Vault', it: 'Vault Semplice' }, url: VS + '/' },
    { id: 'notch', name: 'NotchIsland', url: 'https://notch-island.vaultsemplice.com/' },
    { id: 'safe', name: 'Vault Safe', url: 'https://safe.vaultsemplice.com/' },
    { id: 'qr', name: 'QR Art Studio', url: 'https://qr-art-studio.vaultsemplice.com/' },
    { id: 'music', name: 'Vault Music Studio', url: 'https://music.vaultsemplice.com/' },
    { id: 'creative', name: 'Vault Creative Studio', url: 'https://studio.vaultsemplice.com/' },
    { id: 'pdf', name: 'Vault PDF Studio', url: 'https://pdf-studio.vaultsemplice.com/' },
    { id: 'lab', name: 'Vault File Lab', url: 'https://file-lab.vaultsemplice.com/' },
    { id: 'repair', name: 'Vault Repair Lab', url: 'https://repair-lab.vaultsemplice.com/' },
    { id: 'drop', name: 'Vault Drop', url: 'https://drop.vaultsemplice.com/' },
    { id: 'airbridge', name: 'Vault AirBridge', url: 'https://airbridge.vaultsemplice.com/' },
    { id: 'trailsense', name: 'TrailSense', url: 'https://trailsense.vaultsemplice.com/' },
    { id: 'ir', name: 'IR Remote TV', url: 'https://ir-remote-tv.vaultsemplice.com/' },
    { id: 'repoboss', name: 'RepoBoss', url: 'https://repoboss.vaultsemplice.com/' },
  ];

  const T = {
    en: {
      theme: 'Theme', light: 'Light', dark: 'Dark', auto: 'Automatic', language: 'Language', menu: 'Menu',
      projects: 'Projects', allProjects: 'All projects', vault: 'Simple Vault', home: 'Home page', download: 'Download',
      docs: 'Documentation', privacy: 'Privacy', contact: 'Contact',
      part: 'One of the projects of', vaultName: 'Simple Vault',
    },
    it: {
      theme: 'Aspetto', light: 'Chiaro', dark: 'Scuro', auto: 'Automatico', language: 'Lingua', menu: 'Menu',
      projects: 'Progetti', allProjects: 'Tutti i progetti', vault: 'Vault Semplice', home: 'Home page', download: 'Download',
      docs: 'Documentazione', privacy: 'Privacy', contact: 'Contatti',
      part: 'Uno dei progetti di', vaultName: 'Vault Semplice',
    },
  };

  const read = () => { try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (_e) { return {}; } };
  const save = (patch) => { try { localStorage.setItem(KEY, JSON.stringify(Object.assign(read(), patch))); } catch (_e) { /* storage blocked */ } };
  const lang = () => (root.dataset.lang === 'it' ? 'it' : 'en');
  const t = (k) => T[lang()][k];
  const mq = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;

  function applyTheme(pref) {
    const resolved = pref === 'auto' ? (mq && mq.matches ? 'dark' : 'light') : (pref === 'dark' ? 'dark' : 'light');
    root.dataset.theme = resolved;
    root.dataset.themePref = pref;
  }

  // ---- footer: shared "Projects" and "Simple Vault" columns + rights line ----
  const foot = document.querySelector('.vs-foot');
  const current = foot ? foot.getAttribute('data-vs-current') : '';
  if (foot) {
    const inner = foot.querySelector('.vs-foot__in');
    const projCol = document.createElement('nav');
    projCol.className = 'vs-foot__col';
    projCol.innerHTML = '<h2 data-vs-t="projects"></h2>' + PROJECTS.filter((p) => p.id !== current && p.id !== 'vault')
      .map((p) => `<a href="${p.url}">${p.name}</a>`).join('') + `<a href="${VS}/progetti" data-vs-t="allProjects"></a>`;
    const vsCol = document.createElement('nav');
    vsCol.className = 'vs-foot__col';
    vsCol.innerHTML = `<h2 data-vs-t="vault"></h2><a href="${VS}/" data-vs-t="home"></a><a href="${VS}/download" data-vs-t="download"></a>`
      + `<a href="https://documentation.vaultsemplice.com/" data-vs-t="docs"></a><a href="https://privacy.vaultsemplice.com/" data-vs-t="privacy"></a>`
      + '<a href="mailto:info@vaultsemplice.com" data-vs-t="contact"></a>';
    inner.appendChild(projCol);
    inner.appendChild(vsCol);
    const rights = foot.querySelector('.vs-foot__rights p');
    if (rights && !rights.childNodes.length) {
      const name = foot.getAttribute('data-vs-name') || '';
      const lic = foot.getAttribute('data-vs-license');
      rights.innerHTML = `© ${new Date().getFullYear()} ${name}${lic ? ' · ' + lic : ''} · <span data-vs-t="part"></span> <a href="${VS}/progetti" data-vs-t="vaultName"></a>`;
    }
  }

  // ---- header controls ----
  const themeSel = document.querySelector('[data-vs-theme]');
  const langSel = document.querySelector('[data-vs-lang]');
  if (themeSel) {
    themeSel.innerHTML = '<option value="light"></option><option value="dark"></option><option value="auto"></option>';
    const pref = read().theme;
    themeSel.value = ['light', 'dark', 'auto'].includes(pref) ? pref : 'light';
    applyTheme(themeSel.value);
    themeSel.addEventListener('change', () => { applyTheme(themeSel.value); save({ theme: themeSel.value }); });
    if (mq && mq.addEventListener) mq.addEventListener('change', () => { if (themeSel.value === 'auto') applyTheme('auto'); });
  }
  if (langSel) {
    langSel.value = lang();
    langSel.addEventListener('change', () => { save({ lang: langSel.value }); setLang(langSel.value); });
  }
  const top = document.querySelector('.vs-top');
  const menuBtn = document.querySelector('.vs-menu-btn');
  // on phones the theme/language selectors move into the menu (the header bar is too narrow for them)
  const nav = document.querySelector('.vs-top .vs-nav');
  const actions = document.querySelector('.vs-top__actions');
  const prefs = actions ? Array.from(actions.querySelectorAll('.vs-pref')) : [];
  if (nav && actions && prefs.length && window.matchMedia) {
    const box = document.createElement('div');
    box.className = 'vs-nav__prefs';
    nav.appendChild(box);
    const narrow = window.matchMedia('(max-width: 560px)');
    const place = () => {
      if (narrow.matches) prefs.forEach((p) => box.appendChild(p));
      else { const anchor = actions.querySelector('.vs-top__cta, .vs-menu-btn'); prefs.forEach((p) => actions.insertBefore(p, anchor)); }
    };
    place();
    if (narrow.addEventListener) narrow.addEventListener('change', place);
  }
  if (top && menuBtn) {
    menuBtn.addEventListener('click', () => {
      const open = !top.classList.contains('is-open');
      top.classList.toggle('is-open', open);
      menuBtn.setAttribute('aria-expanded', String(open));
    });
    top.querySelectorAll('.vs-nav a').forEach((a) => a.addEventListener('click', () => {
      top.classList.remove('is-open');
      menuBtn.setAttribute('aria-expanded', 'false');
    }));
  }

  function paint() {
    const l = lang();
    document.querySelectorAll('[data-vs-t]').forEach((el) => { el.textContent = t(el.getAttribute('data-vs-t')); });
    if (themeSel) {
      themeSel.options[0].textContent = t('light'); themeSel.options[1].textContent = t('dark'); themeSel.options[2].textContent = t('auto');
      themeSel.setAttribute('aria-label', t('theme'));
    }
    if (langSel) { langSel.value = l; langSel.setAttribute('aria-label', t('language')); }
    if (menuBtn) menuBtn.setAttribute('aria-label', t('menu'));
    // data-en-<attr> / data-it-<attr> -> <attr>
    document.querySelectorAll('*').forEach((el) => {
      for (const a of Array.from(el.attributes)) {
        if (!a.name.startsWith('data-' + l + '-')) continue;
        const target = a.name.slice(l.length + 6);
        if (target === 'text') el.textContent = a.value; else el.setAttribute(target, a.value);
      }
    });
    const title = root.getAttribute('data-' + l + '-doctitle');
    if (title) document.title = title;
  }

  function setLang(l) {
    root.dataset.lang = l === 'it' ? 'it' : 'en';
    root.lang = root.dataset.lang;
    paint();
    document.dispatchEvent(new CustomEvent('vs:lang', { detail: root.dataset.lang }));
  }

  setLang(lang());
})();
