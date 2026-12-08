const express = require("express");
const router = express.Router();
const path = require("path");
const fs = require("fs");
const os = require("os");
const { PDFDocument } = require("pdf-lib");
const upload = require("../middleware/upload");

function safeUnlink(p) {
  if (!p) return;
  try {
    if (fs.existsSync(p)) fs.unlinkSync(p);
  } catch {}
}

// Merge route — accepts multiple files
router.post("/", upload.array("files", 20), async (req, res) => {
  const uploadedPaths = req.files?.map(f => f.path) || [];
  let outputPath = null;

  try {
    if (!req.files || req.files.length < 2) {
      uploadedPaths.forEach(safeUnlink);
      return res.status(400).json({ error: "Upload at least 2 files to merge" });
    }

    const { type } = req.body; // "pdf" or "docx"
    const mergeType = (type || "pdf").toLowerCase();
    const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;

    if (mergeType === "pdf") {
      const mergedPdf = await PDFDocument.create();
      let processedCount = 0;

      for (const file of req.files) {
        try {
          const pdfBytes = fs.readFileSync(file.path);
          const srcPdf = await PDFDocument.load(pdfBytes, { ignoreEncryption: false });
          const copiedPages = await mergedPdf.copyPages(srcPdf, srcPdf.getPageIndices());
          copiedPages.forEach(page => mergedPdf.addPage(page));
          processedCount++;
        } catch (e) {
          throw new Error(`Could not read "${file.originalname}": ${e.message}`);
        }
      }

      if (processedCount === 0 || mergedPdf.getPageCount() === 0) {
        throw new Error("No valid PDF pages were found to merge");
      }

      const mergedBytes = await mergedPdf.save();
      outputPath = path.join(os.tmpdir(), `merged-${uniqueSuffix}.pdf`);
      fs.writeFileSync(outputPath, mergedBytes);

      uploadedPaths.forEach(safeUnlink);

      res.setHeader("Content-Type", "application/pdf");
      res.setHeader("Content-Disposition", `attachment; filename="merged_document.pdf"`);
      const stream = fs.createReadStream(outputPath);
      const cleanup = () => safeUnlink(outputPath);
      stream.on("end", cleanup);
      stream.on("error", cleanup);
      res.on("close", cleanup);
      stream.pipe(res);
    } else if (mergeType === "docx") {
      const { Document, Packer, Paragraph, TextRun, PageBreak } = require("docx");
      const mammoth = require("mammoth");
      const sections = [];

      for (let i = 0; i < req.files.length; i++) {
        const file = req.files[i];
        try {
          const result = await mammoth.extractRawText({ path: file.path });
          const lines = (result.value || "").split("\n");
          const paras = lines.map(line => new Paragraph({ children: [new TextRun(line)] }));
          if (i < req.files.length - 1) {
            paras.push(new Paragraph({ children: [new PageBreak()] }));
          }
          sections.push(...paras);
        } catch (e) {
          throw new Error(`Could not read "${file.originalname}": ${e.message}`);
        }
      }

      const doc = new Document({
        sections: [{ children: sections.length ? sections : [new Paragraph(" ")] }],
      });

      outputPath = path.join(os.tmpdir(), `merged-${uniqueSuffix}.docx`);
      const buffer = await Packer.toBuffer(doc);
      fs.writeFileSync(outputPath, buffer);

      uploadedPaths.forEach(safeUnlink);

      res.setHeader(
        "Content-Type",
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
      );
      res.setHeader("Content-Disposition", `attachment; filename="merged_document.docx"`);
      const stream = fs.createReadStream(outputPath);
      const cleanup = () => safeUnlink(outputPath);
      stream.on("end", cleanup);
      stream.on("error", cleanup);
      res.on("close", cleanup);
      stream.pipe(res);
    } else {
      uploadedPaths.forEach(safeUnlink);
      res.status(400).json({ error: "Unsupported merge type. Use 'pdf' or 'docx'" });
    }
  } catch (err) {
    console.error("Merge error:", err);
    uploadedPaths.forEach(safeUnlink);
    safeUnlink(outputPath);
    res.status(500).json({ error: err.message || "Merge failed" });
  }
});

module.exports = router;
