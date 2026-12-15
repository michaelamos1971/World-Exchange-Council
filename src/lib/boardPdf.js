import { jsPDF } from 'jspdf';

const margin = 38;
const footer = 35;
const lineHeight = 12;
const pad = 7;
const teal = '#225f5b';
const ink = '#203235';

function textForPdf(value) {
  return String(value ?? '').replace(/\r\n?/g, '\n').replace(/\t/g, '    ');
}

export function boardPdfFilename(title, event) {
  const slug = [event.title, event.date, title].join(' ').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 120).replace(/-$/, '');
  return (slug || 'council-event-report') + '.pdf';
}

export function createBoardPdf({ title, event, tables, orientation = 'landscape' }) {
  const pdf = new jsPDF({ orientation, unit: 'pt', format: 'letter', compress: true });
  pdf.setProperties({ title: title + ' - ' + event.title, author: 'World Exchange Council' });
  const width = pdf.internal.pageSize.getWidth();
  const height = pdf.internal.pageSize.getHeight();
  const bodyWidth = width - 2 * margin;
  let y;

  function header() {
    pdf.setFont('helvetica', 'bold').setFontSize(10).setTextColor(teal);
    pdf.text('WORLD EXCHANGE COUNCIL', margin, 37);
    pdf.setFontSize(23).setTextColor(ink).text(title, margin, 63);
    pdf.setFont('helvetica', 'normal').setFontSize(11);
    const summary = [event.title, event.date, event.time, event.location].filter(Boolean).join('  |  ');
    const lines = pdf.splitTextToSize(textForPdf(summary), bodyWidth);
    pdf.text(lines, margin, 83, { lineHeightFactor: 1.18 });
    y = 93 + lines.length * 13;
  }

  function pageBreak() {
    pdf.addPage();
    header();
  }

  header();
  for (const { heading, columns, rows, newPage } of tables) {
    let columnLeft = margin;
    const layout = columns.map(([label, fraction]) => {
      const column = { label, x: columnLeft, width: fraction * bodyWidth };
      columnLeft += column.width;
      return column;
    });

    function tableHeader() {
      if (heading) {
        pdf.setFont('helvetica', 'bold').setFontSize(13).setTextColor(ink);
        pdf.text(heading, margin, y + 12);
        y += 21;
      }
      pdf.setFillColor(teal).rect(margin, y, bodyWidth, 23, 'F');
      pdf.setFont('helvetica', 'bold').setFontSize(9).setTextColor('#ffffff');
      layout.forEach(({ label, x }) => pdf.text(label, x + pad, y + 15));
      y += 23;
    }

    if (newPage || y + 75 > height - footer) pageBreak();
    tableHeader();
    if (!rows.length) {
      pdf.setFont('helvetica', 'normal').setFontSize(10).setTextColor(ink);
      pdf.text('No entries recorded.', margin + pad, y + 16);
      y += 30;
    }

    rows.forEach((row, index) => {
      pdf.setFont('helvetica', 'normal').setFontSize(9);
      const cells = layout.map(({ width: columnWidth }, cell) =>
        pdf.splitTextToSize(textForPdf(row[cell]) || '-', columnWidth - 2 * pad));
      const totalLines = Math.max(...cells.map((cell) => cell.length), 1);
      for (let offset = 0; offset < totalLines;) {
        let linesFit = Math.floor((height - footer - y - 2 * pad) / lineHeight);
        if (linesFit < 1 || (offset === 0 && linesFit < totalLines && linesFit < 4)) {
          pageBreak();
          tableHeader();
          linesFit = Math.floor((height - footer - y - 2 * pad) / lineHeight);
        }
        if (linesFit < 1) throw new Error('The event heading is too long to fit in the PDF.');
        const count = Math.min(totalLines - offset, linesFit);
        const rowHeight = 2 * pad + count * lineHeight;
        if (index % 2 === 0) pdf.setFillColor('#edf4f1').rect(margin, y, bodyWidth, rowHeight, 'F');
        pdf.setFont('helvetica', 'normal').setFontSize(9).setTextColor(ink);
        cells.forEach((cell, column) => {
          cell.slice(offset, offset + count).forEach((line, lineIndex) => {
            pdf.text(line, layout[column].x + pad, y + pad + 9 + lineIndex * lineHeight);
          });
        });
        y += rowHeight;
        offset += count;
      }
    });
    y += 17;
  }

  const pages = pdf.getNumberOfPages();
  for (let page = 1; page <= pages; page += 1) {
    pdf.setPage(page);
    pdf.setDrawColor('#bbcfca').line(margin, height - 28, width - margin, height - 28);
    pdf.setFont('helvetica', 'normal').setFontSize(8).setTextColor(teal);
    pdf.text('World Exchange Council', margin, height - 15);
    pdf.text('Page ' + page + ' of ' + pages, width - margin, height - 15, { align: 'right' });
  }
  return pdf;
}
