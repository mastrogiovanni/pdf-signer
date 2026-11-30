import "./style.css";
import * as pdfjs from "pdfjs-dist";
import workerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import { PDFDocument, StandardFonts, rgb, degrees } from "pdf-lib";
import {
  createIcons,
  Signature,
  ShieldCheck,
  Download,
  FileUp,
  FileText,
  FolderOpen,
  ImagePlus,
  Info,
  LockKeyhole,
  Undo2,
  Redo2,
  Minus,
  Plus,
  Scan,
  ArrowUpRight,
  Check,
  ChevronLeft,
  ChevronRight,
  Move,
  Copy,
  Trash2,
} from "lucide";
import { clamp, constrainPlacement, imageCoordinates } from "./geometry.js";

pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
const icon = (name, extra = "") => `<i data-lucide="${name}" ${extra}></i>`;
const $ = (selector) => document.querySelector(selector);
$("#app").innerHTML = `
  <header class="header">
    <a class="brand" href="./" aria-label="Segno, pagina iniziale"><span class="brand-mark">${icon("signature")}</span>segno<span class="brand-dot">.</span></a>
    <div class="header-caption">Un piccolo gesto. Un documento pronto.</div>
    <div class="header-actions"><span class="local-badge">${icon("shield-check")} Solo sul tuo dispositivo</span><button id="export" class="button primary" disabled>${icon("download")} Esporta PDF</button></div>
  </header>
  <div class="workspace">
    <aside class="sidebar">
      <div class="sidebar-heading"><span class="eyebrow">IL TUO SPAZIO DI FIRMA</span><h1>Metti il tuo segno.</h1><p>Carica, posiziona, fatto.</p></div>
      <section class="section"><div class="section-title"><span class="step">01</span><h2>Il documento</h2></div>
        <button id="pdf-upload" class="upload-card">${icon("file-up")}<strong>Carica un PDF</strong><span>o trascinalo qui</span><small>PDF · fino a 100 MB</small></button>
        <div id="document-info" hidden><div class="file-card">${icon("file-text")}<div><strong id="filename"></strong><span id="filemeta"></span></div><button id="replace-pdf" class="icon-button" title="Sostituisci documento" aria-label="Sostituisci documento">${icon("folder-open")}</button></div></div>
        <input id="pdf-input" type="file" accept="application/pdf,.pdf" hidden />
      </section>
      <section class="section"><div class="section-title"><span class="step">02</span><h2>La tua firma</h2></div>
        <button id="signature-upload" class="upload-card signature-upload">${icon("image-plus")}<strong>Carica la firma</strong><span>PNG, JPG o WebP · fino a 20 MB</span></button>
        <input id="signature-input" type="file" accept="image/png,image/jpeg,image/webp" hidden />
        <div id="signature-library" class="signature-library"></div>
        <label class="remember-signatures"><input id="remember-signatures" type="checkbox" aria-describedby="remember-help" /><span>Ricorda le firme su questo browser</span></label>
        <p id="remember-help" class="remember-help">Ritrovale alla prossima apertura. Disattiva per cancellare le copie salvate.</p>
        <p class="field-help">${icon("info")} Per un risultato pulito, usa un PNG con sfondo trasparente.</p>
      </section>
      <section class="section pages-section" id="pages-section" hidden><div class="section-title"><span class="step">03</span><h2>Le pagine</h2><span id="page-count" class="count"></span></div><div id="thumbnails" class="thumbnails"></div></section>
      <div class="sidebar-footer">${icon("lock-keyhole")} I file restano tuoi. Sempre.<span>Nessun caricamento su server.</span></div>
    </aside>
    <main class="main">
      <div class="toolbar"><div class="toolbar-group"><span id="document-status" class="status"><span class="status-dot"></span> Pronto per iniziare</span></div>
        <div class="toolbar-group editor-control"><button id="undo" class="icon-button" title="Annulla (⌘/Ctrl Z)" aria-label="Annulla" disabled>${icon("undo-2")}</button><button id="redo" class="icon-button" title="Ripristina (⌘/Ctrl Shift Z)" aria-label="Ripristina" disabled>${icon("redo-2")}</button><span class="divider"></span><button id="zoom-out" class="icon-button" aria-label="Riduci zoom" disabled>${icon("minus")}</button><span id="zoom-label">100%</span><button id="zoom-in" class="icon-button" aria-label="Aumenta zoom" disabled>${icon("plus")}</button><button id="fit" class="icon-button" title="Adatta alla finestra" aria-label="Adatta alla finestra" disabled>${icon("scan")}</button></div>
      </div>
      <div id="empty-state" class="empty-state">
        <div class="empty-illustration" aria-hidden="true"><div class="back-sheet"></div><div class="front-sheet"><span class="paper-corner"></span><div class="paper-mini-title"></div><div class="paper-line long"></div><div class="paper-line"></div><div class="paper-line long"></div><div class="paper-line short"></div><div class="paper-sign">${icon("signature")}</div><div class="paper-sign-line"></div></div><span class="check-stamp">${icon("check")}</span><span class="spark spark-one">+</span><span class="spark spark-two">+</span></div>
        <span class="eyebrow">MENO PASSAGGI, PIÙ SEMPLICITÀ</span><h2>Il tuo PDF, firmato.</h2><p>Niente stampe, niente scansioni.<br>Aggiungi la tua firma e riparti da qui.</p><button id="start" class="button primary">${icon("plus")} Scegli il documento</button><button id="demo" class="text-button">Oppure prova con un documento di esempio ${icon("arrow-up-right")}</button>
        <div class="steps-preview"><span><b>1</b> Carica il PDF</span><span class="step-line"></span><span><b>2</b> Aggiungi la firma</span><span class="step-line"></span><span><b>3</b> Esporta</span></div>
      </div>
      <div id="editor" hidden><div id="page-scroll" class="page-scroll"><div id="page-surface"><canvas id="pdf-canvas"></canvas><div id="signature-layer"></div></div></div><div class="bottom-bar"><span id="editor-hint">Carica una firma per aggiungerla al documento.</span><div class="pagination"><button id="previous" class="icon-button" aria-label="Pagina precedente">${icon("chevron-left")}</button><label>Pagina <input id="page-number" type="number" min="1" value="1" aria-label="Numero di pagina" /> <span id="total-pages"></span></label><button id="next" class="icon-button" aria-label="Pagina successiva">${icon("chevron-right")}</button></div></div></div>
      <div id="selection-bar" class="selection-bar" hidden><span>${icon("move")} Firma selezionata</span><label>Larghezza <input id="signature-width" type="number" min="12" step="1" aria-label="Larghezza firma in punti" /> pt</label><button id="duplicate" class="button subtle">${icon("copy")} Duplica</button><button id="delete" class="icon-button danger" title="Elimina firma" aria-label="Elimina firma">${icon("trash-2")}</button></div>
    </main>
  </div>
  <div id="toast" class="toast" role="status" aria-live="polite" hidden></div>
  <div id="loading" class="loading" hidden><span class="spinner"></span><span id="loading-message">Apertura documento…</span></div>
  <dialog id="replace-dialog"><h2>Sostituire il documento?</h2><p>Le firme posizionate sul PDF attuale saranno rimosse. Esporta prima il documento se vuoi conservarle.</p><div class="dialog-actions"><button id="cancel-replace" class="button subtle">Annulla</button><button id="confirm-replace" class="button primary">Sostituisci PDF</button></div></dialog>
`;
const refreshIcons = () =>
  createIcons({
    icons: {
      Signature,
      ShieldCheck,
      Download,
      FileUp,
      FileText,
      FolderOpen,
      ImagePlus,
      Info,
      LockKeyhole,
      Undo2,
      Redo2,
      Minus,
      Plus,
      Scan,
      ArrowUpRight,
      Check,
      ChevronLeft,
      ChevronRight,
      Move,
      Copy,
      Trash2,
    },
    attrs: { "stroke-width": 1.7 },
  });
