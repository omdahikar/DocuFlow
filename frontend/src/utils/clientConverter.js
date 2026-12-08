import * as pdfjsLib from "pdfjs-dist";

// Ensure local same-origin worker
try {
  pdfjsLib.GlobalWorkerOptions.workerSrc = new URL("/pdf.worker.min.mjs", window.location.origin).href;
} catch {
  pdfjsLib.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
}

function sanitizeForPdf(str) {
  return String(str || "")
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, "-")
    .replace(/[\u2022]/g, "*")
    .replace(/[\u2026]/g, "...")
    .replace(/[^\x20-\x7E\xA0-\xFF\n\r\t]/g, " ");
}

/**
 * Generates a multi-page PDF Blob from plain text.
 */
export async function createPdfBlobFromText(rawText) {
  const { PDFDocument, StandardFonts, rgb } = await import("pdf-lib");
  const pdfDoc = await PDFDocument.create();
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontSize = 11;
  const lineHeight = fontSize + 4;
  const margin = 50;
  const pageWidth = 612;
  const pageHeight = 792;
  const contentWidth = pageWidth - margin * 2;
  const contentHeight = pageHeight - margin * 2;

  const cleanText = sanitizeForPdf(rawText || "(empty document)");
  const paragraphs = cleanText.split(/\r?\n/);
  const wrappedLines = [];

  for (const para of paragraphs) {
    if (!para.trim()) {
      wrappedLines.push("");
      continue;
    }
    const words = para.split(/\s+/);
    let currentLine = "";
    for (const word of words) {
      const testLine = currentLine ? `${currentLine} ${word}` : word;
      if (font.widthOfTextAtSize(testLine, fontSize) <= contentWidth) {
        currentLine = testLine;
      } else {
        if (currentLine) wrappedLines.push(currentLine);
        currentLine = word;
      }
    }
    if (currentLine) wrappedLines.push(currentLine);
  }

  const linesPerPage = Math.floor(contentHeight / lineHeight);
  for (let i = 0; i < wrappedLines.length; i += linesPerPage) {
    const page = pdfDoc.addPage([pageWidth, pageHeight]);
    const slice = wrappedLines.slice(i, i + linesPerPage);
    let y = pageHeight - margin - fontSize;

    for (const line of slice) {
      if (line) {
        page.drawText(line, {
          x: margin,
          y,
          size: fontSize,
          font,
          color: rgb(0.1, 0.1, 0.1),
        });
      }
      y -= lineHeight;
    }
  }

  if (pdfDoc.getPageCount() === 0) {
    pdfDoc.addPage([pageWidth, pageHeight]);
  }

  const bytes = await pdfDoc.save();
  return new Blob([bytes], { type: "application/pdf" });
}

/**
 * Generates a real .docx Blob from lines of text (or per-page line arrays).
 */
export async function createDocxBlobFromLines(lines) {
  const { Document, Packer, Paragraph, TextRun } = await import("docx");
  const children = (lines && lines.length > 0 ? lines : [""]).map(
    (line) =>
      new Paragraph({
        children: [new TextRun({ text: String(line || ""), font: "Calibri", size: 22 })],
      })
  );
  const doc = new Document({ sections: [{ children }] });
  return await Packer.toBlob(doc);
}

/**
 * Extracts structured lines per page from a PDF ArrayBuffer using PDF.js.
 */
export async function extractLinesFromPdf(arrayBuffer) {
  const loadingTask = pdfjsLib.getDocument({
    data: new Uint8Array(arrayBuffer),
    cMapUrl: "/cmaps/",
    cMapPacked: true,
    standardFontDataUrl: "/standard_fonts/",
  });
  const pdfDoc = await loadingTask.promise;
  const pagesText = [];

  for (let p = 1; p <= pdfDoc.numPages; p++) {
    const page = await pdfDoc.getPage(p);
    const content = await page.getTextContent();
    // Group items by approximate Y position so lines stay intact
    const linesMap = new Map();
    for (const item of content.items) {
      if (!item.str) continue;
      const y = Math.round((item.transform?.[5] || 0) / 4) * 4;
      if (!linesMap.has(y)) linesMap.set(y, []);
      linesMap.get(y).push({ x: item.transform?.[4] || 0, str: item.str });
    }
    const sortedYs = Array.from(linesMap.keys()).sort((a, b) => b - a);
    const lines = sortedYs.map((y) =>
      linesMap
        .get(y)
        .sort((a, b) => a.x - b.x)
        .map((i) => i.str)
        .join(" ")
        .trim()
    );
    pagesText.push(lines.filter(Boolean));
  }

  return pagesText;
}

/**
 * Client-side fallback converter when the conversion backend is offline or unreachable.
 */
