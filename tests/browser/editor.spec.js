import { test, expect } from "@playwright/test";
import { PDFDocument, StandardFonts, degrees, PDFName } from "pdf-lib";

async function signature(page) {
  const png = await page.evaluate(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 180;
    canvas.height = 60;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#d02040";
    ctx.fillRect(0, 0, 180, 60);
    ctx.fillStyle = "#2030b0";
    ctx.fillRect(0, 0, 30, 20);
    return canvas.toDataURL("image/png").split(",")[1];
  });
  await page.locator("#signature-input").setInputFiles({
    name: "firma.png",
    mimeType: "image/png",
    buffer: Buffer.from(png, "base64"),
  });
  await expect(page.locator(".signature-card")).toHaveCount(1);
}
async function waitPage(page) {
  await expect(page.locator("#loading")).toBeHidden();
  await expect
    .poll(() => page.locator("#pdf-canvas").evaluate((c) => c.width))
    .toBeGreaterThan(0);
  // Wait for PDF rendering to finish by checking a placement can be added when needed.
}
async function clickPaper(page, x = 260, y = 280) {
  await expect(page.locator("#page-surface")).toHaveAttribute(
    "data-ready",
    "true",
  );
  await expect(async () => {
    await page.locator("#signature-layer").click({ position: { x, y } });
    await expect(page.locator(".placed-signature").last()).toBeVisible({
      timeout: 500,
    });
  }).toPass();
}

test("complete workflow: multiple pages, drag, resize, history, duplicate, delete and export", async ({
  page,
}) => {
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Il tuo PDF, firmato." }),
  ).toBeVisible();
  await page.screenshot({ path: "/tmp/segno-empty.png", fullPage: true });
  await page.locator("#demo").click();
  await waitPage(page);
  await expect(page.locator(".thumbnail")).toHaveCount(3);
  await signature(page);
  await clickPaper(page);
  const placed = page.locator(".placed-signature");
  const before = await placed.boundingBox();
  await page.mouse.move(
    before.x + before.width / 2,
    before.y + before.height / 2,
  );
  await page.mouse.down();
  await page.mouse.move(
    before.x + before.width / 2 + 70,
    before.y + before.height / 2 + 45,
    { steps: 8 },
  );
  await page.mouse.up();
  const after = await placed.boundingBox();
  expect(after.x - before.x).toBeCloseTo(70, 0);
  expect(after.y - before.y).toBeCloseTo(45, 0);
  const handle = await placed.locator(".se").boundingBox();
  await page.mouse.move(handle.x + 5, handle.y + 5);
  await page.mouse.down();
  await page.mouse.move(handle.x + 65, handle.y + 25, { steps: 8 });
  await page.mouse.up();
  const resized = await placed.boundingBox();
  expect(resized.width).toBeGreaterThan(after.width + 20);
  expect(resized.width / resized.height).toBeCloseTo(3, 1);
  await page.locator("#duplicate").click();
  await expect(placed).toHaveCount(2);
  await page.locator("#delete").click();
  await expect(placed).toHaveCount(1);
  await page.locator("#undo").click();
  await expect(placed).toHaveCount(2);
  await page.locator("#redo").click();
  await expect(placed).toHaveCount(1);
  await page.locator("#undo").click();
  await page.locator("#next").click();
  await expect(page.locator("#page-number")).toHaveValue("2");
  await expect(placed).toHaveCount(0);
  await clickPaper(page, 320, 320);
  await expect(page.locator("#document-status")).toContainText("3 firme");
  await page.locator("#previous").click();
  await expect(placed).toHaveCount(2);
  await page.locator("#zoom-in").click();
  await expect(placed).toHaveCount(2);
  await page.screenshot({ path: "/tmp/segno-editor.png", fullPage: true });
  const downloadEvent = page.waitForEvent("download");
  await page.locator("#export").click();
  const download = await downloadEvent;
  expect(download.suggestedFilename()).toBe("Documento di esempio-firmato.pdf");
  const stream = await download.createReadStream();
  const chunks = [];
  for await (const chunk of stream) chunks.push(chunk);
  const pdf = await PDFDocument.load(Buffer.concat(chunks));
  expect(pdf.getPageCount()).toBe(3);
  const xObjects = pdf
    .getPages()
    .map(
      (p) =>
        p.node.Resources().lookup(PDFName.of("XObject"))?.keys().length || 0,
    );
  expect(xObjects[0]).toBe(2);
  expect(xObjects[1]).toBe(1);
  expect(xObjects[2]).toBe(0);
  expect(errors).toEqual([]);
});

