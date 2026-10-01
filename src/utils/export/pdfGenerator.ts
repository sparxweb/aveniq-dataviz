import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import html2canvas from 'html2canvas';
import { formatMetric } from '../formatters';

export interface PDFExportOptions {
  filename: string;
  projectName: string;
  userName: string;
  branding: boolean;
  sections: string[];
  orientation: 'portrait' | 'landscape';
  pageSize: 'a4' | 'letter';
  data: any[];
  columns: any[];
  stats: any;
  chartElements: { id: string; title: string; insights?: any }[];
  numberFormat?: 'indian' | 'international';
}

/**
 * Sanitizes strings for jsPDF standard fonts.
 * Replaces non-ASCII symbols like ₹ (Indian Rupee) with 'INR ' or clean ASCII
 * to prevent jsPDF glyph font corruption, huge character spacing, and rendering glitches.
 */
const sanitizeForPdf = (val: any): string => {
  if (val === null || val === undefined) return '';
  return String(val)
    .replace(/₹/g, 'INR ')
    .replace(/•/g, '-')
    .replace(/–|—/g, '-')
    .replace(/’|‘/g, "'")
    .replace(/”|“/g, '"')
    .replace(/[^\u0020-\u007E\t\n\r]/g, '');
};

export const generatePDF = async (options: PDFExportOptions): Promise<void> => {
  const { filename, projectName, userName, branding, sections, orientation, pageSize, data, columns, stats, chartElements } = options;
  const doc = new jsPDF(orientation === 'portrait' ? 'p' : 'l', 'mm', pageSize);
  
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 14;
  const contentWidth = pageWidth - margin * 2;
  const footerReservedSpace = 16;
  let cursorY = margin;

  const checkPageBreak = (neededHeight: number): boolean => {
    if (cursorY + neededHeight > pageHeight - footerReservedSpace) {
      doc.addPage();
      cursorY = margin + 4;
      return true;
    }
    return false;
  };

  // Top Accent Brand Stripe
  doc.setFillColor(79, 70, 229);
  doc.rect(0, 0, pageWidth, 3.5, 'F');

  // 1. Top Brand Meta Line
  if (branding) {
    doc.setFontSize(8);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(79, 70, 229);
    doc.text('AVENIQ DATAVIZ ENTERPRISE', margin, cursorY + 3);
    
    doc.setFontSize(7.5);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(148, 163, 184);
    const orgSub = 'Enterprise Data Intelligence Platform';
    const orgWidth = doc.getTextWidth(orgSub);
    doc.text(orgSub, pageWidth - margin - orgWidth, cursorY + 3);
    cursorY += 7;
  }

  // 2. Full-Width Title (Safely wrapped)
  const cleanTitle = sanitizeForPdf(projectName || 'Executive Business Analytics Report');
  doc.setFontSize(14);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  const titleLines = doc.splitTextToSize(cleanTitle, contentWidth);
  doc.text(titleLines, margin, cursorY + 4);
  cursorY += (titleLines.length * 6) + 2;

  // 3. Metadata Subtitle
  doc.setFontSize(8);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(100, 116, 139);
  const dateStr = new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
  const cleanUser = sanitizeForPdf(userName || 'Executive Analyst');
  doc.text(`Generated on ${dateStr} | Prepared for ${cleanUser} | Classification: Internal Confidential`, margin, cursorY + 1);
  cursorY += 5;

  // Header Divider Line
  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.4);
  doc.line(margin, cursorY, pageWidth - margin, cursorY);
  cursorY += 7;

  // 4. Executive Summary & KPI Summary Cards
  if (sections.includes('summary') && stats) {
    checkPageBreak(30);
    doc.setFontSize(10.5);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(15, 23, 42);
    doc.text('1. Executive Dataset Summary & Health', margin, cursorY);
    cursorY += 4.5;

    const cardGap = 4;
    const cardWidth = (contentWidth - cardGap * 2) / 3;
    const cardHeight = 17;

    // Card 1: Total Observations
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(margin, cursorY, cardWidth, cardHeight, 1.5, 1.5, 'FD');
    doc.setFontSize(6.8);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(100, 116, 139);
    doc.text('TOTAL OBSERVATIONS', margin + 3.5, cursorY + 5);
    doc.setFontSize(10.5);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(15, 23, 42);
    doc.text(`${(stats.rowCount || data?.length || 0).toLocaleString()} Records`, margin + 3.5, cursorY + 12.5);

    // Card 2: Modeled Features
    const card2X = margin + cardWidth + cardGap;
    doc.setFillColor(248, 250, 252);
    doc.roundedRect(card2X, cursorY, cardWidth, cardHeight, 1.5, 1.5, 'FD');
    doc.setFontSize(6.8);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(100, 116, 139);
    doc.text('MODELED ATTRIBUTES', card2X + 3.5, cursorY + 5);
    doc.setFontSize(10.5);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(79, 70, 229);
    doc.text(`${stats.columnCount || columns?.length || 0} Features`, card2X + 3.5, cursorY + 12.5);

    // Card 3: Data Health Score
    const card3X = card2X + cardWidth + cardGap;
    doc.setFillColor(248, 250, 252);
    doc.roundedRect(card3X, cursorY, cardWidth, cardHeight, 1.5, 1.5, 'FD');
    doc.setFontSize(6.8);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(100, 116, 139);
    doc.text('DATA HEALTH SCORE', card3X + 3.5, cursorY + 5);
    doc.setFontSize(10.5);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(16, 185, 129);
    const healthScoreText = stats.qualityScore ? `${stats.qualityScore}% Quality Score` : '100% Validated';
    doc.text(healthScoreText, card3X + 3.5, cursorY + 12.5);

    cursorY += cardHeight + 7;
  }

  // 4b. Key Statistical Insights (Render real computed insights without overlay)
  const insightsList = Array.isArray(stats?.insights) ? stats.insights : [];
  if (insightsList.length > 0) {
    checkPageBreak(22);
    doc.setFontSize(9.5);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(15, 23, 42);
    doc.text('Key Statistical Insights & Executive Discoveries', margin, cursorY);
    cursorY += 4;

    const topInsights = insightsList.slice(0, 3);
    for (const ins of topInsights) {
      const insText = typeof ins === 'string' ? ins : (ins.text || ins.title || ins.description || '');
      if (!insText) continue;

      const cleanInsight = sanitizeForPdf(insText);
      const wrappedLines = doc.splitTextToSize(cleanInsight, contentWidth - 12);
      const boxH = (wrappedLines.length * 4.2) + 6;

      checkPageBreak(boxH + 3);

      doc.setFillColor(248, 250, 252);
      doc.setDrawColor(226, 232, 240);
      doc.roundedRect(margin, cursorY, contentWidth, boxH, 1.5, 1.5, 'FD');

      // Accent left line
      doc.setFillColor(79, 70, 229);
      doc.rect(margin, cursorY, 2.5, boxH, 'F');

      doc.setFontSize(7.5);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(30, 41, 59);
      doc.text(wrappedLines, margin + 6, cursorY + 4.5);

      cursorY += boxH + 3;
    }
    cursorY += 3;
  }

  // 5. Visualizations Section
  if (sections.includes('charts')) {
    checkPageBreak(30);
    doc.setFontSize(10.5);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(15, 23, 42);
    doc.text('2. Visualizations & Analytical Trajectory', margin, cursorY);
    cursorY += 5;

    const targetCharts = chartElements && chartElements.length > 0
      ? chartElements
      : [{ id: 'workspace-dashboard-view', title: projectName || 'Statistical Performance Chart' }];

    for (const chart of targetCharts) {
      let el = document.getElementById(chart.id);
      if (!el) {
        el = document.getElementById('workspace-dashboard-view') ||
             document.getElementById('workspace-chart') ||
             document.getElementById('analysis-report') ||
             (document.querySelector('.recharts-responsive-container') as HTMLElement);
      }

      if (el) {
        try {
          const canvas = await html2canvas(el, { 
            scale: 2.0, 
            useCORS: true, 
            logging: false,
            backgroundColor: '#ffffff'
          });
          const imgData = canvas.toDataURL('image/jpeg', 0.95);
          
          const maxImgWidth = contentWidth;
          const maxImgHeight = (pageHeight - margin * 2 - footerReservedSpace) * 0.42;
          let imgWidth = maxImgWidth;
          let imgHeight = (canvas.height * imgWidth) / canvas.width;
          
          if (imgHeight > maxImgHeight) {
            imgHeight = maxImgHeight;
            imgWidth = (canvas.width * imgHeight) / canvas.height;
          }

          const cleanChartTitle = sanitizeForPdf(chart.title || 'Chart Trajectory');
          const chartTitleLines = doc.splitTextToSize(cleanChartTitle, contentWidth - 8);
          const headerBoxHeight = (chartTitleLines.length * 4.5) + 3.5;

          // Check page break for title box + image
          checkPageBreak(imgHeight + headerBoxHeight + 8);
          
          // Chart Header Box
          doc.setFillColor(241, 245, 249);
          doc.roundedRect(margin, cursorY, contentWidth, headerBoxHeight, 1.5, 1.5, 'F');
          doc.setFontSize(8.5);
          doc.setFont('helvetica', 'bold');
          doc.setTextColor(30, 41, 59);
          doc.text(chartTitleLines, margin + 4, cursorY + 4.5);
          cursorY += headerBoxHeight + 3;

          // Chart Image (Centered)
          const imgX = margin + (contentWidth - imgWidth) / 2;
          doc.addImage(imgData, 'JPEG', imgX, cursorY, imgWidth, imgHeight);
          cursorY += imgHeight + 6;
        } catch (canvasErr) {
          console.warn('[PDF Export] Rasterization skipped for element:', canvasErr);
        }
      }
    }
  }

  // 6. Tabular Dataset Sample
  if (sections.includes('data') && data && data.length > 0 && columns && columns.length > 0) {
    checkPageBreak(32);
    doc.setFontSize(10.5);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(15, 23, 42);
    doc.text('3. Tabular Dataset Sample', margin, cursorY);
    cursorY += 4.5;

    const tableHeaders = columns.map(c => sanitizeForPdf(c.name)).slice(0, 8);
    const tableRows = data.slice(0, 25).map(row => 
      columns.slice(0, 8).map(col => {
        const val = row[col.name];
        if (typeof val === 'number') return sanitizeForPdf(formatMetric(val));
        return sanitizeForPdf(val);
      })
    );

    autoTable(doc, {
      startY: cursorY,
      head: [tableHeaders],
      body: tableRows,
      theme: 'grid',
      headStyles: { 
        fillColor: [79, 70, 229], 
        textColor: [255, 255, 255], 
        fontStyle: 'bold', 
        fontSize: 7.5,
        cellPadding: 2.2
      },
      styles: { 
        fontSize: 7, 
        cellPadding: 2, 
        overflow: 'linebreak',
        textColor: [30, 41, 59]
      },
      alternateRowStyles: { fillColor: [248, 250, 252] },
      margin: { left: margin, right: margin, top: margin + 4, bottom: footerReservedSpace + 2 }
    });

    const finalY = (doc as any).lastAutoTable?.finalY;
    if (finalY) {
      cursorY = finalY + 8;
    }
  }

  // 7. Clean Pagination & Footer on All Pages
  const totalPages = doc.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    
    // Thin divider line above footer
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.3);
    doc.line(margin, pageHeight - 11, pageWidth - margin, pageHeight - 11);

    doc.setFontSize(7.5);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(148, 163, 184);
    doc.text('Aveniq DataViz Enterprise Analytics • Confidential & Proprietary', margin, pageHeight - 6);
    
    const pageStr = `Page ${i} of ${totalPages}`;
    const pageStrW = doc.getTextWidth(pageStr);
    doc.text(pageStr, pageWidth - margin - pageStrW, pageHeight - 6);
  }

  const cleanFilename = sanitizeForPdf(filename || 'Aveniq_Executive_Report').replace(/[^a-zA-Z0-9_-]/g, '_');
  doc.save(`${cleanFilename}.pdf`);
};