export async function convertDocumentClientSide(file, targetFormat) {
  const cleanName = file.name.replace(/^~\$/, "");
  const inputExt = cleanName.split(".").pop()?.toLowerCase() || "";
  const target = targetFormat.toLowerCase().trim();
  const buffer = await file.arrayBuffer();

  // 1. PDF -> TXT
  if (inputExt === "pdf" && target === "txt") {
    const pages = await extractLinesFromPdf(buffer);
    const fullText = pages.map((lines, idx) => `--- Page ${idx + 1} ---\n${lines.join("\n")}`).join("\n\n");
    return new Blob([fullText], { type: "text/plain;charset=utf-8" });
  }

  // 2. PDF -> DOCX / DOC
  if (inputExt === "pdf" && (target === "docx" || target === "doc")) {
    const pages = await extractLinesFromPdf(buffer);
    const { Document, Packer, Paragraph, TextRun, PageBreak } = await import("docx");
    const children = [];
    pages.forEach((lines, idx) => {
      lines.forEach((line) => {
        children.push(new Paragraph({ children: [new TextRun({ text: line, font: "Calibri", size: 22 })] }));
      });
      if (idx < pages.length - 1) {
        children.push(new Paragraph({ children: [new PageBreak()] }));
      }
    });
    const doc = new Document({
      sections: [{ children: children.length ? children : [new Paragraph(" ")] }],
    });
    return await Packer.toBlob(doc);
  }

  // 3. PDF -> PDF (rebuild / clean)
  if (inputExt === "pdf" && target === "pdf") {
    const { PDFDocument } = await import("pdf-lib");
    const srcPdf = await PDFDocument.load(buffer);
    const outPdf = await PDFDocument.create();
    const pages = await outPdf.copyPages(srcPdf, srcPdf.getPageIndices());
    pages.forEach((p) => outPdf.addPage(p));
    const bytes = await outPdf.save();
    return new Blob([bytes], { type: "application/pdf" });
  }

  // 4. DOCX -> PDF
  if (inputExt === "docx" && target === "pdf") {
    const mammothModule = await import("mammoth/mammoth.browser.js");
    const mammoth = mammothModule.default || mammothModule;
    const result = await mammoth.extractRawText({ arrayBuffer: buffer });
    return await createPdfBlobFromText(result.value || "(empty document)");
  }

  // 5. DOCX -> TXT
  if (inputExt === "docx" && target === "txt") {
    const mammothModule = await import("mammoth/mammoth.browser.js");
    const mammoth = mammothModule.default || mammothModule;
    const result = await mammoth.extractRawText({ arrayBuffer: buffer });
    return new Blob([result.value || ""], { type: "text/plain;charset=utf-8" });
  }

  // 6. TXT -> PDF
  if (inputExt === "txt" && target === "pdf") {
    const text = new TextDecoder("utf-8").decode(buffer);
    return await createPdfBlobFromText(text);
  }

  // 7. TXT -> DOCX / DOC
  if (inputExt === "txt" && (target === "docx" || target === "doc")) {
    const text = new TextDecoder("utf-8").decode(buffer);
    return await createDocxBlobFromLines(text.split(/\r?\n/));
  }

  // 8. XLSX / XLS / CSV -> PDF
  if ((inputExt === "xlsx" || inputExt === "xls" || inputExt === "csv") && target === "pdf") {
    const XLSX = await import("xlsx");
    const wb = XLSX.read(buffer, { type: "array" });
    let sheetText = "";
    wb.SheetNames.forEach((name) => {
      const rows = XLSX.utils.sheet_to_json(wb.Sheets[name], { header: 1, defval: "" });
      sheetText += `=== ${name} ===\n`;
      rows.forEach((row) => {
        sheetText += row.join("  |  ") + "\n";
      });
      sheetText += "\n";
    });
    return await createPdfBlobFromText(sheetText);
  }

  // 9. XLSX / XLS -> CSV
  if ((inputExt === "xlsx" || inputExt === "xls") && target === "csv") {
    const XLSX = await import("xlsx");
    const wb = XLSX.read(buffer, { type: "array" });
    const csv = XLSX.utils.sheet_to_csv(wb.Sheets[wb.SheetNames[0]]);
    return new Blob([csv || ""], { type: "text/csv;charset=utf-8" });
  }

  throw new Error(
    `Offline browser mode cannot convert legacy .${inputExt} to .${target}. Start the DocuFlow backend server for full Office conversion.`
  );
}

/**
 * Merges multiple PDFs directly in the browser using pdf-lib (lossless, zero upload).
 */
export async function mergePdfsClientSide(files) {
  const { PDFDocument } = await import("pdf-lib");
  const mergedPdf = await PDFDocument.create();

  for (const file of files) {
    const bytes = await file.arrayBuffer();
    try {
      const srcPdf = await PDFDocument.load(bytes);
      const copiedPages = await mergedPdf.copyPages(srcPdf, srcPdf.getPageIndices());
      copiedPages.forEach((page) => mergedPdf.addPage(page));
    } catch (err) {
      throw new Error(`Could not process "${file.name}": ${err.message}`);
    }
  }

  if (mergedPdf.getPageCount() === 0) {
    throw new Error("No valid PDF pages found to merge.");
  }

  const outBytes = await mergedPdf.save();
  return {
    blob: new Blob([outBytes], { type: "application/pdf" }),
    totalPages: mergedPdf.getPageCount(),
  };
}

/**
 * Merges multiple DOCX files in the browser using mammoth + docx.
 */
export async function mergeDocxClientSide(files) {
  const mammothModule = await import("mammoth/mammoth.browser.js");
  const mammoth = mammothModule.default || mammothModule;
  const { Document, Packer, Paragraph, TextRun, PageBreak } = await import("docx");
  const sections = [];

  for (let i = 0; i < files.length; i++) {
    const file = files[i];
    const buf = await file.arrayBuffer();
    const result = await mammoth.extractRawText({ arrayBuffer: buf });
    const lines = (result.value || "").split("\n");
    lines.forEach((line) => {
      sections.push(new Paragraph({ children: [new TextRun(line)] }));
    });
    if (i < files.length - 1) {
      sections.push(new Paragraph({ children: [new PageBreak()] }));
    }
  }

  const doc = new Document({
    sections: [{ children: sections.length ? sections : [new Paragraph(" ")] }],
  });
  return await Packer.toBlob(doc);
}
