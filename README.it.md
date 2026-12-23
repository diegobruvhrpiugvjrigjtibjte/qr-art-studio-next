# QR Art Studio

[English](README.md) · [Italiano](README.it.md)

Generatore gratuito di QR code personalizzati, con codice sorgente pubblico,, che funziona tutto nel browser. Dalla
versione 2.0 crea anche i **Vault QR**: QR code il cui contenuto si apre solo con la password.

**App:** https://qr-art-studio.vaultsemplice.com/

![QR Art Studio](docs/screenshots/hero.png)

## Download

- [Ultima release](https://github.com/diegobruvhrpiugvjrigjtibjte/qr-art-studio-next/releases/latest): zip del sito pronto da pubblicare, con il suo SHA-256
- [Codice sorgente ZIP](https://github.com/diegobruvhrpiugvjrigjtibjte/qr-art-studio-next/archive/refs/heads/main.zip)

## Funzioni

- Dieci tipi di contenuto: link, Wi-Fi, profilo social, chat WhatsApp, biglietto da visita, file, contenuti multimediali, evento, testo ed email
- Forme dei moduli e degli occhi, colori e sfumature, cornici con scritta, logo e immagine di sfondo
- Esportazione PNG o WebP a 512, 1024, 2048 o 4096 pixel, disegnata a quella risoluzione (non ingrandita)
- Cronologia locale degli ultimi codici, copia del contenuto codificato
- Vault QR: contenuto protetto da password, anche come file `.vaultqr`
- Interfaccia in inglese e italiano, tema chiaro, scuro e automatico
- Nessun account, nessun tracciamento: quello che scrivi non viene mai mandato a un server

![Lo studio](docs/screenshots/studio.png)

## Vault QR

Un Vault QR è un QR code normale, che la fotocamera di qualsiasi telefono legge. Contiene un link del tipo
`https://vaultsemplice.com/qr#VQR1.<dati>`, dove `<dati>` è il contenuto cifrato con la tua password.

1. **Cifra.** Scrivi il contenuto (un link, un testo breve o una rete Wi-Fi), attiva Vault QR e scegli una
   password di almeno 10 caratteri. La cifratura avviene in questa pagina.
2. **Condividi.** Stampa o manda il QR code e comunica la password a parte, per esempio a voce.
3. **Apri.** Su un telefono Android con l'app Vault Semplice la fotocamera apre l'app, che chiede la password.
   Senza l'app, una pagina di Vault Semplice propone il download o decifra il codice nel browser. La parte
   dell'indirizzo dopo `#` non arriva al server. Lo studio ha anche una sua pagina di apertura,
   [`/open/`](https://qr-art-studio.vaultsemplice.com/open/).

![Vault QR nello studio](docs/screenshots/vault-qr.png)

| | |
|---|---|
| Derivazione della chiave | Argon2id, 64 MiB, 3 passaggi, sale casuale di 16 byte |
| Cifratura | AES-256-GCM, nonce casuale di 12 byte; versione, parametri, sale e nonce sono autenticati |
| Contenuto | fino a 500 byte, allungato al multiplo di 16 byte per rivelare meno la lunghezza |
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
npm test        # Vault QR: cifratura, password sbagliata, codici rovinati, codici campione comuni
npm run dev     # anteprima locale con wrangler (scaricato da npx)
```

Va bene anche qualsiasi server statico, per esempio `python -m http.server --directory public`.

## Struttura

```text
public/
  index.html             Pagina e studio
  app.js                 Generatore, editor, esportazione e cronologia
  qr.css                 Stili dello studio
  vs-kit.css, vs-kit.js  Grafica comune dei siti dei progetti Vault Semplice (tema, lingua, piè di pagina)
  vault-qr.js            Cifratura e decifratura Vault QR (VQR1)
  vendor/                Argon2id di hash-wasm (MIT), con la sua licenza
  open/                  Pagina che apre un Vault QR
tests/                   Prove Node e codici campione comuni
scripts/check.mjs        Controlli statici
docs/screenshots/        Immagini della versione pubblicata
wrangler.jsonc           Worker Cloudflare con file statici
```

La pagina carica due librerie da cdnjs: `qrcode-generator` 1.4.4 e le icone Font Awesome 6.4.0.

## Privacy

I QR code vengono creati ed esportati nel browser. Preferenze e cronologia restano solo nel `localStorage`
del dispositivo e si cancellano dall'interfaccia. Per un Vault QR la cronologia conserva solo il codice
cifrato; la password non viene mai salvata.

## Documenti

- [Changelog](CHANGELOG.md)
- [Come contribuire](CONTRIBUTING.md)
- [Sicurezza](SECURITY.md)
- [Licenza](LICENSE), [permessi aggiuntivi](PERMISSIONS.md), [licenza commerciale](COMMERCIAL.md)

## Licenza

Copyright 2026 Diego Lacarbonara. Il codice è pubblico ma non è open source: è distribuito con la [licenza PolyForm Noncommercial 1.0.0](LICENSE), come Vault Semplice, con [permessi aggiuntivi](PERMISSIONS.md). Il sito qr-art-studio.vaultsemplice.com è gratis per tutti, anche per lavoro, e i QR code che crei sono tuoi. Chiunque può leggere e provare il codice. Mettere il codice in un prodotto o servizio che fa guadagnare richiede una [licenza commerciale](COMMERCIAL.md). La versione 2.0.0 e le precedenti sono state rilasciate con la licenza MIT e la mantengono. Le versioni rilasciate con la AGPL o la MIT non hanno assistenza: aiuto, correzioni e aggiornamenti di sicurezza riguardano solo la versione attuale. Prezzi indicativi della licenza commerciale: [vaultsemplice.com/license](https://vaultsemplice.com/license#prices). Inviando un contributo accetti che Diego Lacarbonara possa distribuirlo con la licenza di questo repository e con licenze commerciali.

Fa parte dei [progetti di Vault Semplice](https://vaultsemplice.com/progetti).
