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

- Ten content types: link, Wi-Fi, social profile, WhatsApp chat, contact card, file, media, event, text and email
- Module and eye shapes, colours and gradients, frames with a caption, logo and background image
- PNG or WebP export at 512, 1024, 2048 or 4096 pixels, drawn at that resolution (not upscaled)
- Local history of the last codes, copy of the encoded content
- Vault QR: password-protected content, also as a `.vaultqr` file
- English and Italian interface, light, dark and automatic theme
- No account, no tracking: the content you type is never sent to a server

![The studio](docs/screenshots/studio.png)

## Vault QR

A Vault QR is an ordinary QR code that any phone camera can read. What it holds is a link of the form
`https://vaultsemplice.com/qr#VQR1.<data>`, where `<data>` is the content encrypted with your password.

1. **Encrypt.** Write the content (a link, a short text or a Wi-Fi network), turn on Vault QR and choose a
   password of at least 10 characters. The encryption happens on this page.
2. **Share.** Print or send the QR code, and give the password separately, for example by voice.
3. **Open.** On an Android phone with the Vault Semplice app, the camera opens the app, which asks for the
   password. Without the app, a Vault Semplice page offers the download or decrypts the code in the browser.
   The part of the address after `#` is not sent to the server. The studio also has its own opening page,
   [`/open/`](https://qr-art-studio.vaultsemplice.com/open/).

![Vault QR in the studio](docs/screenshots/vault-qr.png)

| | |
|---|---|
| Key derivation | Argon2id, 64 MiB, 3 passes, random 16-byte salt |
| Encryption | AES-256-GCM, random 12-byte nonce; version, parameters, salt and nonce are authenticated |
| Content | up to 500 bytes, padded to a multiple of 16 bytes so the length leaks less |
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
npm test        # Vault QR: encryption, wrong password, damaged codes, shared sample codes
npm run dev     # local preview with wrangler (downloaded by npx)
```

Any static server works too, for example `python -m http.server --directory public`.

## Structure

```text
public/
  index.html             Page and studio
  app.js                 Generator, editor, export and history
  qr.css                 Studio styles
  vs-kit.css, vs-kit.js  Shared look of the Vault Semplice project sites (theme, language, footer)
  vault-qr.js            Vault QR encryption and decryption (VQR1)
  vendor/                Argon2id from hash-wasm (MIT), with its licence
  open/                  Page that opens a Vault QR
tests/                   Node tests and shared sample codes
scripts/check.mjs        Static checks
docs/screenshots/        Images of the published version
wrangler.jsonc           Cloudflare Worker with static assets
```

The page loads two libraries from cdnjs: `qrcode-generator` 1.4.4 and the Font Awesome 6.4.0 icons.

## Privacy

QR codes are generated and exported in the browser. Preferences and history are kept only in the
`localStorage` of the device and can be deleted from the interface. For a Vault QR the history keeps only
the encrypted code; the password is never stored.

## Documents

- [Changelog](CHANGELOG.md)
- [Contributing](CONTRIBUTING.md)
- [Security policy](SECURITY.md)
- [License](LICENSE), [additional permissions](PERMISSIONS.md), [commercial license](COMMERCIAL.md)

## License

Copyright 2026 Diego Lacarbonara. The code is public but it is not open source: it is released under the [PolyForm Noncommercial License 1.0.0](LICENSE), like Vault Semplice, with [additional permissions](PERMISSIONS.md). The site qr-art-studio.vaultsemplice.com is free for everyone, also for work, and the QR codes you make are yours. Anyone may read and test the code. Putting the code in a product or service that makes money needs a [commercial license](COMMERCIAL.md). Version 2.0.0 and earlier were released under the MIT License and keep it. The versions released under the AGPL or MIT get no support: help, fixes and security updates cover only the current version. Indicative prices of the commercial license: [vaultsemplice.com/license](https://vaultsemplice.com/license#prices). By sending a contribution you agree that Diego Lacarbonara may distribute it under the license of this repository and under commercial licenses.

Part of the [Vault Semplice](https://vaultsemplice.com/progetti) projects.
