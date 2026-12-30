# Changelog

## 4.1.1 — 2026-12-30

- Stricter reading of encrypted codes: altered or oversized codes are refused before any work, and the padding is checked.
- A link with a user name inside, the kind used to imitate another site, is shown as text and cannot be opened with a click.
- The length of a password is counted the same way in every Vault Semplice app, also with accented letters.
- A sixth shared sample code, 2000 bytes long, keeps this reader and the other apps in line.

## 4.1.0 — 2026-12-28

- Right-button menus in the board and in the studio: on the sheet, on items and connections, on the sheet names at the
  bottom (rename, duplicate, download, move, empty, delete) and on the bars. Text fields keep the menu of the browser.
- Export up to 16K (16384 pixels) in PNG and JPG. Large PNG files are written in strips, with little memory.
- Move items to another sheet, new board, download of a single code or a single sheet.
- Fixed in the board: long lists could create more sheets than are saved, connections over the limit were lost without
  a warning, Alt + click left a hidden copy, *In a grid* moved locked items, codes made from another sheet landed on the
  first one, two open tabs could create a false copy of a project.
- Fixed in the studio: templates replaced the text of the frame, opening a template from the home page lost the draft,
  foreign numbers kept the national zero, lists broke Wi-Fi lines and links with a semicolon, comma-separated files and
  accents saved by Excel.

## 4.0.0 — 2026-12-28

- Passwords inside the studio: any content can be encrypted while keeping the design. Three security levels
  (3, 6 or 10 passes of Argon2id), generated passwords, content up to 2000 bytes. Every new code is opened again
  before it is handed over. Encryption runs in a worker that is closed afterwards.
- New board (`/board/`): codes, nodes, texts and pictures on sheets of any size, with links, interference waves,
  snapping, alignment, layers, lists of up to 500 codes, several projects saved in the browser and `.qrboard` files.
- Print check for every code of a board.
- Vector PDF up to 2 metres, posters split over A4 sheets, PNG up to 8192 pixels.
- Limits and counters for every field; content that is too long is refused, never cut.
- Sturdier codes: alignment marks stay solid with every style, corner shapes are softer and a logo can no longer hide
  more than the error correction can rebuild. *Improve* now also repairs dense protected codes.
- Guide and privacy pages in English and Italian; strict Content Security Policy.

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
