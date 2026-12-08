const express = require("express");
const router = express.Router();
const path = require("path");
const fs = require("fs");
const os = require("os");
const { PDFDocument, StandardFonts, rgb } = require("pdf-lib");
const upload = require("../middleware/upload");
const { convertDocToPdfExact, convertPdfToDocxExact, convertXlsxToPdfExact } = require("../utils/docConverter");

if (!global.DOMMatrix) {
  global.DOMMatrix = class {};
}

function safeUnlink(filePath) {
  if (!filePath) return;
  try {
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
  } catch {}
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
 * Universal text extractor from PDF that supports both
 * pdf-parse v1 (function) and v2+ (PDFParse class/object)
 */
async function extractTextFromPdf(inputPathOrBuffer) {
  if (!global.DOMMatrix) global.DOMMatrix = class {};
  const pdfParseModule = require("pdf-parse");
  const buffer = typeof inputPathOrBuffer === "string" ? fs.readFileSync(inputPathOrBuffer) : inputPathOrBuffer;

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

  if (typeof pdfParseModule === "function") {
    const data = await pdfParseModule(buffer);
    return data.text || "";
  }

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

function sendFile(res, outputPath, inputPath, fileName, mimeType) {
  res.setHeader("Content-Type", mimeType);
  res.setHeader("Content-Disposition", `attachment; filename="${encodeURIComponent(fileName)}"`);
  const stream = fs.createReadStream(outputPath);
  const cleanup = () => {
    safeUnlink(outputPath);
    safeUnlink(inputPath);
  };
  stream.on("end", cleanup);
  stream.on("error", cleanup);
  res.on("close", cleanup);
  stream.pipe(res);
}

// Convert route
router.post("/", upload.single("file"), async (req, res) => {
  const inputPath = req.file?.path;
  let outputPath = null;

  try {
    if (!req.file) {
      return res.status(400).json({ error: "No file uploaded" });
    }

    const { targetFormat } = req.body;
    if (!targetFormat) {
      safeUnlink(inputPath);
      return res.status(400).json({ error: "targetFormat is required" });
    }

    const cleanOriginalName = req.file.originalname.replace(/^~\$/, "");
    const inputExt = path.extname(cleanOriginalName).replace(".", "").toLowerCase();
    const cleanTarget = targetFormat.toLowerCase().trim();
    const outputName = cleanOriginalName.replace(/\.[^.]+$/, `.${cleanTarget}`);
    const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    outputPath = path.join(os.tmpdir(), `converted-${uniqueSuffix}.${cleanTarget}`);

    // 1. DOCX / DOC -> PDF (100% exact layout & styling via Word COM / LibreOffice, with fallback)
    if ((inputExt === "docx" || inputExt === "doc") && cleanTarget === "pdf") {
      try {
        await convertDocToPdfExact(inputPath, outputPath);
        return sendFile(res, outputPath, inputPath, outputName, "application/pdf");
      } catch (err) {
        console.warn("Exact Word->PDF failed, using fallback:", err.message);
        const mammoth = require("mammoth");
        const result = await mammoth.extractRawText({ path: inputPath });
        const pdfBytes = await createPdfFromText(result.value);
        fs.writeFileSync(outputPath, pdfBytes);
        return sendFile(res, outputPath, inputPath, outputName, "application/pdf");
      }
    }

    // 2. DOCX / DOC -> TXT
    if ((inputExt === "docx" || inputExt === "doc") && cleanTarget === "txt") {
      const mammoth = require("mammoth");
      const result = await mammoth.extractRawText({ path: inputPath });
      fs.writeFileSync(outputPath, result.value || "");
      return sendFile(res, outputPath, inputPath, outputName, "text/plain; charset=utf-8");
    }

    // 3. TXT -> PDF
    if (inputExt === "txt" && cleanTarget === "pdf") {
      const text = fs.readFileSync(inputPath, "utf-8");
      const pdfBytes = await createPdfFromText(text);
      fs.writeFileSync(outputPath, pdfBytes);
      return sendFile(res, outputPath, inputPath, outputName, "application/pdf");
    }

    // 4. TXT -> DOCX / DOC
    if (inputExt === "txt" && (cleanTarget === "docx" || cleanTarget === "doc")) {
      const text = fs.readFileSync(inputPath, "utf-8");
      const { Document, Packer, Paragraph, TextRun } = require("docx");
      const lines = text.split(/\r?\n/);
      const children = lines.map(line => new Paragraph({ children: [new TextRun(line)] }));
      const doc = new Document({ sections: [{ children: children.length ? children : [new Paragraph(" ")] }] });
      const buffer = await Packer.toBuffer(doc);
      fs.writeFileSync(outputPath, buffer);
      return sendFile(
        res,
        outputPath,
        inputPath,
        outputName,
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
      );
    }

    // 5. PDF -> TXT
    if (inputExt === "pdf" && cleanTarget === "txt") {
      const text = await extractTextFromPdf(inputPath);
      fs.writeFileSync(outputPath, text || "");
      return sendFile(res, outputPath, inputPath, outputName, "text/plain; charset=utf-8");
    }

    // 6. PDF -> DOCX / DOC (100% exact layout, text, tables, fonts, and images via pdf2docx)
    if (inputExt === "pdf" && (cleanTarget === "docx" || cleanTarget === "doc")) {
      // Always generate .docx container so pdf2docx succeeds even when outputName ends in .doc
      const docxTempPath = path.join(os.tmpdir(), `converted-${uniqueSuffix}.docx`);
      outputPath = docxTempPath;
      try {
        await convertPdfToDocxExact(inputPath, docxTempPath);
        return sendFile(
          res,
          docxTempPath,
          inputPath,
          outputName,
          "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
        );
      } catch (err) {
        console.warn("Exact pdf2docx conversion failed, falling back to basic extraction:", err.message);
        const text = await extractTextFromPdf(inputPath);
        const { Document, Packer, Paragraph, TextRun } = require("docx");
        const lines = (text || "").split(/\r?\n/);
        const children = lines.map(line =>
          new Paragraph({ children: [new TextRun({ text: line, font: "Calibri", size: 24 })] })
        );
        const doc = new Document({
          sections: [{ children: children.length > 0 ? children : [new Paragraph(" ")] }],
        });
        const buffer = await Packer.toBuffer(doc);
        fs.writeFileSync(docxTempPath, buffer);
        return sendFile(
          res,
          docxTempPath,
          inputPath,
          outputName,
          "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
        );
      }
    }

    // 7. XLSX / XLS / CSV -> PDF (Excel COM / LibreOffice with fallback)
    if ((inputExt === "xlsx" || inputExt === "xls" || inputExt === "csv") && cleanTarget === "pdf") {
      try {
        await convertXlsxToPdfExact(inputPath, outputPath);
        return sendFile(res, outputPath, inputPath, outputName, "application/pdf");
      } catch (err) {
        console.warn("Excel COM failed, using SheetJS fallback:", err.message);
        const XLSX = require("xlsx");
        const wb = XLSX.readFile(inputPath);
        let sheetText = "";
        wb.SheetNames.forEach(name => {
          const rows = XLSX.utils.sheet_to_json(wb.Sheets[name], { header: 1, defval: "" });
          sheetText += `=== ${name} ===\n`;
          rows.forEach(row => {
            sheetText += row.join("  |  ") + "\n";
          });
          sheetText += "\n";
        });
        const pdfBytes = await createPdfFromText(sheetText);
        fs.writeFileSync(outputPath, pdfBytes);
        return sendFile(res, outputPath, inputPath, outputName, "application/pdf");
      }
    }

    // 8. XLSX / XLS -> CSV
    if ((inputExt === "xlsx" || inputExt === "xls") && cleanTarget === "csv") {
      const XLSX = require("xlsx");
      const wb = XLSX.readFile(inputPath);
      const firstSheet = wb.Sheets[wb.SheetNames[0]];
      const csv = XLSX.utils.sheet_to_csv(firstSheet);
      fs.writeFileSync(outputPath, csv || "");
      return sendFile(res, outputPath, inputPath, outputName, "text/csv; charset=utf-8");
    }

    // 9. PDF -> PDF (optimize / rebuild)
    if (inputExt === "pdf" && cleanTarget === "pdf") {
      const pdfBytes = fs.readFileSync(inputPath);
      const pdfDoc = await PDFDocument.load(pdfBytes);
      const outPdf = await PDFDocument.create();
      const pages = await outPdf.copyPages(pdfDoc, pdfDoc.getPageIndices());
      pages.forEach(p => outPdf.addPage(p));
      const outBytes = await outPdf.save();
      fs.writeFileSync(outputPath, outBytes);
      return sendFile(res, outputPath, inputPath, outputName, "application/pdf");
    }

    safeUnlink(inputPath);
    return res.status(400).json({
      error: `Conversion from .${inputExt} to .${cleanTarget} is not supported.`,
    });
  } catch (err) {
    console.error("Convert error:", err);
    safeUnlink(inputPath);
    safeUnlink(outputPath);
    res.status(500).json({ error: err.message || "Conversion failed" });
  }
});

module.exports = router;
