export const GUIDES = [
  {
    slug: "pdf-to-docx-layout-preservation",
    title: "How PDF to Word (DOCX) Conversion Preserves Tables, Fonts, and Embedded Images",
    category: "PDF Workflows",
    readTime: "6 min read",
    updatedAt: "December 2026",
    summary:
      "Understand why naive PDF text extraction scrambles columns and drops graphics, and how structural layout analysis reconstructs editable Word documents accurately.",
    lead:
      "Converting a Portable Document Format (.pdf) file back into an editable Microsoft Word (.docx) document is one of the hardest tasks in document engineering. Because PDF stores absolute coordinates for every glyph and vector path rather than logical paragraphs, reconstructing reflowable text requires analyzing reading order, bounding boxes, table gridlines, and embedded media streams.",
    sections: [
      {
        heading: "Why PDF Files Lose Structure During Basic Extraction",
        paragraphs: [
          "Unlike DOCX, which stores structured XML paragraphs, run styles, and floating anchors, a PDF page works much like a digital printing press. Individual words or even single characters are positioned using exact X/Y coordinates on a fixed canvas. When a simple converter reads text objects sequentially without geometric analysis, two-column articles merge into broken sentences, headers collide with footers, and tables flatten into unaligned lines.",
          "Scanned PDFs present a second challenge: the page contains a single raster bitmap image rather than selectable character codes. Without an optical character layer or faithful image preservation, users end up with an empty document."
        ]
      },
      {
        heading: "How Structural Layout Reconstruction Works",
        paragraphs: [
          "Accurate PDF-to-DOCX reconstruction treats each page as a visual layout graph before writing OpenXML paragraphs:",
          "First, vector lines and shading rectangles are inspected to detect table borders and cell spans. Second, text baselines and horizontal gaps are clustered into coherent paragraphs, headings, and multi-column sections. Third, embedded raster images (JPEG, PNG, or CMYK streams) are extracted with their bounding rectangles and anchored relative to surrounding paragraphs."
        ],
        bullets: [
          "Column & Margin Detection: Separates multi-column newsletters, academic papers, and sidebar notes so reading flow stays intact.",
          "Table Grid Inference: Rebuilds native Word tables (`w:tbl`) with row heights, column widths, borders, and cell padding instead of spaces or tabs.",
          "Image & Media Retention: Preserves logos, charts, signatures, and figures at native resolution inside the resulting DOCX archive.",
          "Typography Mapping: Matches embedded font families, weights, sizes, and foreground colors to equivalent Word run properties."
        ]
      },
      {
        heading: "Practical Tips Before Converting Your PDF",
        paragraphs: [
          "Before running any conversion, check whether text inside your PDF is selectable in a viewer such as DocuFlow's PDF reader. Selectable vector text yields crisp editable paragraphs, whereas camera scans benefit from higher capture contrast and straight page alignment.",
          "If you only need to combine multiple reports or rearrange page sequences without changing body wording, merging PDFs directly keeps 100% vector fidelity without triggering any document reflow."
        ],
        calloutTitle: "When to Convert vs. Keep PDF",
        calloutText:
          "Convert to DOCX when collaborators must edit paragraphs, adjust tables, or reuse sections in Word. Keep your file in PDF when distributing final contracts, invoices, or print layouts that must look identical across every screen."
      }
    ],
    relatedTool: { label: "Open Document Converter", path: "/convert" }
  },
  {
    slug: "client-side-document-privacy",
    title: "Client-Side vs. Cloud Document Processing: How Local Browser Storage Protects Sensitive Files",
    category: "Privacy & Architecture",
    readTime: "5 min read",
    updatedAt: "December 2026",
    summary:
      "Learn how WebAssembly and browser-native APIs convert, merge, and preview PDFs, Word docs, and spreadsheets without transmitting raw file bytes over third-party networks.",
    lead:
      "Most traditional online file tools upload every document you select to remote servers before processing can begin. For contracts, tax forms, medical records, or internal financial spreadsheets, uploading raw files introduces unnecessary exposure. Modern browser capabilities allow most document workflows to run directly inside your own browser sandbox.",
    sections: [
      {
        heading: "How In-Browser Processing Eliminates Upload Exposure",
        paragraphs: [
          "Modern JavaScript engines paired with IndexedDB, Blob URLs, Web Workers, and typed array buffers allow libraries like PDF.js, pdf-lib, Mammoth, and SheetJS to parse binary and ZIP-compressed OpenXML documents right inside browser RAM.",
          "When you merge PDF files, inspect Excel workbooks, or convert plain text, CSV, DOCX, and XLSX documents locally in DocuFlow, the raw file never leaves your device. Processing speed depends on your CPU rather than your upstream internet bandwidth, eliminating multi-megabyte upload waits."
        ],
        bullets: [
          "Zero Third-Party File Retention: Bytes processed in client memory disappear immediately when a tab closes unless you explicitly store them in your local library.",
          "Origin-Isolated IndexedDB Storage: Saved workspace documents live inside your browser's origin-isolated storage while lightweight metadata stays synced cleanly per authenticated user.",
          "Deterministic Cleanup: Temporary Blob URLs created for rendering or download are revoked cleanly from memory once you leave the viewer."
        ]
      },
      {
        heading: "When Hybrid Server Processing Is Helpful",
        paragraphs: [
          "Complex layout reconstruction—such as converting multi-column PDF files with embedded vector graphics into fully editable DOCX tables—sometimes relies on dedicated Python layout engines that exceed lightweight browser libraries.",
          "In a hybrid architecture, local browser engines handle fast, private workflows first and reserve server endpoints strictly for high-complexity format transformations, deleting temporary input/output artifacts immediately after streaming the result."
        ]
      },
      {
        heading: "Best Practices for Handling Sensitive Documents Online",
        paragraphs: [
          "Even when tools execute client-side, good operational hygiene keeps your files safe across shared machines and browsers."
        ],
        bullets: [
          "Always verify HTTPS lock status in your browser address bar before opening confidential files.",
          "Back up original source files locally rather than relying solely on browser cache on shared or temporary devices.",
          "Use the built-in account deletion option whenever retiring an account so profile records and metadata are permanently purged."
        ]
      }
    ],
    relatedTool: { label: "Try Client-Side PDF Merger", path: "/merge" }
  },
  {
    slug: "excel-csv-encoding-formatting-guide",
    title: "XLSX, XLS, and CSV Guide: Character Encoding, Formulas, and Clean Data Exports",
    category: "Office Formats",
    readTime: "6 min read",
    updatedAt: "December 2026",
    summary:
      "Avoid garbled characters, broken leading zeros, and shifted columns when viewing or converting Excel workbooks (.xlsx/.xls) and comma-separated (.csv) datasets.",
    lead:
      "Spreadsheets power everything from financial ledgers to product inventories, yet moving data between binary Excel workbooks and plain-text CSV files regularly causes corrupted characters, stripped leading zeros, and broken delimiters. Knowing how each format stores values prevents silent data loss.",
    sections: [
      {
        heading: "How XLSX, XLS, and CSV Differ Under the Hood",
        paragraphs: [
          "Microsoft Excel's legacy .xls format stores sheets, cell formatting, and formulas inside a proprietary binary compound container (BIFF8). Starting with Office 2007, .xlsx replaced that container with a standardized ZIP archive containing structured XML files (`xl/worksheets/sheet1.xml`, `xl/sharedStrings.xml`, and styles).",
          "By contrast, Comma-Separated Values (.csv) contains no formatting, column widths, data types, or multiple worksheet tabs—only raw plain-text lines separated by commas, semicolons, or tabs."
        ],
        bullets: [
          "XLSX supports multiple named worksheets, frozen headers, formulas, explicit numeric types, and styled borders.",
          "CSV is ideal for database imports, Python/pandas scripts, and universal lightweight sharing of a single table.",
          "Converting XLSX to PDF freezes column alignment and page breaks cleanly for visual distribution."
        ]
      },
      {
        heading: "Preventing Encoding and Delimiter Errors",
        paragraphs: [
          "Two issues account for almost every spreadsheet import headache: text encoding mismatches and unquoted delimiters.",
          "UTF-8 supports international alphabets, currency symbols, and accented names reliably, while legacy Windows-1252 or ASCII exports can replace symbols with question marks or mojibake characters. When exporting CSV from Excel, choosing 'CSV UTF-8 (Comma delimited)' ensures web viewers and modern parsers read special characters accurately.",
          "Similarly, fields containing commas (such as 'New York, NY' or formatted numbers like '1,250.00') must be wrapped in double quotes so parsers never split one cell into two columns."
        ]
      },
      {
        heading: "Exporting Clean Tables to PDF for Sharing",
        paragraphs: [
          "Raw spreadsheets frequently print awkwardly across multiple horizontal pages, leaving orphaned columns on extra sheets. Before converting spreadsheets to PDF, remove blank trailing rows/columns and verify sheet tab order so every header row remains clear and readable."
        ]
      }
    ],
    relatedTool: { label: "Convert XLSX & CSV Online", path: "/convert" }
  },
  {
    slug: "pdf-merging-page-order-optimization",
    title: "Best Practices for Combining Multiple PDFs Without Losing Vector Quality or Bookmarks",
    category: "PDF Workflows",
    readTime: "5 min read",
    updatedAt: "December 2026",
    summary:
      "Learn how lossless PDF page copying preserves sharp vector typography, selectable text, and form resolution when bundling multi-document packets.",
    lead:
      "Whether you are assembling a loan application, combining signed invoices, or merging research chapters into a single briefing packet, how you merge PDFs determines whether the output stays sharp and compact or bloats into blurry raster pages.",
    sections: [
      {
        heading: "Lossless Page Copying vs. Re-Printing to PDF",
        paragraphs: [
          "Many users combine PDFs by opening each file and 'Printing to PDF' again—or converting pages into images first. Re-rasterizing flattens selectable fonts into pixels, bloats file size, and degrades fine diagrams when zoomed.",
          "Lossless PDF merging works at the object-tree level: page content streams, embedded font subsets, and vector paths are copied directly into a unified PDF catalog without re-encoding bitmaps or altering glyph outlines."
        ],
        bullets: [
          "Text stays crisp at 200%+ zoom and continues supporting instant text search (`Ctrl+F`).",
          "Hyperlinks and vector CAD/chart artwork preserve sharp mathematical curves.",
          "File size closely matches the sum of source documents without unexpected inflation."
        ]
      },
      {
        heading: "Standardizing Page Size and Orientation Before Merging",
        paragraphs: [
          "One frequent visual snag happens when merging A4 international PDFs (210 × 297 mm) with US Letter documents (8.5 × 11 in), or mixing landscape spreadsheets with portrait contracts.",
          "Reviewing each source document's page count and orientation before combining helps ensure predictable scrolling and double-sided printing later. Using drag-and-drop sequence controls before clicking Merge lets you place cover sheets, executive summaries, and appendices in exact order."
        ]
      },
      {
        heading: "Checklist Before Sending a Merged Packet",
        paragraphs: [
          "After downloading your combined PDF, open it in a multi-page continuous viewer to verify three quick checkpoints: first, confirm every section starts on the intended page number; second, check rotated landscape pages; third, run a keyword search across section boundaries to verify all text streams remain selectable."
        ]
      }
    ],
    relatedTool: { label: "Merge PDFs Losslessly", path: "/merge" }
  },
  {
    slug: "docx-vs-doc-vs-pdf-comparison",
    title: "DOCX vs. Legacy DOC vs. PDF: Choosing the Right Format for Editing, Sharing & Archiving",
    category: "Office Formats",
    readTime: "7 min read",
    updatedAt: "December 2026",
    summary:
      "A clear engineering breakdown of Word's XML-based DOCX format, legacy binary DOC files, and fixed-layout PDFs—plus when to convert between them.",
    lead:
      "Choosing the wrong document format creates broken fonts, compatibility warnings, or accidental edits in signed agreements. Understanding how DOCX, DOC, and PDF store content makes it obvious which format belongs in each stage of a document's lifecycle.",
    sections: [
      {
        heading: "DOCX (Office Open XML): Built for Collaboration & Authoring",
        paragraphs: [
          "Introduced as an open ISO/IEC standard, .docx packages clean XML text (`word/document.xml`), stylesheets, embedded images, and relationship manifests inside a standard ZIP container. Because it is compressed XML rather than a monolithic binary blob, DOCX files are significantly smaller, less prone to silent corruption, and readable in modern browser editors.",
          "Choose DOCX whenever documents are actively drafted, reviewed, reformatted, or edited across different devices."
        ]
      },
      {
        heading: "Legacy DOC (Word 97–2003): Why Binary Files Cause Headaches",
        paragraphs: [
          "Before 2007, Microsoft Word saved documents using the proprietary binary OLE2 Compound File format (.doc). Because binary structures intertwine formatting pointers with raw text offsets, browsers cannot safely parse legacy .doc natively without conversion, and older .doc files carry larger file footprints.",
          "If your archive still holds legacy .doc templates or records, converting them to .docx or .pdf future-proofs accessibility across modern browsers and mobile devices."
        ]
      },
      {
        heading: "PDF (Portable Document Format): Built for Final Presentation",
        paragraphs: [
          "PDF locks line breaks, margins, embedded font glyphs, and graphics onto fixed page dimensions. Unlike DOCX—whose pagination can shift slightly depending on installed fonts or printer drivers—PDF guarantees identical layout everywhere.",
          "A reliable workflow drafts in DOCX, converts to PDF right before external distribution, and archives both copies."
        ],
        bullets: [
          "Drafting & Redlining: DOCX (editable, lightweight, structured headings and tables).",
          "Client Invoices, Resumes & Contracts: PDF (exact spacing, portable fonts, consistent printing).",
          "Legacy Archive Migration: Convert .doc -> .docx (for continued edits) or .pdf (for long-term read-only records)."
        ]
      }
    ],
    relatedTool: { label: "Create or View DOCX in Editor", path: "/editor" }
  },
  {
    slug: "pptx-presentation-viewing-standards",
    title: "Understanding OOXML PowerPoint (.pptx) Packaging & Viewing Presentations in Modern Browsers",
    category: "Office Formats",
    readTime: "5 min read",
    updatedAt: "December 2026",
    summary:
      "Inside the XML slide structure of PowerPoint .pptx decks and how browser-based viewers inspect slide outlines, speaker content, and embedded media without desktop software.",
    lead:
      "Opening a slide deck on a borrowed laptop, tablet, or lightweight Linux workstation often fails if desktop presentation software is not installed. Fortunately, modern .pptx decks follow an inspectable ZIP + XML package structure that modern web browsers can unpack locally in milliseconds.",
    sections: [
      {
        heading: "Inside a .pptx Archive",
        paragraphs: [
          "Just like .docx and .xlsx, every .pptx file is a standard ZIP archive following the Open Packaging Conventions (OPC). Inside `ppt/slides/`, each slide lives in its own XML file (`slide1.xml`, `slide2.xml`, and so on), referencing shared theme colors (`ppt/theme/`), slide masters, and image assets stored in `ppt/media/`.",
          "Text elements reside inside structured DrawingML nodes (`a:p` paragraphs and `a:t` text runs), making it possible for web viewers to extract slide titles, bullet lists, and linked graphics cleanly on the client side."
        ]
      },
      {
        heading: "PPTX vs. Legacy Binary PPT",
        paragraphs: [
          "Older `.ppt` presentations rely on binary stream structures dating back to PowerPoint 97–2003. While desktop suites can still open and upgrade them, saving older decks as `.pptx` (or exporting to `.pdf` for handouts) shrinks file sizes dramatically and unlocks instant zero-install browser previewing."
        ]
      },
      {
        heading: "Tips for Portable Slide Decks",
        paragraphs: [
          "When sharing presentations outside your organization, avoid linking external network media or rare unlicensed system fonts. Distributing either a clean `.pptx` with embedded graphics or an exported `.pdf` slide deck prevents missing charts during live meetings."
        ]
      }
    ],
    relatedTool: { label: "Open Document Library", path: "/dashboard" }
  },
  {
    slug: "clean-typography-print-ready-documents",
    title: "Print-Ready Typography, Margins, and Page Setup for Browser-Authored Documents",
    category: "PDF Workflows",
    readTime: "6 min read",
    updatedAt: "December 2026",
    summary:
      "Practical formatting standards—line height, heading hierarchy, margins, and print CSS rules—so online documents read effortlessly on screen and print cleanly on paper.",
    lead:
      "Documents created in web browsers often look acceptable on wide monitors yet print with clipped headers, awkward page splits, or cramped text walls. Applying sound typographic proportions and clean `@media print` separation ensures documents look executive-ready both digitally and on paper.",
    sections: [
      {
        heading: "Optimal Line Length, Spacing, and Font Hierarchy",
        paragraphs: [
          "Readability research consistently shows that body text reads fastest at 55 to 75 characters per line, paired with a comfortable line-height ratio around 1.45 to 1.65. Setting an 11 pt body font on standard 8.5 × 11 inch paper with 1-inch margins naturally keeps line measure right inside that sweet spot.",
          "Rather than bolding oversized manual text for sections, structured H1, H2, and H3 headings establish visual rhythm, improve screen-reader accessibility, and translate into clean bookmarks when exporting to PDF or DOCX."
        ],
        bullets: [
          "Body Text: 11 pt sans-serif or serif (Arial, Georgia, Inter, or Times New Roman) with 1.5–1.65 line spacing.",
          "Headings: Clear step jumps (20 pt H1, 15 pt H2, 12.5 pt H3) with generous top spacing and tighter bottom margin.",
          "Tables & Callouts: Keep cell padding consistent (6–8 px vertical, 10 px horizontal) and prevent narrow wrapped headers."
        ]
      },
      {
        heading: "Preparing Browser Documents for Clean Printing",
        paragraphs: [
          "When printing from a browser document viewer or editor, application toolbars, navigation headers, and sidebars should automatically hide so only the paper sheet reaches the printer or 'Save as PDF' destination.",
          "Always preview print output (`Ctrl+P` / `Cmd+P`) to verify page breaks do not slice tables in half and confirm background graphics options match ink preferences."
        ]
      }
    ],
    relatedTool: { label: "Try DocuFlow Rich Editor", path: "/editor" }
  },
  {
    slug: "troubleshooting-locked-corrupted-office-files",
    title: "Fixing Temporary Office Lock Files (~$) and Recovering Unreadable Spreadsheets or Docs",
    category: "Privacy & Architecture",
    readTime: "5 min read",
    updatedAt: "December 2026",
    summary:
      "Why '~$document.docx' files appear alongside real Word and Excel files, why web tools reject them, and safe recovery steps for unreadable Office archives.",
    lead:
      "One of the most common upload errors people run into when working with Microsoft Word or Excel is accidentally selecting a hidden ~$-prefixed file—only to see an error message or garbled binary data. Here is what those files are and how to resolve common Office archive errors.",
    sections: [
      {
        heading: "What Is a '~$' Temporary Lock File?",
        paragraphs: [
          "Whenever Microsoft Word, Excel, or PowerPoint opens a document (`Report.docx`), it creates a tiny ~162-byte hidden owner lock file in the same folder (`~$Report.docx`). That lock file stores the active editor's username so another user on a shared drive knows the file is currently checked out.",
          "A `~$` file contains zero document paragraphs, zero slides, and zero spreadsheet rows. When Explorer hides file extensions or displays sorted hidden files at the top of a picker, users frequently upload the 162-byte lock stub instead of the actual document."
        ],
        bullets: [
          "Fix: Close Microsoft Word/Excel cleanly so the `~$` lock file disappears automatically, then select the file without the `~$` prefix.",
          "Size Check: Real DOCX, XLSX, and PPTX documents are normally several kilobytes or megabytes—never 160 bytes."
        ]
      },
      {
        heading: "Recovering Older or Damaged OOXML Documents",
        paragraphs: [
          "If a real `.docx`, `.xlsx`, or `.pptx` file fails to parse in a browser viewer, the file is often either a legacy pre-2007 binary file (`.doc`, `.xls`, `.ppt`) renamed with an `x` extension, password-encrypted with Office IRM/DRM, or truncated mid-download.",
          "Re-saving the original workbook or document in modern `.docx` / `.xlsx` / `.pdf` format without file-level password locks restores instant cross-platform compatibility."
        ]
      }
    ],
    relatedTool: { label: "Convert Files Safely", path: "/convert" }
  }
];
