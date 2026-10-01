// Type re-exports for consumer typings without loading heavy implementations
export type { PDFExportOptions } from './export/pdfGenerator';
export type { ImageExportOptions } from './export/imageGenerator';

// Lazy loader wrappers for direct export invocation
export const generatePDF = async (options: any) => {
  const mod = await import('./export/pdfGenerator');
  return mod.generatePDF(options);
};

export const generateExcel = async (options: any) => {
  const mod = await import('./export/excelGenerator');
  return mod.generateExcel(options);
};

export const generateImage = async (options: any) => {
  const mod = await import('./export/imageGenerator');
  return mod.generateImage(options);
};

export const generateSVG = async (options: any) => {
  const mod = await import('./export/svgGenerator');
  return mod.generateSVG(options);
};

export const generateAnalyticalJSON = async (options: any) => {
  const mod = await import('./export/jsonGenerator');
  return mod.generateAnalyticalJSON(options);
};

export const generateHTMLReport = async (options: any) => {
  const mod = await import('./export/htmlGenerator');
  return mod.generateHTMLReport(options);
};

// Structured facade for the ExportModal with on-demand dynamic chunk imports
export const processExport = async (format: string, options: any) => {
  try {
    switch (format) {
      case 'PDF': {
        const { generatePDF } = await import('./export/pdfGenerator');
        await generatePDF(options);
        break;
      }
      case 'Excel': {
        const { generateExcel } = await import('./export/excelGenerator');
        const excelBlob = await generateExcel(options);
        const excelLink = document.createElement('a');
        excelLink.href = URL.createObjectURL(excelBlob);
        excelLink.download = `${options.filename}.xlsx`;
        excelLink.click();
        break;
      }
      case 'PNG':
      case 'JPEG': {
        const { generateImage } = await import('./export/imageGenerator');
        const imageOptions = { ...options, format, elementId: options.elementId || 'dashboard-main-content' };
        await generateImage(imageOptions);
        break;
      }
      case 'SVG': {
        const { generateSVG } = await import('./export/svgGenerator');
        await generateSVG({
          elementId: options.elementId || 'dashboard-main-content',
          filename: options.filename,
        });
        break;
      }
      case 'CSV': {
        const { exportToCSV: csvExport } = await import('./export/csvGenerator');
        csvExport(options.data, options.filename);
        break;
      }
      case 'JSON': {
        const { generateAnalyticalJSON } = await import('./export/jsonGenerator');
        generateAnalyticalJSON({
          filename: options.filename,
          projectName: options.projectName,
          userName: options.userName,
          data: options.data,
          columns: options.columns,
          stats: options.stats,
          insights: options.stats?.insights,
          chartConfigs: options.chartElements,
        });
        break;
      }
      case 'HTML': {
        const { generateHTMLReport } = await import('./export/htmlGenerator');
        generateHTMLReport({
          filename: options.filename,
          projectName: options.projectName,
          userName: options.userName,
          branding: options.branding,
          data: options.data,
          columns: options.columns,
          stats: options.stats,
          insights: options.stats?.insights,
        });
        break;
      }
      case 'Print':
        window.print();
        break;
      default:
        throw new Error(`Unsupported export format: ${format}`);
    }
  } catch (error) {
    console.error(`Export failed for format ${format}:`, error);
    throw error;
  }
};
