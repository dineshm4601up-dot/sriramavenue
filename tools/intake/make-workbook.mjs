// Turns a { Tab: [[row]…] } JSON file into the Project Intake workbook (upload it to Google Drive as a Sheet).
// Usage: node tools/intake/make-workbook.mjs <tabs.json> <out.xlsx>
import fs from 'fs'; import X from 'exceljs';
const [src, out] = process.argv.slice(2), wb = new X.Workbook();
for (const [name, rows] of Object.entries(JSON.parse(fs.readFileSync(src, 'utf8')))) {
  const ws = wb.addWorksheet(name, { views: [{ state: 'frozen', ySplit: 1 }] });
  rows.forEach(r => ws.addRow(r.map(String))); ws.getRow(1).font = { bold: true };
  ws.columns.forEach((c, i) => { c.numFmt = '@'; c.width = i ? 48 : 24; c.alignment = { wrapText: true, vertical: 'top' }; });
}
await wb.xlsx.writeFile(out); console.log('wrote', out);
