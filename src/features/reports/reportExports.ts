import { BUSINESS_INFO } from '@/constants/business';
import { formatDateIN } from '@/utils/format';
import { exportTableToPdf } from '@/lib/pdf';
import { exportRowsToCsv, exportToExcel } from '@/lib/excel';

export interface ReportExportPayload {
  reportKey: string;
  reportTitle: string;
  dateRangeLabel: string;
  columns: string[];
  rows: Array<Array<string | number>>;
}

export function exportReportPdf(payload: ReportExportPayload): void {
  const generatedOn = formatDateIN(new Date());
  exportTableToPdf({
    title: payload.reportTitle,
    subtitle: `${BUSINESS_INFO.name} | Range: ${payload.dateRangeLabel} | Generated: ${generatedOn}`,
    columns: payload.columns,
    rows: payload.rows,
    filename: `aa-report-${payload.reportKey}-${new Date().toISOString().slice(0, 10)}.pdf`,
  });
}

export async function exportReportExcel(payload: ReportExportPayload): Promise<void> {
  const generatedOn = formatDateIN(new Date());
  const metaRows: Array<Array<string | number | boolean | null>> = [
    [BUSINESS_INFO.name, payload.reportTitle],
    [`Date Range: ${payload.dateRangeLabel}`, `Generated: ${generatedOn}`],
    [],
  ];
  await exportToExcel(
    `aa-report-${payload.reportKey}-${new Date().toISOString().slice(0, 10)}.xlsx`,
    payload.columns,
    [...metaRows, ...payload.rows],
  );
}

export function exportReportCsv(payload: ReportExportPayload): void {
  const records = payload.rows.map((row) => {
    const obj: Record<string, unknown> = {
      Business: BUSINESS_INFO.name,
      Report: payload.reportTitle,
      DateRange: payload.dateRangeLabel,
      GeneratedOn: formatDateIN(new Date()),
    };
    payload.columns.forEach((col, idx) => {
      obj[col] = row[idx] ?? '';
    });
    return obj;
  });

  exportRowsToCsv(
    `aa-report-${payload.reportKey}-${new Date().toISOString().slice(0, 10)}.csv`,
    records,
  );
}

