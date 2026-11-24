# DocuFlow

DocuFlow is an in-browser document platform for viewing, editing, converting, and merging documents.

- **Live URL**: https://first-project-1f568.web.app/
- **Author**: Om Dahikar (https://github.com/omdahikar/)

## Features

- **Document Viewer**: High-fidelity viewer supporting PDF (continuous scroll and single page), Word (DOCX/DOC), Excel spreadsheets (XLSX/XLS/CSV with worksheet tabs and grid), PowerPoint slides (PPTX), and plain text files.
- **Rich Text Editor**: Google Docs-style editor with formatting toolbar, ruler, and auto-save.
- **Format Converter**: Exact conversions between PDF, DOCX, XLSX, and TXT.
- **Document Merger**: Combine multiple PDF and document files.
- **Authentication**: Firebase Authentication supporting Google, GitHub, and email/password.
- **SEO & Social Previews**: OpenGraph metadata, JSON-LD schemas, sitemap.xml, and robots.txt.

## Running Locally

1. Install frontend dependencies:
   ```bash
   cd frontend
   npm install
   npm run dev
   ```

2. Install backend dependencies:
   ```bash
   cd backend
   npm install
   npm run dev
   ```

3. Build and deploy:
   ```bash
   cd frontend
   npm run build
   firebase deploy --only hosting
   ```