refreshIcons();
const state = {
  pdf: null,
  bytes: null,
  name: "",
  page: 1,
  viewport: null,
  scale: 1,
  fit: true,
  signatures: [],
  activeSignature: null,
  rememberSignatures: false,
  placements: [],
  selected: null,
  undo: [],
  redo: [],
  renderId: 0,
  documentId: 0,
  renderTask: null,
  ready: false,
  busy: false,
};
let toastTimer;
let thumbnailObserver;
const SIGNATURE_STORAGE_KEY = "segno.signatures.v1";

function saveSignatures() {
  try {
    localStorage.setItem(
      SIGNATURE_STORAGE_KEY,
      JSON.stringify({
        version: 1,
        signatures: state.signatures,
        activeSignature: state.activeSignature,
      }),
    );
    return true;
  } catch {
    toast(
      "Impossibile salvare le firme: la memoria del browser è piena o non disponibile. Puoi continuare a usarle in questa sessione.",
      true,
    );
    return false;
  }
}

function restoreSignatures() {
  try {
    const stored = localStorage.getItem(SIGNATURE_STORAGE_KEY);
    if (!stored) return;
    const saved = JSON.parse(stored);
    if (
      saved?.version !== 1 ||
      !Array.isArray(saved.signatures) ||
      !saved.signatures.every(
        (s) =>
          s &&
          typeof s.id === "string" &&
          typeof s.name === "string" &&
          typeof s.src === "string" &&
          /^data:image\/png;base64,[A-Za-z0-9+/]+={0,2}$/.test(s.src) &&
          Number.isFinite(s.ratio) &&
          s.ratio > 0,
      ) ||
      new Set(saved.signatures.map((s) => s.id)).size !==
        saved.signatures.length
    ) {
      throw new Error("Invalid saved signatures");
    }
    state.signatures = saved.signatures;
    state.activeSignature = saved.signatures.some(
      (s) => s.id === saved.activeSignature,
    )
      ? saved.activeSignature
      : (saved.signatures[0]?.id ?? null);
    state.rememberSignatures = true;
    $("#remember-signatures").checked = true;
    renderLibrary();
    updateControls();
  } catch {
    toast(
      "Non riesco a recuperare le firme salvate. Puoi caricare nuovamente le immagini e continuare.",
      true,
    );
  }
}

