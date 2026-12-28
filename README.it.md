# QR Art Studio

[English](README.md) · [Italiano](README.it.md)

Generatore gratuito di QR code personalizzati, con codice sorgente pubblico, che funziona tutto nel browser. Dalla
versione 2.0 crea anche i **Vault QR**: QR code il cui contenuto si apre solo con la password.

**App:** https://qr-art-studio.vaultsemplice.com/

![QR Art Studio](docs/screenshots/hero.png)

## Download

- [Ultima release](https://github.com/diegobruvhrpiugvjrigjtibjte/qr-art-studio-next/releases/latest): zip del sito pronto da pubblicare, con il suo SHA-256
- [Codice sorgente ZIP](https://github.com/diegobruvhrpiugvjrigjtibjte/qr-art-studio-next/archive/refs/heads/main.zip)

## Funzioni

- Quindici tipi di contenuto: link (con etichette UTM facoltative), Wi-Fi, contatto, WhatsApp, profilo social, testo, evento, luogo, email, chiamata, SMS, Telegram, bonifico, PayPal e recensione Google
- 24 modelli, 18 forme dei moduli, 10 cornici e 12 centri degli occhi, colori e sfumature, 11 cornici con la tua scritta, codice tondo o quadrato
- Logo da un file o dalle icone incluse, immagine di sfondo, oppure una foto dentro il codice
- **Controllo di lettura**: il codice finito viene decodificato davvero in cinque condizioni (da vicino, piccolo, sfocato, inclinato, con poca luce). Se si legge male, *Migliora* corregge il disegno
- **Serie**: fino a 300 codici per volta da un elenco o da numeri, in uno ZIP o in fogli da stampare
- **Password dentro lo studio**: cifri qualsiasi contenuto e tieni tutta la grafica, con tre livelli di sicurezza
- **Tavola**: disponi codici, nodi, testi e immagini su fogli di ogni misura, uniscili con le frecce, disegna onde di interferenza attorno, tieni molti progetti fino a 40 fogli ognuno, file `.qrboard`
- **Controllo di stampa** sulla tavola: trova i codici troppo piccoli, coperti, fuori dal foglio o difficili da leggere
- PNG e JPG fino a 16K (16384 pixel), WebP, SVG e PDF vettoriale largo fino a 2 metri, anche diviso su fogli A4
- Limiti chiari, con i contatori: 2953 byte per un codice intero, 2000 byte per il contenuto protetto, password da 10 a 128 caratteri
- Annulla e ripeti, codici salvati, progetti `.qrart` per riprendere il lavoro
- Vault QR: contenuto protetto da password, anche come file `.vaultqr`
- Interfaccia in inglese e italiano, tema chiaro, scuro e automatico
- Nessun account, nessun tracciamento, nessun file caricato da altri siti: quello che scrivi non viene mai mandato a un server

![Lo studio](docs/screenshots/studio.png)

![La tavola](docs/screenshots/board.png)

Il controllo di lettura usa un solo decodificatore ([jsQR](https://github.com/cozmo/jsQR)): dice che il codice è fatto bene, non che
ogni telefono lo leggerà. Prima di stampare molte copie, prova il codice stampato con qualche telefono.

## Vault QR

Un Vault QR è un QR code normale, che la fotocamera di qualsiasi telefono legge. Contiene un link del tipo
`https://vaultsemplice.com/qr#VQR1.<dati>`, dove `<dati>` è il contenuto cifrato con la tua password.

1. **Cifra.** Scrivi il contenuto (un link, un testo breve o una rete Wi-Fi), nella
   sezione Password dello studio, sulla tavola o nella pagina [`/protect/`](https://qr-art-studio.vaultsemplice.com/protect/), e scegli una
   password di almeno 10 caratteri. La cifratura avviene nel browser e il codice viene riaperto per controllo.
2. **Condividi.** Stampa o manda il QR code e comunica la password a parte, per esempio a voce.
3. **Apri.** Su un telefono Android con l'app Vault Semplice la fotocamera apre l'app, che chiede la password.
   Senza l'app, una pagina di Vault Semplice propone il download o decifra il codice nel browser. La parte
   dell'indirizzo dopo `#` non arriva al server. Lo studio ha anche una sua pagina di apertura,
   [`/open/`](https://qr-art-studio.vaultsemplice.com/open/).

![Pagina Vault QR](docs/screenshots/vault-qr.png)

| | |
|---|---|
| Derivazione della chiave | Argon2id, 64 MiB, 3, 6 o 10 passaggi, sale casuale di 16 byte |
| Cifratura | AES-256-GCM, nonce casuale di 12 byte; versione, parametri, sale e nonce sono autenticati |
| Contenuto | fino a 2000 byte (sopra i 500 il codice è fitto e va stampato grande), allungato al multiplo di 16 byte per rivelare meno la lunghezza |
| Formato | `VQR1`, uguale in tutte le app Vault Semplice: [specifica](https://github.com/diegobruvhrpiugvjrigjtibjte/vault-semplice/blob/main/docs/VAULT-QR.md) |

Gli stessi codici si aprono nelle app Vault Semplice (Windows, macOS, Linux, Android, riga di comando) e su
[vaultsemplice.com/qr](https://vaultsemplice.com/qr). In `tests/vectors/vault-qr.json` ci sono i codici
campione comuni che ogni app deve aprire.

**Limiti.** Chi vede il QR code può copiarlo e provare password sul suo computer per tutto il tempo che vuole.
Argon2id rende lento ogni tentativo, ma solo una password lunga (una frase di quattro o più parole) tiene al
sicuro il contenuto. La password decide chi può leggere un link, non se il sito a cui porta è sicuro.
Una password dimenticata non si recupera.

![Pagina di apertura](docs/screenshots/open.png)

## Avvio in locale

Il sito è statico: non c'è niente da compilare. Serve Node.js 20 o successivo.

```bash
npm run check   # ogni file caricato dalle pagine esiste, nessun dato privato nel sito
npm test        # contenuti, disegno, progetti ostili, Vault QR e i suoi codici campione comuni
npm run dev     # anteprima locale con wrangler (scaricato da npx)
```

Va bene anche qualsiasi server statico, per esempio `python -m http.server --directory public`.

## Struttura

```text
public/
  index.html             Introduzione
  create/                Lo studio: editor, password, controllo di lettura, serie, codici salvati
  board/                 La tavola: scene.js disegna e misura, board.js è l'interfaccia
  protect/               Pagina che crea un Vault QR
  open/                  Pagina che apre un Vault QR
  guide/, privacy/       Guida e pagina della privacy
  qr-content.js          Dai campi al testo dentro il codice
  qr-engine.js           Disegno del codice (SVG e canvas)
  qr-templates.js        Disegni già pronti
  qr-export.js           File PNG, JPG, WebP, SVG e ZIP
  qr-pdf.js              PDF vettoriale, poster e fogli
  qr-store.js            Tavole salvate nel browser (IndexedDB)
  vault-qr.js            Cifratura e decifratura Vault QR (VQR1)
  vault-worker.js        Le stesse, in un processo separato chiuso dopo ogni uso
  icons.js, qr.css       Icone e stili
  vs-kit.css, vs-kit.js  Grafica comune dei siti dei progetti Vault Semplice (tema, lingua, piè di pagina)
  vendor/                Librerie, con le loro licenze
tests/                   Prove Node e codici campione comuni
scripts/check.mjs        Controlli statici
docs/screenshots/        Immagini della versione pubblicata
wrangler.jsonc           Worker Cloudflare con file statici
```

Librerie, tutte servite da questo sito: `qrcode-generator` (MIT), `jsQR` (Apache 2.0), Argon2id di `hash-wasm` (MIT) e icone di
Font Awesome Free (CC BY 4.0).

## Privacy

I QR code vengono creati ed esportati nel browser. Preferenze e codici salvati restano solo nel `localStorage`
del dispositivo, le tavole nel suo IndexedDB, e si cancellano dall'interfaccia. Di un Vault QR resta solo il codice
cifrato; la password non viene mai salvata. Il sito inoltre vieta alle proprie pagine di mandare dati ad altri siti
(Content Security Policy). Dettagli: [pagina della privacy](https://qr-art-studio.vaultsemplice.com/privacy/).

## Documenti

- [Changelog](CHANGELOG.md)
- [Come contribuire](CONTRIBUTING.md)
- [Sicurezza](SECURITY.md)
- [Licenza](LICENSE), [permessi aggiuntivi](PERMISSIONS.md), [licenza commerciale](COMMERCIAL.md)

## Licenza

Copyright 2026 Diego Lacarbonara. Il codice è pubblico ma non è open source: è distribuito con la [licenza PolyForm Noncommercial 1.0.0](LICENSE), come Vault Semplice, con [permessi aggiuntivi](PERMISSIONS.md). Il sito qr-art-studio.vaultsemplice.com è gratis per tutti, anche per lavoro, e i QR code che crei sono tuoi. Chiunque può leggere e provare il codice. Mettere il codice in un prodotto o servizio che fa guadagnare richiede una [licenza commerciale](COMMERCIAL.md). La versione 2.0.0 e le precedenti sono state rilasciate con la licenza MIT e la mantengono. Le versioni rilasciate con la AGPL o la MIT non hanno assistenza: aiuto, correzioni e aggiornamenti di sicurezza riguardano solo la versione attuale. Prezzi indicativi della licenza commerciale: [vaultsemplice.com/license](https://vaultsemplice.com/license#prices). Inviando un contributo accetti che Diego Lacarbonara possa distribuirlo con la licenza di questo repository e con licenze commerciali.

Fa parte dei [progetti di Vault Semplice](https://vaultsemplice.com/progetti).
