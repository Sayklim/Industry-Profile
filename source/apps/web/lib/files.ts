// File helpers: ExcelJS is loaded only when a workbook is made or read (it is large), and files are saved by the browser.
let xl: Promise<any> | null = null;
export function loadXL(): Promise<any> {
  return (xl ??= import("exceljs").then(m => (m as any).default || m).catch(e => { xl = null; throw e; }));
}
export function download(name: string, blob: Blob) {
  const u = URL.createObjectURL(blob), el = document.createElement("a");
  el.href = u; el.download = name; document.body.append(el); el.click(); el.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000);
}