function toggleRememberSignatures() {
  const checkbox = $("#remember-signatures");
  if (checkbox.checked) {
    if (saveSignatures()) {
      state.rememberSignatures = true;
      toast("Le firme saranno ricordate su questo browser.");
    }
  } else {
    try {
      localStorage.removeItem(SIGNATURE_STORAGE_KEY);
      state.rememberSignatures = false;
      toast(
        "Copie salvate eliminate. Le firme restano disponibili in questa sessione.",
      );
    } catch {
      toast(
        "Impossibile cancellare le copie salvate: la memoria del browser non è accessibile. Riprova.",
        true,
      );
    }
  }
  checkbox.checked = state.rememberSignatures;
}

function toast(message, error = false) {
  $("#toast").textContent = message;
  $("#toast").classList.toggle("error", error);
  $("#toast").hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    $("#toast").hidden = true;
  }, 5000);
}
function busy(value, message = "") {
  state.busy = value;
  $("#loading").hidden = !value;
  $("#loading-message").textContent = message;
  updateControls();
}
function snapshot() {
  state.undo.push(structuredClone(state.placements));
  if (state.undo.length > 80) state.undo.shift();
  state.redo = [];
}
function history(direction) {
  const from = state[direction],
    to = state[direction === "undo" ? "redo" : "undo"];
  if (!from.length || state.busy) return;
  to.push(structuredClone(state.placements));
  state.placements = from.pop();
  state.selected = null;
  renderPlacements();
}
function updateControls() {
  $("#export").disabled = !state.pdf || state.busy;
  $("#undo").disabled = !state.undo.length || state.busy;
  $("#redo").disabled = !state.redo.length || state.busy;
  for (const id of ["zoom-in", "zoom-out", "fit"])
    $(`#${id}`).disabled = !state.pdf || state.busy;
  $("#previous").disabled = state.page <= 1;
  $("#next").disabled = !state.pdf || state.page >= state.pdf.numPages;
  $("#page-number").value = state.page;
  const count = state.placements.length;
  $("#document-status").innerHTML =
    `<span class="status-dot"></span>${state.pdf ? `${count} ${count === 1 ? "firma inserita" : "firme inserite"}` : "Pronto per iniziare"}`;
  $("#editor-hint").textContent = state.activeSignature
    ? "Clicca sulla pagina per inserire la firma. Trascinala per spostarla."
    : "Carica una firma per aggiungerla al documento.";
  const selected = state.placements.find((p) => p.id === state.selected);
  $("#selection-bar").hidden = !selected;
  if (selected) $("#signature-width").value = Math.round(selected.width);
  document.querySelectorAll(".thumbnail").forEach((el) => {
    el.classList.toggle("active", Number(el.dataset.page) === state.page);
    const n = state.placements.filter(
      (p) => p.page === Number(el.dataset.page),
    ).length;
    el.querySelector(".thumbnail-count").textContent = n
      ? `${n} ${n === 1 ? "firma" : "firme"}`
      : "";
  });
}
async function loadPdf(file) {
  if (state.busy) return;
  if (!file || (!/\.pdf$/i.test(file.name) && file.type !== "application/pdf"))
    return toast("Scegli un documento in formato PDF.", true);
  if (file.size > 100 * 1024 * 1024)
    return toast("Il PDF supera il limite di 100 MB.", true);
  busy(true, "Apertura documento…");
  let candidate;
  let loadingTask;
  try {
    const bytes = new Uint8Array(await file.arrayBuffer());
    // Validate export support before allowing edits (encrypted PDFs are unsupported).
    await PDFDocument.load(bytes);
    const assets = `${import.meta.env.BASE_URL}pdfjs/`;
    loadingTask = pdfjs.getDocument({
      data: bytes.slice(),
      isEvalSupported: false,
      cMapUrl: `${assets}cmaps/`,
      cMapPacked: true,
      standardFontDataUrl: `${assets}standard_fonts/`,
      wasmUrl: `${assets}wasm/`,
    });
    candidate = await loadingTask.promise;
    await candidate.getPage(1);
    const oldPdf = state.pdf;
    state.renderTask?.cancel();
    state.documentId++;
    Object.assign(state, {
      pdf: candidate,
      bytes,
      name: file.name,
      page: 1,
      placements: [],
      selected: null,
      undo: [],
      redo: [],
      fit: true,
    });
    if (oldPdf) await oldPdf.loadingTask.destroy();
    $("#filename").textContent = file.name;
    $("#filename").title = file.name;
    $("#filemeta").textContent =
      `${candidate.numPages} ${candidate.numPages === 1 ? "pagina" : "pagine"} · ${(file.size / 1024).toFixed(0)} KB`;
    $("#pdf-upload").hidden = true;
    $("#document-info").hidden = false;
    $("#empty-state").hidden = true;
    $("#editor").hidden = false;
    $("#pages-section").hidden = false;
    $("#page-count").textContent = candidate.numPages;
    $("#total-pages").textContent = `di ${candidate.numPages}`;
    $("#page-number").max = candidate.numPages;
    await renderPage();
    buildThumbnails(candidate, state.documentId);
    toast("Documento pronto. Aggiungi la tua firma.");
  } catch (error) {
    console.error(error);
    if (loadingTask && candidate !== state.pdf) await loadingTask.destroy();
    toast(
      /encrypt|password/i.test(`${error.name} ${error.message}`)
        ? "Questo PDF è protetto. Carica una copia senza password."
        : "Non riesco ad aprire questo PDF. Verifica che il file sia valido.",
      true,
    );
  } finally {
    busy(false);
    $("#pdf-input").value = "";
  }
}
async function requestPdf(file) {
  if (!file) return;
  if (state.placements.length) {
    const dialog = $("#replace-dialog");
    dialog.returnValue = "cancel";
    dialog.showModal();
    const confirmed = await new Promise((resolve) => {
      dialog.onclose = () => resolve(dialog.returnValue === "confirm");
      $("#cancel-replace").onclick = () => dialog.close("cancel");
      $("#confirm-replace").onclick = () => dialog.close("confirm");
    });
    if (!confirmed) {
      $("#pdf-input").value = "";
      return;
    }
  }
  await loadPdf(file);
}
async function buildThumbnails(pdf, documentId) {
  thumbnailObserver?.disconnect();
  const container = $("#thumbnails");
  container.replaceChildren();
  for (let i = 1; i <= pdf.numPages; i++) {
    const button = document.createElement("button");
    button.className = "thumbnail";
    button.dataset.page = i;
    button.setAttribute("aria-label", `Vai alla pagina ${i}`);
    button.innerHTML = `<div class="thumbnail-paper"><canvas></canvas></div><span class="thumbnail-label">${i}<small class="thumbnail-count"></small></span>`;
    button.onclick = () => goToPage(i);
    container.append(button);
  }
  updateControls();
  // Render previews only as they become visible, even in long documents.
  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries)
        if (entry.isIntersecting) {
          observer.unobserve(entry.target);
          (async () => {
            if (documentId !== state.documentId) return observer.disconnect();
            const page = await pdf.getPage(Number(entry.target.dataset.page));
            if (documentId !== state.documentId) return;
            const initial = page.getViewport({ scale: 1 });
            const viewport = page.getViewport({ scale: 180 / initial.width });
            const canvas = entry.target.querySelector("canvas");
            canvas.width = viewport.width;
            canvas.height = viewport.height;
            await page.render({
              canvasContext: canvas.getContext("2d"),
              viewport,
            }).promise;
          })().catch(() => {});
        }
    },
    { rootMargin: "200px" },
  );
  thumbnailObserver = observer;
  container
    .querySelectorAll(".thumbnail")
    .forEach((el) => observer.observe(el));
}
async function renderPage() {
  if (!state.pdf) return;
  const id = ++state.renderId;
  state.ready = false;
  $("#page-surface").dataset.ready = "false";
  $("#signature-layer").replaceChildren();
  try {
    if (state.renderTask) {
      state.renderTask.cancel();
      await state.renderTask.promise.catch(() => {});
      if (id !== state.renderId) return;
    }
    const page = await state.pdf.getPage(state.page);
    if (id !== state.renderId) return;
    state.viewport = page.getViewport({ scale: 1 });
    state.fitWidth = $("#page-scroll").clientWidth;
    if (state.fit)
      state.scale = clamp(
        (state.fitWidth - 64) / state.viewport.width,
        0.15,
        1.6,
      );
    const viewport = page.getViewport({ scale: state.scale });
    const canvas = $("#pdf-canvas"),
      dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(viewport.width * dpr);
    canvas.height = Math.floor(viewport.height * dpr);
    $("#page-surface").style.width = `${viewport.width}px`;
    $("#page-surface").style.height = `${viewport.height}px`;
    $("#zoom-label").textContent = `${Math.round(state.scale * 100)}%`;
    state.renderTask = page.render({
      canvasContext: canvas.getContext("2d"),
      viewport,
      transform: [dpr, 0, 0, dpr, 0, 0],
    });
    await state.renderTask.promise;
    if (id !== state.renderId) return;
    state.ready = true;
    state.renderTask = null;
    $("#page-surface").dataset.ready = "true";
    renderPlacements();
  } catch (error) {
    if (error.name !== "RenderingCancelledException") {
      console.error(error);
      toast("Impossibile visualizzare questa pagina.", true);
    }
  }
}
function goToPage(page) {
  if (!state.pdf || state.busy) return;
  state.page = clamp(Math.round(Number(page) || 1), 1, state.pdf.numPages);
  state.selected = null;
  $("#page-scroll").scrollTop = 0;
  updateControls();
  renderPage();
}
async function loadSignature(file) {
  if (!file || state.busy) return;
  if (!["image/png", "image/jpeg", "image/webp"].includes(file.type))
    return toast("Usa un’immagine PNG, JPG o WebP.", true);
  if (file.size > 20 * 1024 * 1024)
    return toast("La firma supera il limite di 20 MB.", true);
  busy(true, "Preparazione firma…");
  let objectUrl;
  try {
    objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.src = objectUrl;
    await img.decode();
    const scale = Math.min(
      1,
      2400 / Math.max(img.naturalWidth, img.naturalHeight),
    );
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
    canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
    const signature = {
      id: crypto.randomUUID(),
      name: file.name,
      src: canvas.toDataURL("image/png"),
      ratio: canvas.width / canvas.height,
    };
    state.signatures.push(signature);
    state.activeSignature = signature.id;
    renderLibrary();
    updateControls();
    toast(
      state.pdf
        ? "Firma caricata. Clicca sul documento per inserirla."
        : "Firma caricata. Ora scegli il tuo PDF.",
    );
    if (state.rememberSignatures) saveSignatures();
  } catch {
    toast("Impossibile leggere l’immagine. Prova un altro file.", true);
  } finally {
    if (objectUrl) URL.revokeObjectURL(objectUrl);
    $("#signature-input").value = "";
    busy(false);
  }
}
function renderLibrary() {
  const library = $("#signature-library");
  library.replaceChildren();
  for (const signature of state.signatures) {
    const button = document.createElement("button");
    button.className = `signature-card ${signature.id === state.activeSignature ? "active" : ""}`;
    button.title = `Usa ${signature.name}`;
    button.setAttribute("aria-label", `Usa firma ${signature.name}`);
    button.setAttribute(
      "aria-pressed",
      String(signature.id === state.activeSignature),
    );
    const img = document.createElement("img");
    img.src = signature.src;
    img.alt = signature.name;
    const caption = document.createElement("span");
    caption.textContent = signature.name;
    button.append(img, caption);
    button.onclick = () => {
      state.activeSignature = signature.id;
      renderLibrary();
      updateControls();
      if (state.rememberSignatures) saveSignatures();
    };
    library.append(button);
  }
  $("#signature-upload").classList.toggle(
    "compact",
    state.signatures.length > 0,
  );
}
function addPlacement(x, y) {
  if (!state.ready || state.busy) return;
  const signature = state.signatures.find(
    (s) => s.id === state.activeSignature,
  );
  if (!signature) return toast("Carica prima l’immagine della tua firma.");
  const width = Math.min(150, state.viewport.width * 0.35);
  const placement = constrainPlacement(
    {
      id: crypto.randomUUID(),
      signatureId: signature.id,
      page: state.page,
      x: x - width / 2,
      y: y - width / signature.ratio / 2,
      width,
      height: width / signature.ratio,
    },
    state.viewport.width,
    state.viewport.height,
  );
  snapshot();
  state.placements.push(placement);
  state.selected = placement.id;
  renderPlacements();
}
function positionElement(element, placement) {
  Object.assign(element.style, {
    left: `${placement.x * state.scale}px`,
    top: `${placement.y * state.scale}px`,
    width: `${placement.width * state.scale}px`,
    height: `${placement.height * state.scale}px`,
  });
}
function renderPlacements() {
  const layer = $("#signature-layer");
  layer.replaceChildren();
  if (state.ready)
    for (const placement of state.placements.filter(
      (p) => p.page === state.page,
    )) {
      const signature = state.signatures.find(
        (s) => s.id === placement.signatureId,
      );
      const element = document.createElement("div");
      element.className = `placed-signature ${placement.id === state.selected ? "selected" : ""}`;
      element.dataset.id = placement.id;
      element.tabIndex = 0;
      element.setAttribute("role", "button");
      element.setAttribute(
        "aria-label",
        `Firma ${signature.name}. Trascina per spostare o usa i tasti freccia.`,
      );
      const img = document.createElement("img");
      img.src = signature.src;
      img.alt = "";
      img.draggable = false;
      element.append(img);
      for (const corner of ["nw", "ne", "sw", "se"]) {
        const handle = document.createElement("span");
        handle.className = `resize-handle ${corner}`;
        handle.dataset.corner = corner;
        element.append(handle);
      }
      positionElement(element, placement);
      element.addEventListener("pointerdown", (event) =>
        startDrag(event, placement, element),
      );
      element.addEventListener("focus", () => {
        if (state.selected !== placement.id) {
          state.selected = placement.id;
          document
            .querySelectorAll(".placed-signature")
            .forEach((el) =>
              el.classList.toggle("selected", el.dataset.id === placement.id),
            );
          updateControls();
        }
      });
      layer.append(element);
    }
  updateControls();
}
function startDrag(event, placement, element) {
  if (event.button !== 0 || state.busy) return;
  event.preventDefault();
  event.stopPropagation();
  state.selected = placement.id;
  document
    .querySelectorAll(".placed-signature")
    .forEach((el) => el.classList.toggle("selected", el === element));
  element.focus({ preventScroll: true });
  updateControls();
  const corner = event.target.dataset.corner;
  const original = { ...placement },
    startX = event.clientX,
    startY = event.clientY;
  let changed = false;
  element.setPointerCapture(event.pointerId);
  const move = (e) => {
    const dx = (e.clientX - startX) / state.scale,
      dy = (e.clientY - startY) / state.scale;
    if (!changed && Math.hypot(dx, dy) < 1) return;
    if (!changed) {
      snapshot();
      changed = true;
    }
    if (corner) {
      const left = corner.includes("w"),
        top = corner.includes("n");
      const ratio = original.width / original.height;
      const anchorX = left ? original.x + original.width : original.x;
      const anchorY = top ? original.y + original.height : original.y;
      const deltaWidth = left ? -dx : dx,
        deltaHeight = top ? -dy : dy;
      const delta =
        (deltaWidth + deltaHeight / ratio) / (1 + 1 / (ratio * ratio));
      const maxWidth = Math.min(
        left ? anchorX : state.viewport.width - anchorX,
        (top ? anchorY : state.viewport.height - anchorY) * ratio,
      );
      placement.width = clamp(
        original.width + delta,
        Math.min(12, maxWidth),
        maxWidth,
      );
      placement.height = placement.width / ratio;
      placement.x = left ? anchorX - placement.width : anchorX;
      placement.y = top ? anchorY - placement.height : anchorY;
    } else {
      placement.x = clamp(
        original.x + dx,
        0,
        state.viewport.width - original.width,
      );
      placement.y = clamp(
        original.y + dy,
        0,
        state.viewport.height - original.height,
      );
    }
    positionElement(element, placement);
    updateControls();
  };
  const end = () => {
    element.removeEventListener("pointermove", move);
    element.removeEventListener("pointerup", end);
    element.removeEventListener("pointercancel", end);
    updateControls();
  };
  element.addEventListener("pointermove", move);
  element.addEventListener("pointerup", end);
  element.addEventListener("pointercancel", end);
}
function deleteSelected() {
  if (!state.selected || state.busy) return;
  snapshot();
  state.placements = state.placements.filter((p) => p.id !== state.selected);
  state.selected = null;
  renderPlacements();
}
function duplicateSelected() {
  const selected = state.placements.find((p) => p.id === state.selected);
  if (!selected || !state.ready || state.busy) return;
  snapshot();
  const copy = constrainPlacement(
    {
      ...selected,
      id: crypto.randomUUID(),
      x: selected.x + 20,
      y: selected.y + 20,
    },
    state.viewport.width,
    state.viewport.height,
  );
  state.placements.push(copy);
  state.selected = copy.id;
  renderPlacements();
}
async function exportPdf() {
  if (!state.pdf || state.busy) return;
  busy(true, "Preparazione del PDF firmato…");
  try {
    const pdf = await PDFDocument.load(state.bytes);
    const images = new Map(),
      viewports = new Map();
    for (const placement of state.placements) {
      if (!images.has(placement.signatureId))
        images.set(
          placement.signatureId,
          await pdf.embedPng(
            state.signatures.find((s) => s.id === placement.signatureId).src,
          ),
        );
      if (!viewports.has(placement.page))
        viewports.set(
          placement.page,
          (await state.pdf.getPage(placement.page)).getViewport({ scale: 1 }),
        );
      const { angle, ...position } = imageCoordinates(
        placement,
        viewports.get(placement.page),
      );
      pdf
        .getPage(placement.page - 1)
        .drawImage(images.get(placement.signatureId), {
          ...position,
          rotate: degrees(angle),
        });
    }
    const bytes = await pdf.save();
    const url = URL.createObjectURL(
      new Blob([bytes], { type: "application/pdf" }),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = `${state.name.replace(/\.pdf$/i, "")}-firmato.pdf`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
    toast("PDF esportato. Il tuo documento è pronto.");
  } catch (error) {
    console.error(error);
    toast(
      "Esportazione non riuscita. Il lavoro è ancora qui: puoi riprovare.",
      true,
    );
  } finally {
    busy(false);
  }
}
async function demo() {
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  for (let i = 1; i <= 3; i++) {
    const page = pdf.addPage([595.28, 841.89]);
    page.drawText("SEGNO / DOCUMENTO DI ESEMPIO", {
      x: 55,
      y: 775,
      size: 10,
      font: bold,
      color: rgb(0.1, 0.36, 0.31),
    });
    page.drawText(
      i === 1
        ? "Ogni accordo inizia"
        : i === 2
          ? "I dettagli fanno"
          : "Pronto per il",
      { x: 55, y: 695, size: 30, font: bold },
    );
    page.drawText(
      i === 1
        ? "con un piccolo segno."
        : i === 2
          ? "la differenza."
          : "prossimo passo.",
      { x: 55, y: 655, size: 30, font: bold },
    );
    const lines = [
      "Questo documento ti aiuta a provare il tuo spazio di firma.",
      "Carica una firma come immagine, poi clicca sulla pagina.",
      "Puoi spostarla, ridimensionarla e inserirla tutte le volte che vuoi.",
      "",
      "Sfoglia le pagine e aggiungi le firme dove servono.",
      "Quando hai finito, esporta il documento in formato PDF.",
      "",
      "Tutte le operazioni avvengono sul tuo dispositivo.",
    ];
    lines.forEach((line, n) =>
      page.drawText(line, {
        x: 55,
        y: 590 - n * 25,
        size: 11,
        font,
        color: rgb(0.35, 0.39, 0.4),
      }),
    );
    page.drawLine({
      start: { x: 55, y: 210 },
      end: { x: 290, y: 210 },
      thickness: 0.7,
      color: rgb(0.7, 0.75, 0.73),
    });
    page.drawText("La tua firma", { x: 55, y: 190, size: 10, font });
    page.drawText(
      `DOCUMENTO DIMOSTRATIVO                                  ${i} / 3`,
      { x: 55, y: 50, size: 9, font, color: rgb(0.5, 0.55, 0.53) },
    );
  }
  await requestPdf(
    new File([await pdf.save()], "Documento di esempio.pdf", {
      type: "application/pdf",
    }),
  );
}
for (const id of ["pdf-upload", "replace-pdf", "start"])
  $(`#${id}`).onclick = () => $("#pdf-input").click();
$("#pdf-input").onchange = (e) => requestPdf(e.target.files[0]);
$("#signature-upload").onclick = () => $("#signature-input").click();
$("#signature-input").onchange = (e) => loadSignature(e.target.files[0]);
$("#remember-signatures").onchange = toggleRememberSignatures;
for (const [id, handler] of [
  ["pdf-upload", requestPdf],
  ["signature-upload", loadSignature],
]) {
  const el = $(`#${id}`);
  el.ondragover = (e) => {
    e.preventDefault();
    el.classList.add("drag-over");
  };
  el.ondragleave = () => el.classList.remove("drag-over");
  el.ondrop = (e) => {
    e.preventDefault();
    el.classList.remove("drag-over");
    handler(e.dataTransfer.files[0]);
  };
}
// Prevent accidental navigation when a file is dropped outside an upload zone.
window.addEventListener("dragover", (e) => e.preventDefault());
window.addEventListener("drop", (e) => e.preventDefault());
$("#demo").onclick = () =>
  demo().catch(() =>
    toast("Impossibile creare il documento di esempio.", true),
  );
$("#export").onclick = exportPdf;
$("#previous").onclick = () => goToPage(state.page - 1);
$("#next").onclick = () => goToPage(state.page + 1);
$("#page-number").onchange = (e) => goToPage(e.target.value);
$("#undo").onclick = () => history("undo");
$("#redo").onclick = () => history("redo");
$("#duplicate").onclick = duplicateSelected;
$("#delete").onclick = deleteSelected;
$("#signature-width").onchange = (e) => {
  const p = state.placements.find((p) => p.id === state.selected);
  if (!p || !state.ready) return;
  const width = Number(e.target.value);
  if (!Number.isFinite(width) || width <= 0) {
    updateControls();
    return;
  }
  snapshot();
  Object.assign(
    p,
    constrainPlacement(
      {
        ...p,
        width: Math.max(12, width),
        height: (Math.max(12, width) * p.height) / p.width,
      },
      state.viewport.width,
      state.viewport.height,
    ),
  );
  renderPlacements();
};
$("#signature-layer").onclick = (e) => {
  if (e.target !== $("#signature-layer")) return;
  const rect = e.currentTarget.getBoundingClientRect();
  addPlacement(
    (e.clientX - rect.left) / state.scale,
    (e.clientY - rect.top) / state.scale,
  );
};
for (const [id, delta] of [
  ["zoom-in", 0.15],
  ["zoom-out", -0.15],
])
  $(`#${id}`).onclick = () => {
    state.fit = false;
    state.scale = clamp(state.scale + delta, 0.25, 2.5);
    renderPage();
  };
$("#fit").onclick = () => {
  state.fit = true;
  renderPage();
};
$("#page-scroll").addEventListener("pointerdown", (e) => {
  if (e.target === e.currentTarget) {
    state.selected = null;
    renderPlacements();
  }
});
window.addEventListener("keydown", (e) => {
  if (e.target.closest("input, textarea, dialog") || state.busy) return;
  const modifier = e.metaKey || e.ctrlKey;
  if (modifier && e.key.toLowerCase() === "z") {
    e.preventDefault();
    history(e.shiftKey ? "redo" : "undo");
  } else if (modifier && e.key.toLowerCase() === "y") {
    e.preventDefault();
    history("redo");
  } else if (modifier && e.key.toLowerCase() === "d" && state.selected) {
    e.preventDefault();
    duplicateSelected();
  } else if ((e.key === "Delete" || e.key === "Backspace") && state.selected) {
    e.preventDefault();
    deleteSelected();
  } else if (e.key === "Escape") {
    state.selected = null;
    renderPlacements();
  } else if (
    ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(e.key) &&
    state.selected &&
    state.ready
  ) {
    e.preventDefault();
    const p = state.placements.find((p) => p.id === state.selected);
    const step = e.shiftKey ? 10 : 1;
    snapshot();
    p.x = clamp(
      p.x + (e.key === "ArrowRight" ? step : e.key === "ArrowLeft" ? -step : 0),
      0,
      state.viewport.width - p.width,
    );
    p.y = clamp(
      p.y + (e.key === "ArrowDown" ? step : e.key === "ArrowUp" ? -step : 0),
      0,
      state.viewport.height - p.height,
    );
    const el = document.querySelector(`[data-id="${p.id}"]`);
    positionElement(el, p);
    updateControls();
  }
});
let resizeTimer;
new ResizeObserver(() => {
  clearTimeout(resizeTimer);
  if (
    state.pdf &&
    state.fit &&
    $("#page-scroll").clientWidth !== state.fitWidth
  ) {
    resizeTimer = setTimeout(() => {
      if (state.fit && $("#page-scroll").clientWidth !== state.fitWidth)
        renderPage();
    }, 150);
  }
}).observe($("#page-scroll"));
window.addEventListener("beforeunload", (e) => {
  if (state.placements.length) {
    e.preventDefault();
    e.returnValue = "";
  }
});
restoreSignatures();
