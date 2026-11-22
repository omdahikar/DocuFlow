const path = require("path");
const fs = require("fs");
const { exec } = require("child_process");

/**
 * Converts DOC or DOCX to PDF preserving 100% exact formatting.
 * 1. Checks Windows MS Word COM automation (pixel-perfect fidelity).
 * 2. Checks LibreOffice headless (for Linux / Render.com production).
 */
function convertDocToPdfExact(inputPath, outputPath) {
  return new Promise((resolve, reject) => {
    const isWindows = process.platform === "win32";

    if (isWindows) {
      const safeInput = path.resolve(inputPath).replace(/'/g, "''");
      const safeOutput = path.resolve(outputPath).replace(/'/g, "''");

      // Note: $word.DisplayAlerts = 0 (0 = wdAlertsNone)
      // 17 = wdExportFormatPDF
      // [ref]0 = wdDoNotSaveChanges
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
          console.warn("Word COM conversion failed or output missing:", err?.message || stderr);
          tryLibreOffice(inputPath, outputPath, resolve, reject);
        }
      );
    } else {
      tryLibreOffice(inputPath, outputPath, resolve, reject);
    }
  });
}

function tryLibreOffice(inputPath, outputPath, resolve, reject) {
  const outDir = path.dirname(outputPath);
  exec(
    `libreoffice --headless --convert-to pdf --outdir "${outDir}" "${inputPath}"`,
    { timeout: 60000 },
    (loErr) => {
      const expectedOut = path.join(outDir, path.basename(inputPath, path.extname(inputPath)) + ".pdf");
      if (!loErr && fs.existsSync(expectedOut)) {
        if (expectedOut !== outputPath) {
          try { fs.renameSync(expectedOut, outputPath); } catch {}
        }
        return resolve(outputPath);
      }
      reject(new Error("Document converter failed: MS Word and LibreOffice unavailable."));
    }
  );
}

module.exports = { convertDocToPdfExact };
