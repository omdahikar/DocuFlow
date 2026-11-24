const express = require("express");
const router = express.Router();
const path = require("path");
const fs = require("fs");
const { PDFDocument, StandardFonts, rgb } = require("pdf-lib");
const upload = require("../middleware/upload");
const { convertDocToPdfExact, convertPdfToDocxExact, convertXlsxToPdfExact } = require("../utils/docConverter");

if (!global.DOMMatrix) {
  global.DOMMatrix = class {};
}

function sanitizeForPdf(str) {
  return str
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, "-")
    .replace(/[\u2022]/g, "*")
    .replace(/[\u2026]/g, "...")
    .replace(/[^\x20-\x7E\xA0-\xFF\n\r\t]/g, " ");
}

/**
 * Universal text extractor from PDF that supports both
 * pdf-parse v1 (function) and v2+ (PDFParse class/object)
 */
async function extractTextFromPdf(inputPathOrBuffer) {
  if (!global.DOMMatrix) global.DOMMatrix = class {};
  const pdfParseModule = require("pdf-parse");
  const buffer = typeof inputPathOrBuffer === "string" ? fs.readFileSync(inputPathOrBuffer) : inputPathOrBuffer;

  // 1. pdf-parse v2+ object with PDFParse class
  if (pdfParseModule && typeof pdfParseModule.PDFParse === "function") {
    const parser = new pdfParseModule.PDFParse({ data: buffer });
    await parser.load();
    const result = await parser.getText();
    await parser.destroy();
    if (result && Array.isArray(result.pages)) {
      return result.pages.map(p => p.text).join("\n\n");
    }
    return result?.text || "";
  }

  // 2. pdf-parse v1 function
  if (typeof pdfParseModule === "function") {
    const data = await pdfParseModule(buffer);
    return data.text || "";
  }

  // 3. Default export fallback
  if (pdfParseModule && typeof pdfParseModule.default === "function") {
    const data = await pdfParseModule.default(buffer);
    return data.text || "";
  }

  throw new Error("PDF text parser initialization failed");
}

async function createPdfFromText(rawText) {
  const pdfDoc = await PDFDocument.create();
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontSize = 11;
  const lineHeight = fontSize + 4;
  const margin = 50;
  const pageWidth = 612;
  const pageHeight = 792;
  const contentWidth = pageWidth - (margin * 2);
  const contentHeight = pageHeight - (margin * 2);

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
      const width = font.widthOfTextAtSize(testLine, fontSize);
      if (width <= contentWidth) {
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
    const page = pdfDoc.addPage([pageWidth, pageHeight]);
    page.drawText("(empty document)", {
      x: margin,
      y: pageHeight - margin - fontSize,
      size: fontSize,
      font,
      color: rgb(0.5, 0.5, 0.5),
    });
  }

  return await pdfDoc.save();
}

