// Encrypts or opens one Vault QR away from the page (see away() in vault-qr.js), then it is closed.
importScripts('/vendor/argon2.umd.min.js?v=7', '/vault-qr.js?v=7');
onmessage = async (e) => {
  try {
    const { op, args } = e.data;
    postMessage({ out: await (op === 'seal' ? VaultQR.seal(...args) : VaultQR.open(...args)) });
  } catch (err) { postMessage({ code: err.code || 'failed' }); }
};
