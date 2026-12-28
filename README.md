# QR Art Studio

[English](README.md) · [Italiano](README.it.md)

Free generator of custom QR codes, with public source code, that runs entirely in the browser. Since version 2.0
it also makes **Vault QR** codes: QR codes whose content opens only with a password.

**App:** https://qr-art-studio.vaultsemplice.com/

![QR Art Studio](docs/screenshots/hero.png)

## Download

- [Latest release](https://github.com/diegobruvhrpiugvjrigjtibjte/qr-art-studio-next/releases/latest): a zip of the ready-to-serve site, with its SHA-256
- [Source code ZIP](https://github.com/diegobruvhrpiugvjrigjtibjte/qr-art-studio-next/archive/refs/heads/main.zip)

## Features

- Fifteen kinds of content: link (with optional UTM tags), Wi-Fi, contact card, WhatsApp, social profile, text, event, place, email, call, SMS, Telegram, bank transfer, PayPal and Google review
- 24 templates, 18 module shapes, 10 eye frames and 12 eye centres, colours and gradients, 11 frames with your own text, round or square code
- Logo from a file or from the built-in icons, background image, or a photo inside the code
- **Reading check**: the finished code is really decoded in five conditions (close up, small, out of focus, tilted, poor light). When it reads badly, *Improve* corrects the design
- **Series**: up to 300 codes at a time from a list or from numbers, as a ZIP or as sheets to print
- **Passwords in the studio**: encrypt any content and keep the whole design, with three security levels
- **Board**: arrange codes, nodes, texts and pictures on sheets of any size, join them with arrows, draw interference waves around them, keep many projects with up to 40 sheets each, `.qrboard` files
- **Print check** on the board: finds codes that are too small, covered, off the sheet or hard to read
- PNG and JPG up to 16K (16384 pixels), WebP, SVG and vector PDF up to 2 metres wide, also split over A4 sheets
- Clear limits, with counters: 2953 bytes for a whole code, 2000 bytes for protected content, passwords from 10 to 128 characters
- Undo and redo, saved codes, `.qrart` project files to go on working later
- Vault QR: content protected with a password, also as a `.vaultqr` file
- English and Italian interface, light, dark and automatic theme
- No account, no tracking, no files loaded from other sites: the content you type is never sent to a server

![The studio](docs/screenshots/studio.png)

![The board](docs/screenshots/board.png)

The reading check uses one decoder ([jsQR](https://github.com/cozmo/jsQR)): it says that the code is sound, not that every phone
will read it. Before printing many copies, try the printed code with a few phones.

## Vault QR

A Vault QR is an ordinary QR code that any phone camera can read. What it holds is a link of the form
`https://vaultsemplice.com/qr#VQR1.<data>`, where `<data>` is the content encrypted with your password.

1. **Encrypt.** Write the content (a link, a short text or a Wi-Fi network), in
   the Password section of the studio, on the board or on the page [`/protect/`](https://qr-art-studio.vaultsemplice.com/protect/), and choose a
   password of at least 10 characters. The encryption happens in the browser, and the code is opened again as a check.
2. **Share.** Print or send the QR code, and give the password separately, for example by voice.
3. **Open.** On an Android phone with the Vault Semplice app, the camera opens the app, which asks for the
   password. Without the app, a Vault Semplice page offers the download or decrypts the code in the browser.
   The part of the address after `#` is not sent to the server. The studio also has its own opening page,
   [`/open/`](https://qr-art-studio.vaultsemplice.com/open/).

![Vault QR page](docs/screenshots/vault-qr.png)

| | |
|---|---|
| Key derivation | Argon2id, 64 MiB, 3, 6 or 10 passes, random 16-byte salt |
| Encryption | AES-256-GCM, random 12-byte nonce; version, parameters, salt and nonce are authenticated |
| Content | up to 2000 bytes (over 500 the code is dense and needs a large print), padded to a multiple of 16 bytes so the length leaks less |
| Format | `VQR1`, the same in every Vault Semplice app: [specification](https://github.com/diegobruvhrpiugvjrigjtibjte/vault-semplice/blob/main/docs/VAULT-QR.md) |

The same codes open in the Vault Semplice apps (Windows, macOS, Linux, Android, command line) and on
[vaultsemplice.com/qr](https://vaultsemplice.com/qr). `tests/vectors/vault-qr.json` holds the shared sample
codes that every app must open.

**Limits.** Anyone who sees the QR code can copy it and try passwords on their own computer for as long as
they like. Argon2id makes each attempt slow, but only a long password (a phrase of four or more words) keeps
the content safe. The password decides who can read a link, not whether the site it points to is safe.
A forgotten password cannot be recovered.

![Opening page](docs/screenshots/open.png)

## Run it locally

The site is static: no build step. Requirements: Node.js 20 or later.

```bash
npm run check   # every file the pages load exists, no private data in the site
npm test        # contents, drawing, hostile projects, Vault QR and its shared sample codes
npm run dev     # local preview with wrangler (downloaded by npx)
```

Any static server works too, for example `python -m http.server --directory public`.

## Structure

```text
public/
  index.html             Introduction
  create/                The studio: editor, passwords, reading check, series, saved codes
  board/                 The board: scene.js draws and measures, board.js is the interface
  protect/               Page that makes a Vault QR
  open/                  Page that opens a Vault QR
  guide/, privacy/       Guide and privacy page
  qr-content.js          From the fields to the text inside the code
  qr-engine.js           Drawing of the code (SVG and canvas)
  qr-templates.js        Ready-made designs
  qr-export.js           PNG, JPG, WebP, SVG and ZIP files
  qr-pdf.js              Vector PDF, posters and sheets
  qr-store.js            Boards kept in the browser (IndexedDB)
  vault-qr.js            Vault QR encryption and decryption (VQR1)
  vault-worker.js        The same, in a separate process closed after every use
  icons.js, qr.css       Icons and styles
  vs-kit.css, vs-kit.js  Shared look of the Vault Semplice project sites (theme, language, footer)
  vendor/                Libraries, with their licences
tests/                   Node tests and shared sample codes
scripts/check.mjs        Static checks
docs/screenshots/        Images of the published version
wrangler.jsonc           Cloudflare Worker with static assets
```

Libraries, all served from this site: `qrcode-generator` (MIT), `jsQR` (Apache 2.0), Argon2id from `hash-wasm` (MIT) and icons from
Font Awesome Free (CC BY 4.0).

## Privacy

QR codes are generated and exported in the browser. Preferences and saved codes are kept only in the
`localStorage` of the device, boards in its IndexedDB, and both can be deleted from the interface. For a Vault QR
only the encrypted code is kept; the password is never stored. The site also forbids its own pages from sending data
to other sites (Content Security Policy). Details: [privacy page](https://qr-art-studio.vaultsemplice.com/privacy/).

## Documents

- [Changelog](CHANGELOG.md)
- [Contributing](CONTRIBUTING.md)
- [Security policy](SECURITY.md)
- [License](LICENSE), [additional permissions](PERMISSIONS.md), [commercial license](COMMERCIAL.md)

## License

Copyright 2026 Diego Lacarbonara. The code is public but it is not open source: it is released under the [PolyForm Noncommercial License 1.0.0](LICENSE), like Vault Semplice, with [additional permissions](PERMISSIONS.md). The site qr-art-studio.vaultsemplice.com is free for everyone, also for work, and the QR codes you make are yours. Anyone may read and test the code. Putting the code in a product or service that makes money needs a [commercial license](COMMERCIAL.md). Version 2.0.0 and earlier were released under the MIT License and keep it. The versions released under the AGPL or MIT get no support: help, fixes and security updates cover only the current version. Indicative prices of the commercial license: [vaultsemplice.com/license](https://vaultsemplice.com/license#prices). By sending a contribution you agree that Diego Lacarbonara may distribute it under the license of this repository and under commercial licenses.

Part of the [Vault Semplice](https://vaultsemplice.com/progetti) projects.
