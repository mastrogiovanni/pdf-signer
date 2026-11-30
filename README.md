# Segno — PDF signer

Un frontend in italiano per sovrapporre firme come immagini a un PDF. Funziona interamente nel browser: i documenti non vengono inviati a un server.

## Avvio

Richiede Node.js 22.13+ (oppure 24+) e npm.

```sh
npm install
npm run dev
```

Apri l'indirizzo mostrato da Vite. Per una build statica:

```sh
npm run build
npm run preview
```

La cartella `dist/` può essere pubblicata su un hosting statico.

## Utilizzo

1. Carica un PDF oppure apri il documento di esempio.
2. Carica una o più immagini di firma in PNG, JPG o WebP. Un PNG trasparente evita lo sfondo bianco.
3. Seleziona la firma nella barra laterale e clicca sulla pagina per inserirla. Ogni clic crea una nuova copia.
4. Trascina la firma per spostarla; usa gli angoli o il campo larghezza per ridimensionarla mantenendo le proporzioni.
5. Sfoglia le pagine con le miniature, le frecce o il numero di pagina. Puoi aggiungere più firme sulla stessa pagina e su pagine diverse.
6. Esporta il PDF. Il documento originale resta invariato; le immagini sono incorporate nel nuovo file.

Sono disponibili annulla/ripristina, duplicazione, eliminazione e zoom. Scorciatoie: `⌘/Ctrl Z`, `⌘/Ctrl Shift Z`, `⌘/Ctrl D`, `Canc/Backspace`, frecce per spostare la firma (Shift per passi maggiori), Escape per deselezionare.

Attiva **Ricorda le firme su questo browser** per salvare le immagini già caricate e quelle aggiunte in seguito. Le firme e la selezione attiva vengono ripristinate alla riapertura sullo stesso browser e indirizzo. L'opzione è disattivata inizialmente; disattivandola si eliminano le copie salvate, lasciando disponibili le firme nella sessione corrente. Il salvataggio usa `localStorage`: se lo spazio è esaurito o il browser ne impedisce l'accesso, viene mostrato un messaggio e puoi continuare a lavorare. I PDF e i posizionamenti non vengono salvati.

## Dettagli

- Vite, JavaScript, PDF.js per anteprime e pdf-lib per l'esportazione.
- Supporta pagine con dimensioni diverse, ruotate e con CropBox.
- PDF fino a 100 MB; immagini fino a 20 MB, normalizzate a PNG e massimo 2400 px per lato.
- PDF cifrati/protetti da password non supportati: usare una copia senza protezione.
- Il documento e i posizionamenti rimangono in memoria: ricaricare o chiudere la pagina perde le modifiche non esportate. Le immagini delle firme persistono solo attivando l'opzione dedicata.
- È una firma grafica: non crea una firma digitale crittografica e non modifica il testo del PDF.
- Le dipendenze e il worker PDF.js sono inclusi nella build. I font provengono da Google Fonts; in assenza di rete si usano i font di sistema. Nessun contenuto dei documenti viene trasmesso.

## Verifica

```sh
npm test
npx playwright install chromium
npm run test:e2e
npm run build
```

I test coprono le coordinate di esportazione, il contenimento delle firme e il flusso browser di caricamento, posizionamento, ridimensionamento, navigazione, annulla/ripristina ed esportazione.
