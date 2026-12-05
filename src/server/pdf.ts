import PDFDocument from 'pdfkit';
import type { Response } from 'express';
import type { BusinessProfile, ReportSummaryDTO } from '../shared/types.ts';
import { formatCurrency, formatDateDisplay } from '../lib/dates.ts';

export function streamFinancialReportPdf(
  res: Response,
  business: BusinessProfile,
  report: ReportSummaryDTO
): void {
  const doc = new PDFDocument({ size: 'A4', margin: 46, bufferPages: true });

  const safeBizSlug = business.name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 32) || 'business';
  const filename = `bizznest-report-${safeBizSlug}-${report.dateRange.startDate}.pdf`;

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);

  doc.pipe(res);

  const navy = '#0B1F3A';
  const emerald = '#059669';
  const slate = '#475569';
  const dark = '#0F172A';
  const border = '#CBD5E1';
  const lightBg = '#F8FAFC';
  const red = '#DC2626';

  const pageWidth = doc.page.width - 92;

  // Header band
  doc.rect(0, 0, doc.page.width, 96).fill(navy);
  doc
    .fillColor('#FFFFFF')
    .font('Helvetica-Bold')
    .fontSize(20)
    .text('BizzNest', 46, 28);
  doc
    .fillColor('#94A3B8')
    .font('Helvetica')
    .fontSize(9)
    .text('Smart Business Expense & Profit Tracker', 46, 52);

  doc
    .fillColor('#10B981')
    .font('Helvetica-Bold')
    .fontSize(10)
    .text('FINANCIAL STATEMENT', 46, 30, { width: pageWidth, align: 'right' });
  doc
    .fillColor('#E2E8F0')
    .font('Helvetica')
    .fontSize(9)
    .text(`Generated: ${report.generatedAt}`, 46, 48, { width: pageWidth, align: 'right' });
  if (report.isDemoMode) {
    doc
      .fillColor('#FCD34D')
      .font('Helvetica-Bold')
      .fontSize(8)
      .text('SAMPLE DEMO LEDGER', 46, 64, { width: pageWidth, align: 'right' });
  }

  // Business metadata block
  let y = 114;
  doc.fillColor(dark).font('Helvetica-Bold').fontSize(15).text(business.name, 46, y);
  y += 20;
  doc
    .fillColor(slate)
    .font('Helvetica')
    .fontSize(9.5)
    .text(
      `${business.businessType}  |  Owner: ${business.ownerName}  |  ${business.email}${business.phone ? `  |  ${business.phone}` : ''}`,
      46,
      y
    );
  y += 15;
  if (business.address) {
    doc.text(business.address, 46, y);
    y += 14;
  }

  const periodLabel = `${formatDateDisplay(report.dateRange.startDate, business.dateFormat)} to ${formatDateDisplay(report.dateRange.endDate, business.dateFormat)}`;
  doc
    .fillColor(navy)
    .font('Helvetica-Bold')
    .fontSize(10)
    .text(`Reporting Period (${report.reportType.toUpperCase()}): ${periodLabel}`, 46, y + 4);
  y += 28;

  // Financial Summary 4-column box
  const boxWidth = (pageWidth - 24) / 4;
  const summaryCards = [
    {
      label: 'TOTAL INCOME',
      value: formatCurrency(report.totals.totalIncome, business.currency, true),
      color: emerald,
    },
    {
      label: 'TOTAL EXPENSES',
      value: formatCurrency(report.totals.totalExpenses, business.currency, true),
      color: red,
    },
    {
      label: 'NET PROFIT',
      value: formatCurrency(report.totals.netProfit, business.currency, true),
      color: report.totals.netProfit >= 0 ? navy : red,
    },
    {
      label: 'EXPENSE RATIO',
      value: `${report.totals.expensePercentage.toFixed(1)}% (${report.totals.transactionCount} txns)`,
      color: dark,
    },
  ];

  summaryCards.forEach((card, idx) => {
    const x = 46 + idx * (boxWidth + 8);
    doc.roundedRect(x, y, boxWidth, 56, 4).fillAndStroke(lightBg, border);
    doc.fillColor(slate).font('Helvetica-Bold').fontSize(7.5).text(card.label, x + 10, y + 10, { width: boxWidth - 20 });
    doc.fillColor(card.color).font('Helvetica-Bold').fontSize(11).text(card.value, x + 10, y + 26, { width: boxWidth - 20 });
  });
  y += 74;

  const ensureSpace = (needed: number) => {
    if (y + needed > doc.page.height - 60) {
      doc.addPage();
      y = 50;
    }
  };

  // Income Breakdown Section
  const drawBreakdownTable = (
    title: string,
    items: Array<{ categoryName: string; count: number; percentage: number; total: number }>,
    accentColor: string
  ) => {
    ensureSpace(80);
    doc.fillColor(navy).font('Helvetica-Bold').fontSize(12).text(title, 46, y);
    y += 18;

    if (items.length === 0) {
      doc.fillColor(slate).font('Helvetica').fontSize(9.5).text('No settled transactions recorded in this period.', 46, y);
      y += 24;
      return;
    }

    // Table header
    doc.rect(46, y, pageWidth, 22).fill('#F1F5F9');
    doc.fillColor(slate).font('Helvetica-Bold').fontSize(8.5);
    doc.text('CATEGORY', 54, y + 7, { width: 220 });
    doc.text('ENTRIES', 280, y + 7, { width: 60, align: 'right' });
    doc.text('SHARE', 350, y + 7, { width: 65, align: 'right' });
    doc.text('AMOUNT', 425, y + 7, { width: pageWidth - 387, align: 'right' });
    y += 22;

    for (const item of items) {
      ensureSpace(24);
      doc.moveTo(46, y + 21).lineTo(46 + pageWidth, y + 21).strokeColor('#E2E8F0').lineWidth(0.5).stroke();
      doc.fillColor(dark).font('Helvetica').fontSize(9).text(item.categoryName, 54, y + 6, { width: 220 });
      doc.fillColor(slate).text(String(item.count), 280, y + 6, { width: 60, align: 'right' });
      doc.text(`${item.percentage.toFixed(1)}%`, 350, y + 6, { width: 65, align: 'right' });
      doc
        .fillColor(accentColor)
        .font('Helvetica-Bold')
        .text(formatCurrency(item.total, business.currency, true), 425, y + 6, {
          width: pageWidth - 387,
          align: 'right',
        });
      y += 22;
    }
    y += 16;
  };

  drawBreakdownTable('Income Breakdown by Category', report.incomeBreakdown, emerald);
  drawBreakdownTable('Expense Breakdown by Category', report.expenseBreakdown, red);

  // Recent Transactions ledger (up to 40 entries for clean PDF length)
  ensureSpace(90);
  doc.fillColor(navy).font('Helvetica-Bold').fontSize(12).text('Transaction Ledger', 46, y);
  y += 18;

  if (report.transactions.length === 0) {
    doc.fillColor(slate).font('Helvetica').fontSize(9.5).text('No transactions found for the selected reporting period.', 46, y);
  } else {
    doc.rect(46, y, pageWidth, 22).fill('#F1F5F9');
    doc.fillColor(slate).font('Helvetica-Bold').fontSize(8);
    doc.text('DATE', 52, y + 7, { width: 66 });
    doc.text('DESCRIPTION', 120, y + 7, { width: 155 });
    doc.text('CATEGORY', 278, y + 7, { width: 82 });
    doc.text('METHOD', 362, y + 7, { width: 62 });
    doc.text('AMOUNT', 426, y + 7, { width: pageWidth - 386, align: 'right' });
    y += 22;

    const rowsToRender = report.transactions.slice(0, 50);
    for (const tx of rowsToRender) {
      ensureSpace(22);
      doc.moveTo(46, y + 20).lineTo(46 + pageWidth, y + 20).strokeColor('#E2E8F0').lineWidth(0.5).stroke();
      doc.fillColor(slate).font('Helvetica').fontSize(8.2);
      doc.text(formatDateDisplay(tx.transactionDate, business.dateFormat), 52, y + 5, { width: 66 });
      const descText =
        tx.entryStatus !== 'settled'
          ? `${tx.description} [${tx.entryStatus.replace('_', ' ')}]`
          : tx.description;
      doc.fillColor(dark).text(descText.slice(0, 42), 120, y + 5, { width: 155 });
      doc.fillColor(slate).text(tx.categoryName.slice(0, 18), 278, y + 5, { width: 82 });
      doc.text(tx.paymentMethod, 362, y + 5, { width: 62 });
      const sign = tx.type === 'income' ? '+' : '-';
      doc
        .fillColor(tx.entryStatus !== 'settled' ? slate : tx.type === 'income' ? emerald : red)
        .font('Helvetica-Bold')
        .text(`${sign}${formatCurrency(tx.amount, business.currency, true)}`, 426, y + 5, {
          width: pageWidth - 386,
          align: 'right',
        });
      y += 21;
    }

    if (report.transactions.length > 50) {
      ensureSpace(20);
      doc
        .fillColor(slate)
        .font('Helvetica-Oblique')
        .fontSize(8.5)
        .text(`Showing first 50 of ${report.transactions.length} transactions. Export CSV for the complete ledger.`, 46, y + 6);
    }
  }

  // Footer across all pages
  const range = doc.bufferedPageRange();
  for (let i = range.start; i < range.start + range.count; i++) {
    doc.switchToPage(i);
    doc
      .fillColor('#94A3B8')
      .font('Helvetica')
      .fontSize(8)
      .text(
        `BizzNest Financial Report  •  ${business.name}  •  Page ${i + 1} of ${range.count}`,
        46,
        doc.page.height - 34,
        { width: pageWidth, align: 'center' }
      );
  }

  doc.end();
}
