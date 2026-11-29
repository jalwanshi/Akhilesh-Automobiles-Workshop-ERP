import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';

export interface PdfTableConfig {
  title: string;
  subtitle?: string;
  columns: string[];
  rows: Array<Array<string | number>>;
  filename: string;
}

/**
 * Generates an ink-efficient, white-background PDF with Akhilesh Automobiles header.
 */
export function exportTableToPdf(config: PdfTableConfig): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });

  doc.setFillColor(245, 196, 0); // #F5C400 Brand Yellow accent bar
  doc.rect(0, 0, 210, 4, 'F');

  doc.setTextColor(23, 23, 23); // #171717
  doc.setFontSize(16);
  doc.text('AKHILESH AUTOMOBILES', 14, 15);

  doc.setFontSize(11);
  doc.text(config.title, 14, 22);

  if (config.subtitle) {
    doc.setFontSize(9);
    doc.setTextColor(115, 115, 115);
    doc.text(config.subtitle, 14, 27);
  }

  autoTable(doc, {
    startY: config.subtitle ? 32 : 27,
    head: [config.columns],
    body: config.rows,
    styles: { fontSize: 9, textColor: [23, 23, 23] },
    headStyles: { fillColor: [23, 23, 23], textColor: [255, 255, 255] },
    alternateRowStyles: { fillColor: [248, 249, 250] },
  });

  doc.save(config.filename);
}

