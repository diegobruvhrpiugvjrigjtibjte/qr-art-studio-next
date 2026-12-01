# QR Art Studio

Generatore open source di QR code personalizzabili, eseguito interamente nel browser.

**Applicazione:** https://qr-art-studio.vaultsemplice.com/

![Anteprima di QR Art Studio](docs/screenshots/hero.png)

## Download

- [Scarica l'ultima release](https://github.com/diegobruvhrpiugvjrigjtibjte/qr-art-studio-next/releases/latest)
- [Codice sorgente ZIP](https://github.com/diegobruvhrpiugvjrigjtibjte/qr-art-studio-next/archive/refs/heads/main.zip)
- [Codice sorgente TAR.GZ](https://github.com/diegobruvhrpiugvjrigjtibjte/qr-art-studio-next/archive/refs/heads/main.tar.gz)

L'archivio della release contiene una versione pronta da aprire o pubblicare, senza `node_modules` e senza file di sviluppo temporanei.

## Funzioni

- URL, Wi-Fi, social, WhatsApp, vCard, file, media, eventi, testo ed email
- Moduli, occhi, colori, gradienti, cornici, logo e immagine di sfondo
- Esportazione PNG o WebP a 512, 1024, 2048 e 4096 pixel
- Cronologia locale degli ultimi QR creati
- Copia rapida del contenuto codificato
- Palette dell'interfaccia personalizzabile
- Interfaccia responsive in italiano e inglese
- Nessun account e nessun invio del contenuto a un server applicativo

![Editor e opzioni di esportazione](docs/screenshots/studio.png)

## Avvio locale

Requisiti: Node.js 20 o successivo.

```bash
npm install
npm run build
npm run check
npm run dev
```

## Struttura

```text
public/
  index.html       Interfaccia e contenuti
  app.js           Generatore, editor, export e cronologia
  styles.css       CSS compilato pronto per la produzione
src/
  input.css        Sorgente Tailwind e componenti personalizzati
scripts/
  check.mjs        Controlli statici del progetto
docs/screenshots/  Immagini della versione pubblicata
wrangler.jsonc     Configurazione Cloudflare Pages
```

## Comandi

| Comando | Descrizione |
| --- | --- |
| `npm run build` | Compila e minimizza il CSS |
| `npm run check` | Controlla struttura e riferimenti sensibili |
| `npm run dev` | Avvia l'anteprima locale |
| `npm run deploy` | Pubblica su Cloudflare Pages |

## Privacy

La generazione e l'esportazione avvengono nel browser. Le preferenze grafiche e la cronologia sono salvate soltanto nel `localStorage` del dispositivo. È possibile cancellare la cronologia direttamente dall'interfaccia.

## Documentazione

- [Changelog](CHANGELOG.md)
- [Guida ai contributi](CONTRIBUTING.md)
- [Policy di sicurezza](SECURITY.md)
- [Licenza MIT](LICENSE)
