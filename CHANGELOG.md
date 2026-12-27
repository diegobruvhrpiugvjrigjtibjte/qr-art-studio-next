# Changelog

## 3.0.0 — 2026-12-28

- Separate pages: introduction (`/`), studio (`/create/`), password-protected codes (`/protect/`), opening
  page (`/open/`). Old links still work.
- New studio: 15 kinds of content, 24 templates, 18 module shapes, 11 frames, photo inside the code, logo from
  the built-in icons, undo and redo, `.qrart` project files.
- Reading check in five conditions, with a button that corrects a design that reads badly.
- Series of up to 300 codes from a list or from numbers, as a ZIP or as sheets to print.
- SVG, PDF and JPG besides PNG and WebP.
- The File and Media kinds of content became Link: they only held an address.
- No more files loaded from cdnjs: every library is served from the site.

- License: from the MIT License to the PolyForm Noncommercial License 1.0.0 with additional permissions
  (PERMISSIONS.md) and a commercial license (COMMERCIAL.md). The site stays free for everyone, also for work.
  Version 2.0.0 and earlier keep the MIT License.

## 2.0.0 — 2026-12-17

- Vault QR: QR codes whose content (link, text, Wi-Fi network) opens only with a password.
  Argon2id 64 MiB and AES-256-GCM in the browser, format `VQR1` shared with every Vault Semplice app;
  `.vaultqr` file download and an opening page at `/open/`.
- New look, shared with the Vault Semplice project sites: light, dark and automatic theme, English and
  Italian, menu on phones.
- The site moved to https://qr-art-studio.vaultsemplice.com/ and is served as a Cloudflare Worker with
  static assets.
- Export is drawn at the chosen resolution instead of being upscaled.
- Tailwind and the build step removed: the files in `public/` are the site as published.
- Tests for Vault QR (`npm test`), including the shared sample codes; static checks updated.
- English README with an Italian translation; new screenshots.

## 1.1.0 — 2026-11-14

- Interfaccia più essenziale e credibile.
- Rimossi badge e dati promozionali non verificabili.
- Esportazione PNG e WebP a 512, 1024, 2048 e 4096 pixel.
- Cronologia locale con caricamento e rimozione degli elementi.
- Copia del contenuto QR e messaggi di stato accessibili.
- Reset rapido dell'editor.
- Documentazione, licenza, policy di sicurezza e screenshot.

## 1.0.0 — 2026-11-14

- Prima pubblicazione del generatore QR personalizzabile.
