const express = require("express");
const router = express.Router();
const path = require("path");
const fs = require("fs");
const { PDFDocument } = require("pdf-lib");
const upload = require("../middleware/upload");

// Merge route — accepts multiple files
router.post("/", upload.array("files", 20), async (req, res) => {
  const uploadedPaths = req.files?.map(f => f.path) || [];

  try {
    if (!req.files || req.files.length < 2) {
      return res.status(400).json({ error: "Upload at least 2 files to merge" });
    }

    const { type } = req.body; // "pdf" or "docx"
    const mergeType = type || "pdf";

    if (mergeType === "pdf") {
      // Merge PDFs using pdf-lib
      const mergedPdf = await PDFDocument.create();

      for (const file of req.files) {
        try {
          const pdfBytes = fs.readFileSync(file.path);
          const srcPdf = await PDFDocument.load(pdfBytes);
          const copiedPages = await mergedPdf.copyPages(srcPdf, srcPdf.getPageIndices());
          copiedPages.forEach(page => mergedPdf.addPage(page));
        } catch (e) {
          console.error(`Error processing ${file.originalname}:`, e.message);
        }
      }

      const mergedBytes = await mergedPdf.save();
      const outputPath = path.join(require("os").tmpdir(), `merged-${Date.now()}.pdf`);
      fs.writeFileSync(outputPath, mergedBytes);

      // Cleanup uploads
      uploadedPaths.forEach(p => { try { fs.unlinkSync(p); } catch {} });

      res.setHeader("Content-Type", "application/pdf");
      res.setHeader("Content-Disposition", `attachment; filename="merged_document.pdf"`);
      const stream = fs.createReadStream(outputPath);
      stream.pipe(res);
      stream.on("end", () => { try { fs.unlinkSync(outputPath); } catch {} });

    } else if (mergeType === "docx") {
      // Merge DOCX files using docx library
      try {
        const { Document, Packer, Paragraph, TextRun, PageBreak } = require("docx");
        const mammoth = require("mammoth");
        const sections = [];

        for (let i = 0; i < req.files.length; i++) {
          const file = req.files[i];
          try {
            const result = await mammoth.extractRawText({ path: file.path });
            const lines = result.value.split("\n").filter(l => l.trim());
            const paras = lines.map(line => new Paragraph({ children: [new TextRun(line)] }));
            if (i < req.files.length - 1) {
              paras.push(new Paragraph({ children: [new PageBreak()] }));
            }
            sections.push(...paras);
          } catch (e) {
            console.error(`Error processing ${file.originalname}:`, e.message);
          }
        }

        const doc = new Document({
          sections: [{ children: sections }],
        });

        const outputPath = path.join(require("os").tmpdir(), `merged-${Date.now()}.docx`);
        const buffer = await Packer.toBuffer(doc);
        fs.writeFileSync(outputPath, buffer);

        uploadedPaths.forEach(p => { try { fs.unlinkSync(p); } catch {} });

        res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.wordprocessingml.document");
        res.setHeader("Content-Disposition", `attachment; filename="merged_document.docx"`);
        const stream = fs.createReadStream(outputPath);
        stream.pipe(res);
        stream.on("end", () => { try { fs.unlinkSync(outputPath); } catch {} });

      } catch (e) {
        return res.status(500).json({ error: "DOCX merge failed: " + e.message });
      }
    } else {
      res.status(400).json({ error: "Unsupported merge type. Use 'pdf' or 'docx'" });
    }

  } catch (err) {
    console.error("Merge error:", err);
    uploadedPaths.forEach(p => { try { fs.unlinkSync(p); } catch {} });
    res.status(500).json({ error: err.message || "Merge failed" });
  }
});

module.exports = router;
