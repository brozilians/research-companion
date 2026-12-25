/** Takes the text out of a PDF inside the browser. The file itself never leaves the computer. */
export async function pdfText(file: File, onPage: (page: number, pages: number) => void): Promise<{ text: string; pages: number }> {
  const lib = await import("pdfjs-dist/legacy/build/pdf.mjs");
  lib.GlobalWorkerOptions.workerSrc = "/pdf/pdf.worker.min.mjs";
  const task = lib.getDocument({
    data: new Uint8Array(await file.arrayBuffer()),
    cMapUrl: "/pdf/cmaps/",
    cMapPacked: true,
  });
  try {
    const doc = await task.promise;
    const out: string[] = [];
    for (let i = 1; i <= doc.numPages; i++) {
      const page = await doc.getPage(i);
      const content = await page.getTextContent();
      out.push(content.items.map((x) => ("str" in x ? x.str + (x.hasEOL ? "\n" : " ") : "")).join(""));
      page.cleanup();
      onPage(i, doc.numPages);
    }
    return { text: out.join("\n\n").replace(/[ \t]+/g, " "), pages: doc.numPages };
  } finally {
    await task.destroy();
  }
}
