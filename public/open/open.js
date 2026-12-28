// Opens a Vault QR (see /vault-qr.js). The code comes from the address after "#",
// which the browser never sends to the server, or is pasted / loaded from a .vaultqr file.
(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const lang = () => (document.documentElement.dataset.lang === 'it' ? 'it' : 'en');
  const MSG = {
    en: {
      noCode: 'Paste the link or the code of the Vault QR.', noPass: 'Enter the password.',
      working: 'Decrypting on this device…', opened: 'Opened.',
      not_vault_qr: 'This is not a Vault QR code.', damaged: 'The code is damaged or incomplete: scan it again or ask for a new one.',
      unsupported: 'This code was made with a newer version. Reload the page and try again.',
      wrong_password: 'Wrong password, or the code was changed.', no_argon2: 'The page did not load completely. Reload it.',
      failed: 'Could not open the code. Reload the page and try again.',
      copied: 'Copied.', noCopy: 'The browser does not allow copying: select the text by hand.', none: '(none)',
    },
    it: {
      noCode: 'Incolla il link o il codice del Vault QR.', noPass: 'Inserisci la password.',
      working: 'Decifratura in corso su questo dispositivo…', opened: 'Aperto.',
      not_vault_qr: 'Questo non è un codice Vault QR.', damaged: 'Il codice è danneggiato o incompleto: inquadralo di nuovo o chiedine uno nuovo.',
      unsupported: 'Questo codice è stato creato con una versione più recente. Ricarica la pagina e riprova.',
      wrong_password: 'Password sbagliata, oppure il codice è stato modificato.', no_argon2: 'La pagina non si è caricata del tutto. Ricaricala.',
      failed: 'Impossibile aprire il codice. Ricarica la pagina e riprova.',
      copied: 'Copiato.', noCopy: 'Il browser non consente la copia: seleziona il testo a mano.', none: '(nessuna)',
    },
  };
  const m = (k) => MSG[lang()][k] || MSG[lang()].failed;

  let codeFromLink = '';
  let current = null;

  function status(el, text, isError) {
    el.textContent = text;
    el.classList.toggle('err', Boolean(isError));
    el.classList.toggle('ok', !isError && Boolean(text));
  }

  function readHash() {
    let hash = location.hash.slice(1);
    try { hash = decodeURIComponent(hash); } catch (e) { /* keep it as it is */ }
    codeFromLink = hash.includes(VaultQR.PREFIX) ? hash : '';
    $('code-group').classList.toggle('hidden', Boolean(codeFromLink));
    $('code-found').classList.toggle('hidden', !codeFromLink);
    hideResult();
  }

  function hideResult() {
    current = null;
    $('result').classList.add('hidden');
    ['result-link', 'result-wifi', 'result-text'].forEach((id) => $(id).classList.add('hidden'));
  }

  function show(content) {
    hideResult();
    current = VaultQR.classify(content);
    if (current.kind === 'link') {
      $('link-host').textContent = current.host;
      $('link-url').textContent = current.url;
      $('link-http').classList.toggle('hidden', current.secure);
      $('link-open').href = current.url;
      $('link-check').href = 'https://vaultsemplice.com/tools/web-security?host=' + encodeURIComponent(current.host);
      $('result-link').classList.remove('hidden');
    } else if (current.kind === 'wifi') {
      $('wifi-ssid').textContent = current.ssid;
      $('wifi-pass').textContent = current.password || m('none');
      $('wifi-sec').textContent = current.security || m('none');
      $('result-wifi').classList.remove('hidden');
    } else {
      $('text-out').textContent = current.text;
      $('result-text').classList.remove('hidden');
    }
    status($('copy-status'), '');
    $('result').classList.remove('hidden');
    $('result').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  async function onSubmit(event) {
    event.preventDefault();
    const code = codeFromLink || $('code-input').value.trim();
    const pass = $('pass-input').value;
    const st = $('open-status');
    if (!code) return status(st, m('noCode'), true);
    if (!pass) return status(st, m('noPass'), true);
    try { VaultQR.parse(code); } catch (e) { return status(st, m(e.code), true); }
    $('open-btn').disabled = true;
    status(st, m('working'));
    try {
      const content = await VaultQR.openAway(code, pass);
      status(st, m('opened'));
      show(content);
    } catch (e) {
      hideResult();
      status(st, m(e && e.code), true);
      $('pass-input').select();
    } finally {
      $('open-btn').disabled = false;
    }
  }

  async function copy(what) {
    if (!current) return;
    const value = { url: current.url, ssid: current.ssid, wifipass: current.password, text: current.text }[what] || '';
    try { await navigator.clipboard.writeText(value); status($('copy-status'), m('copied')); }
    catch (e) { status($('copy-status'), m('noCopy'), true); }
  }

  document.addEventListener('DOMContentLoaded', () => {
    readHash();
    window.addEventListener('hashchange', readHash);
    $('open-form').addEventListener('submit', onSubmit);
    $('code-file').addEventListener('change', async (e) => {
      const file = e.target.files[0];
      if (!file) return;
      $('code-input').value = (await file.slice(0, 8192).text()).trim();
      $('pass-input').focus();
    });
    document.querySelectorAll('[data-copy]').forEach((b) => b.addEventListener('click', () => copy(b.dataset.copy)));
    if (codeFromLink) $('pass-input').focus();
  });
}());
