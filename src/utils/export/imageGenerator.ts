import html2canvas from 'html2canvas';

export interface ImageExportOptions {
  elementId?: string;
  filename: string;
  format: 'PNG' | 'JPEG' | 'SVG';
  quality?: 'standard' | 'hd' | '4k';
}

export const generateImage = async (options: ImageExportOptions): Promise<void> => {
  const { elementId, filename, format, quality } = options;
  
  // 1. Hierarchical element detection: prioritize full dashboard/canvas with key insights
  let element: HTMLElement | null = null;
  
  // If specific element requested, find it first
  if (elementId) {
    element = document.getElementById(elementId);
  }

  // If in WorkspaceModal or target was bare chart, upgrade to complete dashboard canvas with insights
  const workspaceView = document.getElementById('workspace-dashboard-view');
  if (workspaceView && (!element || element.id === 'workspace-chart')) {
    element = workspaceView;
  }

  // If on Analysis Studio page, capture full studio with KPIs and insights
  if (!element) {
    const analysisReport = document.getElementById('analysis-report');
    if (analysisReport) {
      element = analysisReport;
    }
  }

  // If on Compare page
  if (!element) {
    const compareReport = document.getElementById('compare-report');
    if (compareReport) {
      element = compareReport;
    }
  }

  // Fallbacks
  if (!element) {
    element = document.getElementById('dashboard-main-content') ||
      document.getElementById('workspace-chart') ||
      (document.querySelector('.recharts-responsive-container') as HTMLElement) ||
      (document.querySelector('main') as HTMLElement) ||
      document.body;
  }

  if (!element) {
    throw new Error('No exportable dashboard or chart element found on the active screen.');
  }

  // Enhanced scaling for razor-sharp text and graphics
  let scale = 2.0;
  if (quality === 'standard') scale = 1.75;
  if (quality === 'hd') scale = 2.25;
  if (quality === '4k') scale = 3.0;

  // Render with html2canvas ensuring full scroll height & unclipped insights
  const canvas = await html2canvas(element, { 
    scale,
    useCORS: true,
    logging: false,
    backgroundColor: '#ffffff',
    windowWidth: element.scrollWidth || window.innerWidth,
    windowHeight: element.scrollHeight || window.innerHeight,
    onclone: (_clonedDoc, clonedElement) => {
      // Ensure all overflow is visible so the entire dashboard and key insights are captured
      clonedElement.style.overflow = 'visible';
      clonedElement.style.maxHeight = 'none';
      clonedElement.style.height = 'auto';

      // Expand any internal scroll containers
      const scrollables = clonedElement.querySelectorAll('*');
      scrollables.forEach((el: any) => {
        if (el.style && (el.style.overflowY === 'auto' || el.style.overflowY === 'scroll')) {
          el.style.overflowY = 'visible';
          el.style.maxHeight = 'none';
          el.style.height = 'auto';
        }
      });

      // Hide interactive UI controls that shouldn't appear on exported graphics
      const ignoreElems = clonedElement.querySelectorAll('[data-html2canvas-ignore], .closeBtn, [title="Close"]');
      ignoreElems.forEach((el: any) => {
        el.style.display = 'none';
      });
    }
  });

  const mimeType = format === 'JPEG' ? 'image/jpeg' : 'image/png';
  const imgData = canvas.toDataURL(mimeType, 0.95);

  const cleanFilename = (filename || 'Aveniq_Dashboard_Export')
    .replace(/[^a-zA-Z0-9_-]/g, '_');

  const link = document.createElement('a');
  link.download = `${cleanFilename}.${format.toLowerCase()}`;
  link.href = imgData;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
};