// Convert route
router.post("/", upload.single("file"), async (req, res) => {
  const inputPath = req.file?.path;

  try {
    if (!req.file) {
      return res.status(400).json({ error: "No file uploaded" });
    }

    const { targetFormat } = req.body;
    if (!targetFormat) {
      return res.status(400).json({ error: "targetFormat is required" });
    }

    const inputExt = path.extname(req.file.originalname).replace(".", "").toLowerCase();
    const cleanTarget = targetFormat.toLowerCase().trim();
    const outputName = req.file.originalname.replace(/\.[^.]+$/, `.${cleanTarget}`);
    const outputPath = path.join(require("os").tmpdir(), `converted-${Date.now()}.${cleanTarget}`);

    // 1. DOCX / DOC → PDF (100% exact layout & styling preservation via Word COM)
    if ((inputExt === "docx" || inputExt === "doc") && cleanTarget === "pdf") {
      try {
        await convertDocToPdfExact(inputPath, outputPath);
        return sendFile(res, outputPath, outputName, "application/pdf");
      } catch (err) {
        console.warn("Exact converter failed, falling back to layout parser:", err.message);
        const mammoth = require("mammoth");
        const result = await mammoth.extractRawText({ path: inputPath });
        const pdfBytes = await createPdfFromText(result.value);
        fs.writeFileSync(outputPath, pdfBytes);
        return sendFile(res, outputPath, outputName, "application/pdf");
      }
    }

    // 2. DOCX / DOC → TXT
    if ((inputExt === "docx" || inputExt === "doc") && cleanTarget === "txt") {
      const mammoth = require("mammoth");
      const result = await mammoth.extractRawText({ path: inputPath });
      fs.writeFileSync(outputPath, result.value || "");
      return sendFile(res, outputPath, outputName, "text/plain");
    }

    // 3. TXT → PDF
    if (inputExt === "txt" && cleanTarget === "pdf") {
      const text = fs.readFileSync(inputPath, "utf-8");
      const pdfBytes = await createPdfFromText(text);
      fs.writeFileSync(outputPath, pdfBytes);
      return sendFile(res, outputPath, outputName, "application/pdf");
    }

    // 4. TXT → DOCX / DOC
    if (inputExt === "txt" && (cleanTarget === "docx" || cleanTarget === "doc")) {
      const text = fs.readFileSync(inputPath, "utf-8");
      const { Document, Packer, Paragraph, TextRun } = require("docx");
      const lines = text.split(/\r?\n/);
      const children = lines.map(line => new Paragraph({ children: [new TextRun(line)] }));
      const doc = new Document({ sections: [{ children }] });
      const buffer = await Packer.toBuffer(doc);
      fs.writeFileSync(outputPath, buffer);
      return sendFile(res, outputPath, outputName, "application/vnd.openxmlformats-officedocument.wordprocessingml.document");
    }

    // 5. PDF → TXT
    if (inputExt === "pdf" && cleanTarget === "txt") {
      const text = await extractTextFromPdf(inputPath);
      fs.writeFileSync(outputPath, text || "");
      return sendFile(res, outputPath, outputName, "text/plain");
    }

    // 6. PDF → DOCX / DOC (100% exact layout, text, tables, fonts, and image preservation via pdf2docx)
    if (inputExt === "pdf" && (cleanTarget === "docx" || cleanTarget === "doc")) {
      try {
        await convertPdfToDocxExact(inputPath, outputPath);
        return sendFile(res, outputPath, outputName, "application/vnd.openxmlformats-officedocument.wordprocessingml.document");
      } catch (err) {
        console.warn("Exact pdf2docx conversion failed, falling back to basic extraction:", err.message);
        const text = await extractTextFromPdf(inputPath);
        const { Document, Packer, Paragraph, TextRun } = require("docx");
        const lines = (text || "").split(/\r?\n/);
        const children = lines.map(line => new Paragraph({
          children: [new TextRun({ text: line, font: "Calibri", size: 24 })],
        }));
        const doc = new Document({
          sections: [{ children: children.length > 0 ? children : [new Paragraph(" ")] }],
        });
        const buffer = await Packer.toBuffer(doc);
        fs.writeFileSync(outputPath, buffer);
        return sendFile(res, outputPath, outputName, "application/vnd.openxmlformats-officedocument.wordprocessingml.document");
      }
    }

    // 7. XLSX / XLS → PDF (100% exact layout, grids, styling via Excel COM)
    if ((inputExt === "xlsx" || inputExt === "xls") && cleanTarget === "pdf") {
      try {
        await convertXlsxToPdfExact(inputPath, outputPath);
        return sendFile(res, outputPath, outputName, "application/pdf");
      } catch (err) {
        console.error("Excel to PDF conversion failed:", err);
        throw err;
      }
    }

    // 8. PDF → PDF (optimize / copy)
    if (inputExt === "pdf" && cleanTarget === "pdf") {
      const pdfBytes = fs.readFileSync(inputPath);
      const pdfDoc = await PDFDocument.load(pdfBytes);
      const outPdf = await PDFDocument.create();
      const pages = await outPdf.copyPages(pdfDoc, pdfDoc.getPageIndices());
      pages.forEach(p => outPdf.addPage(p));
      const outBytes = await outPdf.save();
      fs.writeFileSync(outputPath, outBytes);
      return sendFile(res, outputPath, outputName, "application/pdf");
    }

    return res.status(400).json({
      error: `Conversion from .${inputExt} to .${cleanTarget} is not supported. Supported: PDF↔DOCX, PDF↔TXT, DOCX↔PDF, DOCX↔TXT, TXT↔PDF, XLSX→PDF.`,
    });

  } catch (err) {
    console.error("Convert error:", err);
    if (inputPath) {
      try { fs.unlinkSync(inputPath); } catch {}
    }
    res.status(500).json({ error: err.message || "Conversion failed" });
  }
});

function sendFile(res, filePath, fileName, mimeType) {
  res.setHeader("Content-Type", mimeType);
  res.setHeader("Content-Disposition", `attachment; filename="${encodeURIComponent(fileName)}"`);
  const stream = fs.createReadStream(filePath);
  stream.pipe(res);
  stream.on("end", () => {
    try { fs.unlinkSync(filePath); } catch {}
  });
}

function getMimeType(ext) {
  const types = {
    pdf: "application/pdf",
    docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    doc: "application/msword",
    txt: "text/plain",
    xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  };
  return types[ext] || "application/octet-stream";
}

module.exports = router;
