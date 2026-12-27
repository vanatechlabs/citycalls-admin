// Every Excel file made in the admin panel: a navy title band, a line with
// what's inside, a green header row that stays on screen while scrolling,
// striped rows, coloured status cells, filters and print setup. The API's own
// exports look the same (backend src/lib/xlsxBuilder.ts) — keep them in step.
// exceljs is loaded only when someone exports.
const NAVY = 'FF233D4D';
const GREEN = 'FF3E8914';
const TINT = 'FFEAF4E2';
const STRIPE = 'FFF6FAF2';
const LINE = 'FFD5DEE3';
const INK = 'FF1F2937';
const FONT = 'Calibri';

export type ExcelCell = string | number | Date | null | undefined;
/** Cell text → [background, text], both RRGGBB. */
export type ExcelColors = Record<string, [string, string]>;

export interface ExcelColumn<Row> {
  header: string;
  value: (row: Row, index: number) => ExcelCell;
  /** Characters; left out = fitted to the content. */
  width?: number;
  align?: 'left' | 'center' | 'right';
  /** Long text: wraps onto more lines instead of running off. */
  wrap?: boolean;
  colors?: ExcelColors;
  /** Number format, e.g. '"₹"#,##0'. */
  format?: string;
}

interface ExcelOptions<Row> {
  fileName: string;
  title: string;
  /** Second line, e.g. the filters used. */
  subtitle?: string;
  columns: ExcelColumn<Row>[];
  rows: Row[];
}

/** Excel dates have no timezone: shift so the cell reads as local time. */
export function excelDate(value?: string | Date | null): Date | null {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
}

export const excelPhone = (phone?: string) => (phone ? `+91 ${phone}` : '');

const MIN_WIDTH = 9;
const MAX_WIDTH = 46;
const ROW_HEIGHT = 19;

function cellLength(value: ExcelCell) {
  if (value === null || value === undefined) return 0;
  if (value instanceof Date) return 20;
  return Math.max(...String(value).split('\n').map((line) => line.length));
}

// A cell can hold 32,767 characters at most.
const fit = (value: ExcelCell) => (typeof value === 'string' && value.length > 32_000 ? `${value.slice(0, 32_000)}…` : value ?? null);

const solid = (argb: string) => ({ type: 'pattern' as const, pattern: 'solid' as const, fgColor: { argb } });

export async function buildExcel<Row>({ title, subtitle, columns, rows }: Omit<ExcelOptions<Row>, 'fileName'>): Promise<ArrayBuffer> {
  const { default: ExcelJS } = await import('exceljs');
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'CityCalls';
  workbook.created = new Date();
  const HEADER_ROW = 3;
  const sheet = workbook.addWorksheet(title.replace(/[\\/*?:[\]]/g, ' ').slice(0, 31), {
    properties: { tabColor: { argb: GREEN }, defaultRowHeight: ROW_HEIGHT },
    views: [{ state: 'frozen', ySplit: HEADER_ROW, showGridLines: false }],
    pageSetup: {
      orientation: 'landscape', paperSize: 9, fitToPage: true, fitToWidth: 1, fitToHeight: 0, printTitlesRow: `${HEADER_ROW}:${HEADER_ROW}`,
      margins: { left: 0.3, right: 0.3, top: 0.4, bottom: 0.5, header: 0.2, footer: 0.2 },
    },
    headerFooter: { oddFooter: '&LCityCalls&RPage &P of &N' },
  });

  const cells = rows.map((row, r) => columns.map((column) => fit(column.value(row, r))));
  const widths = columns.map((column, i) => {
    const longest = cells.reduce((max, row) => Math.max(max, cellLength(row[i])), 0);
    return column.width ?? Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, column.header.length + 5, longest + 3));
  });
  widths.forEach((width, i) => { sheet.getColumn(i + 1).width = width; });

  // Title + info. The bands run the full width; the text sits in the first
  // cell unmerged, so sorting and column resizing keep working.
  const titleRow = sheet.getRow(1);
  titleRow.height = 30;
  titleRow.getCell(1).value = `CityCalls  |  ${title}`;
  const infoRow = sheet.getRow(2);
  infoRow.height = 20;
  const exported = new Date().toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' });
  infoRow.getCell(1).value = [`${rows.length} record${rows.length === 1 ? '' : 's'}`, subtitle, `Exported ${exported}`].filter(Boolean).join('   •   ');
  for (let i = 1; i <= columns.length; i++) {
    Object.assign(titleRow.getCell(i), { fill: solid(NAVY), font: { name: FONT, size: 15, bold: true, color: { argb: 'FFFFFFFF' } }, alignment: { vertical: 'middle' } });
    Object.assign(infoRow.getCell(i), { fill: solid(TINT), font: { name: FONT, size: 10, italic: true, color: { argb: NAVY } }, alignment: { vertical: 'middle' } });
  }

  const line = { style: 'thin' as const, color: { argb: LINE } };
  const header = sheet.getRow(HEADER_ROW);
  header.height = 25;
  columns.forEach((column, i) => {
    const cell = header.getCell(i + 1);
    cell.value = column.header;
    cell.font = { name: FONT, size: 11, bold: true, color: { argb: 'FFFFFFFF' } };
    cell.fill = solid(GREEN);
    cell.alignment = { vertical: 'middle', horizontal: column.align ?? 'left' };
    cell.border = { top: line, left: line, right: line, bottom: { style: 'medium', color: { argb: NAVY } } };
  });

  cells.forEach((values, r) => {
    const row = sheet.getRow(HEADER_ROW + 1 + r);
    let lines = 1;
    columns.forEach((column, i) => {
      const cell = row.getCell(i + 1);
      const value = values[i];
      cell.value = value;
      if (value instanceof Date) cell.numFmt = column.format ?? 'dd mmm yyyy, hh:mm AM/PM';
      else if (column.format && typeof value === 'number') cell.numFmt = column.format;
      const pill = typeof value === 'string' ? column.colors?.[value] : undefined;
      cell.font = { name: FONT, size: 10.5, bold: Boolean(pill), color: { argb: pill ? `FF${pill[1]}` : INK } };
      if (pill || r % 2 === 1) cell.fill = solid(pill ? `FF${pill[0]}` : STRIPE);
      cell.alignment = { vertical: 'middle', horizontal: column.align ?? (typeof value === 'number' ? 'right' : 'left'), wrapText: Boolean(column.wrap) };
      cell.border = { top: line, left: line, right: line, bottom: line };
      if (column.wrap && typeof value === 'string') {
        lines = Math.max(lines, value.split('\n').reduce((sum, part) => sum + Math.max(1, Math.ceil(part.length / (widths[i] - 2))), 0));
      }
    });
    row.height = lines === 1 ? ROW_HEIGHT : Math.min(150, lines * 14.5 + 6);
  });

  if (columns.length) sheet.autoFilter = { from: { row: HEADER_ROW, column: 1 }, to: { row: HEADER_ROW + Math.max(rows.length, 1), column: columns.length } };
  return workbook.xlsx.writeBuffer() as Promise<ArrayBuffer>;
}

export async function downloadExcel<Row>({ fileName, ...options }: ExcelOptions<Row>) {
  const buffer = await buildExcel(options);
  const url = URL.createObjectURL(new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName.endsWith('.xlsx') ? fileName : `${fileName}.xlsx`;
  link.click();
  URL.revokeObjectURL(url);
}
