/**
 * Vector SVG Exporter for Aveniq DataViz
 * Extracts pure vector SVG graphics from charts and containers
 */

export interface SVGExportOptions {
  elementId?: string;
  filename?: string;
  title?: string;
}

export async function generateSVG(options: SVGExportOptions = {}): Promise<void> {
  const { elementId = 'dashboard-main-content', filename = `aveniq-vector-${Date.now()}` } = options;

  const targetElement = document.getElementById(elementId) || document.querySelector('.recharts-responsive-container') || document.querySelector('svg');
  if (!targetElement) {
    throw new Error('No SVG element or chart found to export.');
  }

  // Find all SVG elements inside the target container
  const svgElements = targetElement.tagName.toLowerCase() === 'svg'
    ? [targetElement as unknown as SVGSVGElement]
    : Array.from(targetElement.querySelectorAll('svg'));

  if (svgElements.length === 0) {
    throw new Error('No vector SVG graphics found within the selected container.');
  }

  let finalSvgString = '';

  if (svgElements.length === 1) {
    // Single chart SVG export with inlined styles
    finalSvgString = serializeSvgWithStyles(svgElements[0]);
  } else {
    // Multi-chart composite SVG artboard
    let totalHeight = 40;
    let maxWidth = 800;
    const serializedSvgs: { content: string; width: number; height: number; y: number }[] = [];

    svgElements.forEach((svg) => {
      const rect = svg.getBoundingClientRect();
      const w = Math.max(rect.width, 600);
      const h = Math.max(rect.height, 350);
      maxWidth = Math.max(maxWidth, w);
      serializedSvgs.push({
        content: serializeSvgWithStyles(svg),
        width: w,
        height: h,
        y: totalHeight,
      });
      totalHeight += h + 40;
    });

    finalSvgString = `
<svg xmlns="http://www.w3.org/2000/svg" width="${maxWidth + 80}" height="${totalHeight + 40}" viewBox="0 0 ${maxWidth + 80} ${totalHeight + 40}">
  <defs>
    <style>
      text { font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; }
    </style>
  </defs>
  <rect width="100%" height="100%" fill="#0a0d14" />
  <text x="40" y="32" fill="#3b82f6" font-size="18" font-weight="700">Aveniq DataViz Enterprise Vector Export</text>
  ${serializedSvgs
    .map(
      (item) =>
        `<g transform="translate(40, ${item.y})">
          ${item.content.replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '')}
        </g>`
    )
    .join('\n')}
</svg>`;
  }

  const blob = new Blob([finalSvgString], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${filename}.svg`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

function serializeSvgWithStyles(svg: SVGSVGElement): string {
  const clone = svg.cloneNode(true) as SVGSVGElement;
  
  // Ensure xmlns is present
  clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  clone.setAttribute('xmlns:xlink', 'http://www.w3.org/1999/xlink');

  // Inline font & background style
  const styleEl = document.createElement('style');
  styleEl.textContent = `
    text { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; }
    .recharts-cartesian-axis-tick text { fill: #94a3b8; font-size: 12px; }
    .recharts-cartesian-grid line { stroke: rgba(255, 255, 255, 0.08); }
    .recharts-legend-item-text { color: #cbd5e1 !important; }
  `;
  clone.insertBefore(styleEl, clone.firstChild);

  return new XMLSerializer().serializeToString(clone);
}
