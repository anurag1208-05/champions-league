// Uploaded templates isi browser mein save (IndexedDB), server pe nahi jaate
const open = () => new Promise((ok, no) => {
  const req = indexedDB.open('certificates', 1);
  req.onupgradeneeded = () => req.result.createObjectStore('templates');
  req.onsuccess = () => ok(req.result);
  req.onerror = () => no(req.error);
});

async function run(mode, action) {
  const db = await open();
  return new Promise((ok, no) => {
    const tx = db.transaction('templates', mode);
    const req = action(tx.objectStore('templates'));
    tx.oncomplete = () => { db.close(); ok(req.result); };
    tx.onerror = () => { db.close(); no(tx.error); };
  });
}

export const saveTemplate = (kind, blob) => run('readwrite', (s) => s.put(blob, kind));
export const readTemplate = (kind) => run('readonly', (s) => s.get(kind));
export const removeTemplate = (kind) => run('readwrite', (s) => s.delete(kind));

// PNG/JPG seedha, PDF ka pehla page image banake
export async function toImageBlob(file) {
  if (file.type !== 'application/pdf') {
    await createImageBitmap(file); // galat file ho to yahin error
    return file;
  }
  const pdfjs = await import('pdfjs-dist');
  pdfjs.GlobalWorkerOptions.workerSrc = (await import('pdfjs-dist/build/pdf.worker.min.mjs?url')).default;
  const task = pdfjs.getDocument({ data: await file.arrayBuffer() });
  const page = await (await task.promise).getPage(1);
  const base = page.getViewport({ scale: 1 });
  const viewport = page.getViewport({ scale: 2400 / Math.max(base.width, base.height) });
  const canvas = document.createElement('canvas');
  canvas.width = viewport.width;
  canvas.height = viewport.height;
  await page.render({ canvas, viewport }).promise;
  await task.destroy();
  return new Promise((ok) => canvas.toBlob(ok, 'image/png'));
}
