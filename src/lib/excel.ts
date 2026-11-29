import Papa from 'papaparse';
import writeXlsxFile from 'write-excel-file';
import readXlsxFile from 'read-excel-file';

export function exportRowsToCsv(filename: string, rows: Array<Record<string, unknown>>): void {
  const csv = Papa.unparse(rows);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export async function exportToExcel(
  filename: string,
  headers: string[],
  rows: Array<Array<string | number | boolean | null>>,
): Promise<void> {
  const data = [
    headers.map((h) => ({ value: h, fontWeight: 'bold' as const })),
    ...rows.map((row) => row.map((cell) => ({ value: cell ?? '' }))),
  ];

  await writeXlsxFile(data, { fileName: filename });
}

export async function parseExcelFile(file: File): Promise<Array<Array<string | number | boolean | Date | null>>> {
  const rows = await readXlsxFile(file);
  return rows as Array<Array<string | number | boolean | Date | null>>;
}

