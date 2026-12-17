# Contributing

Thank you for your interest in QR Art Studio. ([Italiano](#italiano))

## Local development

1. Install Node.js 20 or later.
2. Run `npm run check` for the static checks and `npm test` for the Vault QR tests.
3. Start the preview with `npm run dev`, or serve `public/` with any static server.

There is no build step: edit the files in `public/` directly.

## Pull requests

- Keep all data processing in the browser.
- Do not add trackers, required accounts or unneeded remote dependencies.
- Changes to Vault QR must keep the `VQR1` format, so codes keep opening in every Vault Semplice app,
  and `npm test` must pass.
- Check the result on desktop and phone, in English and Italian.
- Describe the behaviour, the reason and the tests you ran.

For security bugs follow [SECURITY.md](SECURITY.md) and do not post details in a public issue.

## Italiano

1. Installa Node.js 20 o successivo.
2. `npm run check` per i controlli statici e `npm test` per le prove di Vault QR.
3. `npm run dev` per l'anteprima, oppure servi `public/` con un server statico qualsiasi.

Non c'è niente da compilare: si modificano direttamente i file in `public/`. Le modifiche a Vault QR
devono mantenere il formato `VQR1`, così i codici si aprono ancora in tutte le app Vault Semplice.
