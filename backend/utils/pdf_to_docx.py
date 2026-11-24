import sys
import os
import warnings

# Suppress pymupdf/fitz deprecation warnings
warnings.filterwarnings("ignore")

def convert_pdf_to_docx(pdf_path, docx_path):
    from pdf2docx import Converter
    # Ensure absolute paths
    abs_pdf = os.path.abspath(pdf_path)
    abs_docx = os.path.abspath(docx_path)

    cv = Converter(abs_pdf)
    # multi_processing=False for reliable execution in sub-process
    cv.convert(abs_docx, multi_processing=False)
    cv.close()

if __name__ == "__main__":
    if len(sys.argv) < 3:
        print("Usage: python pdf_to_docx.py <input.pdf> <output.docx>")
        sys.exit(1)

    pdf_in = sys.argv[1]
    docx_out = sys.argv[2]

    try:
        convert_pdf_to_docx(pdf_in, docx_out)
        print("SUCCESS")
    except Exception as e:
        sys.stderr.write(f"ERROR: {str(e)}\n")
        sys.exit(1)
