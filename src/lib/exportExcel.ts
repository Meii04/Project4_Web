/**
 * Xuất dữ liệu ra file .xlsx ngay trên trình duyệt (exceljs, chỉ tải khi bấm nút xuất).
 */

export type ExcelColumn<T> = {
  header: string;
  width?: number;
  value: (row: T) => string | number | Date | null;
  /** Định dạng số/ngày của Excel, vd '#,##0' hoặc 'dd/mm/yyyy hh:mm' */
  numFmt?: string;
  align?: 'left' | 'right' | 'center';
};

export type ExcelSheet<T = any> = {
  name: string;
  title?: string;
  subtitle?: string;
  columns: ExcelColumn<T>[];
  rows: T[];
  /** Dòng tổng cuối bảng, mỗi phần tử ứng với một cột (null = để trống). */
  totals?: (string | number | null)[];
};

const BRAND = 'FF4A148C';

const safeSheetName = (name: string) => name.replace(/[\\/?*[\]:]/g, ' ').slice(0, 31);
export const excelFileName = (base: string) => {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  const stamp = `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}`;
  return `${base.replace(/[^\p{L}\p{N}_-]+/gu, '-')}_${stamp}.xlsx`;
};

export async function downloadExcel(fileName: string, sheets: ExcelSheet[]) {
  const ExcelJS = (await import('exceljs')).default;
  const wb = new ExcelJS.Workbook();
  wb.creator = 'TransportApp';
  wb.created = new Date();

  for (const sheet of sheets) {
    const ws = wb.addWorksheet(safeSheetName(sheet.name));
    const span = sheet.columns.length;
    let r = 1;

    const textRow = (text: string, font: object) => {
      if (span > 1) ws.mergeCells(r, 1, r, span);
      const cell = ws.getCell(r, 1);
      cell.value = text;
      cell.font = font;
      r += 1;
    };
    if (sheet.title) textRow(sheet.title, { bold: true, size: 14, color: { argb: BRAND } });
    if (sheet.subtitle) textRow(sheet.subtitle, { italic: true, color: { argb: 'FF6B7280' } });
    if (sheet.title || sheet.subtitle) r += 1;

    const headerIndex = r;
    const headerRow = ws.getRow(r);
    sheet.columns.forEach((col, i) => {
      const cell = headerRow.getCell(i + 1);
      cell.value = col.header;
      cell.font = { bold: true, color: { argb: 'FFFFFFFF' } };
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: BRAND } };
      cell.alignment = { vertical: 'middle', horizontal: col.align ?? 'left', wrapText: true };
      ws.getColumn(i + 1).width = col.width ?? 16;
    });
    headerRow.height = 22;
    r += 1;

    for (const row of sheet.rows) {
      const xr = ws.getRow(r);
      sheet.columns.forEach((col, i) => {
        const cell = xr.getCell(i + 1);
        const value = col.value(row);
        cell.value = value;
        if (col.numFmt) cell.numFmt = col.numFmt;
        cell.alignment = {
          vertical: 'top',
          horizontal: col.align ?? (typeof value === 'number' ? 'right' : 'left'),
          wrapText: true,
        };
        cell.border = { bottom: { style: 'thin', color: { argb: 'FFE5E7EB' } } };
      });
      r += 1;
    }

    if (sheet.totals) {
      const tr = ws.getRow(r);
      sheet.columns.forEach((col, i) => {
        const cell = tr.getCell(i + 1);
        cell.value = sheet.totals![i] ?? null;
        if (col.numFmt && typeof sheet.totals![i] === 'number') cell.numFmt = col.numFmt;
        cell.font = { bold: true };
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF3F4F6' } };
        cell.border = { top: { style: 'medium', color: { argb: BRAND } } };
        cell.alignment = { horizontal: col.align ?? (typeof sheet.totals![i] === 'number' ? 'right' : 'left') };
      });
    }

    ws.views = [{ state: 'frozen', ySplit: headerIndex }];
    if (sheet.rows.length > 0) {
      ws.autoFilter = {
        from: { row: headerIndex, column: 1 },
        to: { row: headerIndex + sheet.rows.length, column: span },
      };
    }
  }

  const buffer = await wb.xlsx.writeBuffer();
  const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}