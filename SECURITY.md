# Security

([Italiano](#italiano))

## How the project works

QR Art Studio is a static site. What you type to create a QR code is processed in the browser. History
and preferences, if used, stay in `localStorage` and boards in IndexedDB, on the device.

Vault QR codes are encrypted in the browser with Argon2id (64 MiB, 3, 6 or 10 passes) and AES-256-GCM; the
password is never stored or sent. The format is described in the
[Vault QR specification](https://github.com/diegobruvhrpiugvjrigjtibjte/vault-semplice/blob/main/docs/VAULT-QR.md).
A Vault QR can be copied by anyone who sees it and attacked offline: its safety depends on the length of
the password.

## Reporting a vulnerability

Do not publish payloads or sensitive data in an issue. Use **Security → Report a vulnerability** in this
GitHub repository, or write to info@vaultsemplice.com.

Include the version, browser, steps to reproduce and expected impact. Reproducible reports are analysed
before any details are made public.

## Italiano

QR Art Studio è un sito statico: i dati dei QR code vengono elaborati nel browser, cronologia e
preferenze restano nel `localStorage` e le tavole in IndexedDB, sul dispositivo. I Vault QR sono cifrati nel browser con Argon2id e
AES-256-GCM; la password non viene mai salvata né inviata, e la sicurezza del codice dipende dalla sua
lunghezza.

Per una vulnerabilità non pubblicare dettagli in una issue: usa **Security → Report a vulnerability** del
repository oppure scrivi a info@vaultsemplice.com, indicando versione, browser, passaggi per riprodurre e
impatto previsto.