test("export preserves visual placement on cropped pages with every rotation", async ({
  page,
}) => {
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  for (const rotation of [0, 90, 180, 270]) {
    const p = pdf.addPage([600, 800]);
    p.setCropBox(35, 45, 500, 700);
    p.setRotation(degrees(rotation));
    p.drawText(`Rotation ${rotation}`, { x: 70, y: 700, size: 16, font });
  }
  await page.goto("/");
  await page.locator("#pdf-input").setInputFiles({
    name: "rotazioni.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from(await pdf.save()),
  });
  await waitPage(page);
  await signature(page);
  const originalBoxes = [];
  for (let i = 1; i <= 4; i++) {
    if (i > 1) await page.locator("#next").click();
    await clickPaper(page, 210, 240);
    const box = await page.locator(".placed-signature").boundingBox();
    const surface = await page.locator("#page-surface").boundingBox();
    originalBoxes.push({
      x: (box.x - surface.x + box.width / 2) / surface.width,
      y: (box.y - surface.y + box.height / 2) / surface.height,
    });
  }
  const downloadEvent = page.waitForEvent("download");
  await page.locator("#export").click();
  const download = await downloadEvent;
  const stream = await download.createReadStream();
  const chunks = [];
  for await (const chunk of stream) chunks.push(chunk);
  await page.locator("#pdf-input").setInputFiles({
    name: "esportato.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.concat(chunks),
  });
  await page.locator("#confirm-replace").click();
  await waitPage(page);
  for (let i = 1; i <= 4; i++) {
    if (i > 1) await page.locator("#next").click();
    await expect
      .poll(async () =>
        page.locator("#pdf-canvas").evaluate(
          (canvas, center) => {
            const data = canvas
              .getContext("2d")
              .getImageData(
                Math.round(center.x * canvas.width),
                Math.round(center.y * canvas.height),
                1,
                1,
              ).data;
            return Array.from(data).slice(0, 3);
          },
          originalBoxes[i - 1],
        ),
      )
      .toEqual([208, 32, 64]);
  }
});

test("invalid files, replacement cancellation and mobile layout", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth))
    .toBe(390);
  await page.screenshot({ path: "/tmp/segno-mobile.png", fullPage: true });
  await page.locator("#pdf-input").setInputFiles({
    name: "broken.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from("not a PDF"),
  });
  await expect(page.locator("#toast")).toContainText("Non riesco ad aprire");
  await expect(page.locator("#empty-state")).toBeVisible();
  await page.locator("#demo").click();
  await waitPage(page);
  await signature(page);
  await clickPaper(page, 150, 170);
  await page.locator("#pdf-input").setInputFiles({
    name: "new.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from("not a PDF"),
  });
  await expect(page.locator("#replace-dialog")).toBeVisible();
  await page.locator("#cancel-replace").click();
  await expect(page.locator(".placed-signature")).toHaveCount(1);
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth))
    .toBe(390);
});

test("signature persistence is opt-in and remembers existing and future signatures", async ({
  page,
}) => {
  await page.goto("/");
  const remember = page.getByRole("checkbox", {
    name: "Ricorda le firme su questo browser",
  });
  await expect(remember).not.toBeChecked();
  await signature(page);
  await page.reload();
  await expect(page.locator(".signature-card")).toHaveCount(0);
  await signature(page);
  await remember.check();
  const src = await page.locator(".signature-card img").getAttribute("src");
  await page.reload();
  await expect(remember).toBeChecked();
  await expect(page.locator(".signature-card img")).toHaveAttribute("src", src);
  await page
    .locator("#signature-input")
    .setInputFiles({
      name: "seconda.png",
      mimeType: "image/png",
      buffer: Buffer.from(src.split(",")[1], "base64"),
    });
  await expect(page.locator(".signature-card")).toHaveCount(2);
  await page
    .getByRole("button", { name: "Usa firma firma.png", exact: true })
    .click();
  await page.reload();
  await expect(page.locator(".signature-card")).toHaveCount(2);
  await expect(
    page.getByRole("button", { name: "Usa firma firma.png", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await remember.uncheck();
  await expect(page.locator(".signature-card")).toHaveCount(2);
  expect(
    await page.evaluate(() => localStorage.getItem("segno.signatures.v1")),
  ).toBeNull();
  await page.reload();
  await expect(remember).not.toBeChecked();
  await expect(page.locator(".signature-card")).toHaveCount(0);
});

test("remember preference works before uploading and restored signature can be placed", async ({
  page,
}) => {
  await page.goto("/");
  await page.locator("#remember-signatures").check();
  await page.reload();
  await expect(page.locator("#remember-signatures")).toBeChecked();
  await signature(page);
  await page.reload();
  await expect(page.locator(".signature-card")).toHaveCount(1);
  await page.locator("#demo").click();
  await waitPage(page);
  await clickPaper(page);
  await expect(page.locator(".placed-signature")).toHaveCount(1);
});

test("storage failures and malformed saved data do not break the editor", async ({
  page,
}) => {
  await page.goto("/");
  await page.evaluate(() =>
    localStorage.setItem("segno.signatures.v1", "{broken"),
  );
  await page.reload();
  await expect(page.locator("#toast")).toContainText("Non riesco a recuperare");
  await signature(page);
  await page.evaluate(() => {
    Storage.prototype.setItem = () => {
      throw new DOMException("Full", "QuotaExceededError");
    };
  });
  await page.locator("#remember-signatures").click();
  await expect(page.locator("#remember-signatures")).not.toBeChecked();
  await expect(page.locator("#toast")).toContainText("Impossibile salvare");
  await expect(page.locator(".signature-card")).toHaveCount(1);
  await page.locator("#demo").click();
  await waitPage(page);
  await clickPaper(page);
});
