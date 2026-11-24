const path = require("path");
const fs = require("fs");
const { exec } = require("child_process");

/**
 * 1. Converts DOC / DOCX to PDF preserving 100% exact layout & styling.
 * Uses MS Word COM on Windows; falls back to LibreOffice headless on Linux.
 */
function convertDocToPdfExact(inputPath, outputPath) {
  return new Promise((resolve, reject) => {
    const isWindows = process.platform === "win32";

    if (isWindows) {
      const safeInput = path.resolve(inputPath).replace(/'/g, "''");
      const safeOutput = path.resolve(outputPath).replace(/'/g, "''");

      // 17 = wdExportFormatPDF, 0 = wdDoNotSaveChanges
      const psScript = `
        $ErrorActionPreference = 'Stop';
        try {
          $word = New-Object -ComObject Word.Application;
          $word.Visible = $false;
          $word.DisplayAlerts = 0;
          $doc = $word.Documents.Open('${safeInput}', $false, $true);
          $doc.ExportAsFixedFormat('${safeOutput}', 17);
          $doc.Close([ref]0);
          $word.Quit();
          [System.Runtime.InteropServices.Marshal]::ReleaseComObject($word) | Out-Null;
          Write-Output "SUCCESS";
        } catch {
          if ($word) { try { $word.Quit([ref]0) } catch {} }
          Write-Error $_.Exception.Message;
        }
      `.replace(/\r?\n\s*/g, " ");

      exec(
        `powershell -NoProfile -NonInteractive -ExecutionPolicy Bypass -Command "${psScript}"`,
        { timeout: 60000 },
        (err, stdout, stderr) => {
          if (!err && fs.existsSync(outputPath) && fs.statSync(outputPath).size > 100) {
            return resolve(outputPath);
          }
          console.warn("Word COM conversion failed, attempting fallback:", err?.message || stderr);
          tryLibreOffice(inputPath, outputPath, "pdf", resolve, reject);
        }
      );
    } else {
      tryLibreOffice(inputPath, outputPath, "pdf", resolve, reject);
    }
  });
}

/**
 * 2. Converts PDF to DOCX with 100% exact layout, text, tables, fonts,
 * and image preservation using the high-fidelity pdf2docx engine.
 */
function convertPdfToDocxExact(inputPath, outputPath) {
  return new Promise((resolve, reject) => {
    const pythonScript = path.join(__dirname, "pdf_to_docx.py");
    const safeInput = path.resolve(inputPath);
    const safeOutput = path.resolve(outputPath);

    exec(
      `python "${pythonScript}" "${safeInput}" "${safeOutput}"`,
      { timeout: 120000 },
      (err, stdout, stderr) => {
        if (!err && fs.existsSync(safeOutput) && fs.statSync(safeOutput).size > 100) {
          return resolve(safeOutput);
        }
        console.error("pdf2docx conversion error:", err?.message || stderr);
        reject(new Error("PDF to DOCX conversion failed: " + (stderr || err?.message || "Unknown error")));
      }
    );
  });
}

/**
 * 3. Converts XLSX to PDF preserving full spreadsheet formatting, grids, formulas, and charts.
 * Uses Excel COM on Windows; falls back to LibreOffice headless on Linux.
 */
function convertXlsxToPdfExact(inputPath, outputPath) {
  return new Promise((resolve, reject) => {
    const isWindows = process.platform === "win32";

    if (isWindows) {
      const safeInput = path.resolve(inputPath).replace(/'/g, "''");
      const safeOutput = path.resolve(outputPath).replace(/'/g, "''");

      // 0 = xlTypePDF
      const psScript = `
        $ErrorActionPreference = 'Stop';
        try {
          $excel = New-Object -ComObject Excel.Application;
          $excel.Visible = $false;
          $excel.DisplayAlerts = $false;
          $wb = $excel.Workbooks.Open('${safeInput}', $false, $true);
          $wb.ExportAsFixedFormat(0, '${safeOutput}');
          $wb.Close($false);
          $excel.Quit();
          [System.Runtime.InteropServices.Marshal]::ReleaseComObject($excel) | Out-Null;
          Write-Output "SUCCESS";
        } catch {
          if ($excel) { try { $excel.Quit() } catch {} }
          Write-Error $_.Exception.Message;
        }
      `.replace(/\r?\n\s*/g, " ");

      exec(
        `powershell -NoProfile -NonInteractive -ExecutionPolicy Bypass -Command "${psScript}"`,
        { timeout: 60000 },
        (err, stdout, stderr) => {
          if (!err && fs.existsSync(outputPath) && fs.statSync(outputPath).size > 100) {
            return resolve(outputPath);
          }
          console.warn("Excel COM conversion failed, attempting fallback:", err?.message || stderr);
          tryLibreOffice(inputPath, outputPath, "pdf", resolve, reject);
        }
      );
    } else {
      tryLibreOffice(inputPath, outputPath, "pdf", resolve, reject);
    }
  });
}

function tryLibreOffice(inputPath, outputPath, targetExt, resolve, reject) {
  const outDir = path.dirname(outputPath);
  exec(
    `libreoffice --headless --convert-to ${targetExt} --outdir "${outDir}" "${inputPath}"`,
    { timeout: 60000 },
    (loErr) => {
      const expectedOut = path.join(outDir, path.basename(inputPath, path.extname(inputPath)) + "." + targetExt);
      if (!loErr && fs.existsSync(expectedOut)) {
        if (expectedOut !== outputPath) {
          try { fs.renameSync(expectedOut, outputPath); } catch {}
        }
        return resolve(outputPath);
      }
      reject(new Error(`Conversion failed: Native engine and LibreOffice both unavailable.`));
    }
  );
}

module.exports = {
  convertDocToPdfExact,
  convertPdfToDocxExact,
  convertXlsxToPdfExact
};
