// Puts the PDF reader's own files where the browser can load them. Runs before "dev" and "build".
import { cpSync, mkdirSync } from "node:fs";

mkdirSync("public/pdf", { recursive: true });
cpSync("node_modules/pdfjs-dist/legacy/build/pdf.worker.min.mjs", "public/pdf/pdf.worker.min.mjs");
cpSync("node_modules/pdfjs-dist/cmaps", "public/pdf/cmaps", { recursive: true });
