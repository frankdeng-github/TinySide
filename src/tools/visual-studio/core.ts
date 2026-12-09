export interface ChartDatum {
  label: string;
  value: number;
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function parseChartData(raw: string): ChartDatum[] {
  return raw
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const [label, valStr] = line.split(/[,:\t]/).map((s) => s.trim());
      return { label: label || 'Item', value: Number(valStr) || 0 };
    });
}

export function buildChartSvg(
  type: 'bar' | 'line' | 'pie',
  data: ChartDatum[],
  title = 'Chart',
  accent = '#0F766E',
): string {
  const w = 640;
  const h = 360;
  const safeData = data.length > 0 ? data : [{ label: 'A', value: 10 }];
  const maxVal = Math.max(1, ...safeData.map((d) => d.value));

  if (type === 'pie') {
    const total = Math.max(1, safeData.reduce((s, d) => s + Math.max(0, d.value), 0));
    const palette = ['#0F766E', '#4F6D8F', '#7A5C8E', '#8A6A3B', '#3F7A5C', '#9A5B4F'];
    let angle = -Math.PI / 2;
    const cx = 220;
    const cy = 190;
    const r = 110;
    const slices = safeData.map((d, i) => {
      const frac = Math.max(0, d.value) / total;
      const nextAngle = angle + frac * Math.PI * 2;
      const x1 = cx + r * Math.cos(angle);
      const y1 = cy + r * Math.sin(angle);
      const x2 = cx + r * Math.cos(nextAngle);
      const y2 = cy + r * Math.sin(nextAngle);
      const large = frac > 0.5 ? 1 : 0;
      const path = `M ${cx} ${cy} L ${x1.toFixed(1)} ${y1.toFixed(1)} A ${r} ${r} 0 ${large} 1 ${x2.toFixed(1)} ${y2.toFixed(1)} Z`;
      angle = nextAngle;
      const color = palette[i % palette.length];
      return `<path d="${path}" fill="${color}" stroke="#FFFFFF" stroke-width="2"/>`;
    });
    const legend = safeData.map(
      (d, i) =>
        `<rect x="380" y="${80 + i * 26}" width="12" height="12" rx="3" fill="${palette[i % palette.length]}"/><text x="400" y="${91 + i * 26}" font-size="12" fill="#1C1C1A">${escapeXml(d.label)}: ${d.value}</text>`,
    );
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><rect width="${w}" height="${h}" fill="#FAFAF9"/><text x="24" y="34" font-size="16" font-weight="600" fill="#1C1C1A">${escapeXml(title)}</text>${slices.join('')}${legend.join('')}</svg>`;
  }

  const padL = 56;
  const padR = 24;
  const padT = 56;
  const padB = 48;
  const chartW = w - padL - padR;
  const chartH = h - padT - padB;

  if (type === 'line') {
    const pts = safeData.map((d, i) => {
      const x = padL + (safeData.length === 1 ? chartW / 2 : (i / (safeData.length - 1)) * chartW);
      const y = padT + chartH - (d.value / maxVal) * chartH;
      return { x, y, d };
    });
    const poly = pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
    const dots = pts.map(
      (p) =>
        `<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="4" fill="${accent}"/><text x="${p.x.toFixed(1)}" y="${h - 20}" text-anchor="middle" font-size="11" fill="#5F5E5A">${escapeXml(p.d.label)}</text>`,
    );
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><rect width="${w}" height="${h}" fill="#FAFAF9"/><text x="24" y="34" font-size="16" font-weight="600" fill="#1C1C1A">${escapeXml(title)}</text><polyline fill="none" stroke="${accent}" stroke-width="2.5" points="${poly}"/>${dots.join('')}</svg>`;
  }

  // Bar
  const slot = chartW / safeData.length;
  const barW = Math.min(48, slot * 0.6);
  const bars = safeData.map((d, i) => {
    const bh = (d.value / maxVal) * chartH;
    const x = padL + i * slot + (slot - barW) / 2;
    const y = padT + chartH - bh;
    return `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${barW.toFixed(1)}" height="${bh.toFixed(1)}" rx="4" fill="${accent}"/><text x="${(x + barW / 2).toFixed(1)}" y="${h - 20}" text-anchor="middle" font-size="11" fill="#5F5E5A">${escapeXml(d.label)}</text>`;
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><rect width="${w}" height="${h}" fill="#FAFAF9"/><text x="24" y="34" font-size="16" font-weight="600" fill="#1C1C1A">${escapeXml(title)}</text>${bars.join('')}</svg>`;
}

export interface MindmapNode {
  label: string;
  children: MindmapNode[];
}

export function parseIndentTree(raw: string): MindmapNode {
  const lines = raw.split('\n').filter((l) => l.trim());
  if (lines.length === 0) return { label: 'Root', children: [] };
  const root: MindmapNode = { label: lines[0]!.trim(), children: [] };
  const stack: Array<{ indent: number; node: MindmapNode }> = [{ indent: -1, node: root }];

  for (let i = 1; i < lines.length; i++) {
    const line = lines[i]!;
    const indent = line.search(/\S/);
    const node: MindmapNode = { label: line.trim(), children: [] };
    while (stack.length > 1 && stack[stack.length - 1]!.indent >= indent) {
      stack.pop();
    }
    stack[stack.length - 1]!.node.children.push(node);
    stack.push({ indent, node });
  }
  return root;
}

export function buildMindmapSvg(root: MindmapNode, accent = '#0F766E'): string {
  const w = 640;
  const h = Math.max(240, (root.children.length + 1) * 56);
  const rx = 40;
  const ry = h / 2;
  const nodes: string[] = [
    `<rect x="${rx}" y="${ry - 18}" width="130" height="36" rx="8" fill="${accent}"/><text x="${rx + 65}" y="${ry + 5}" text-anchor="middle" font-size="13" font-weight="600" fill="#FFFFFF">${escapeXml(root.label)}</text>`,
  ];
  const step = h / Math.max(1, root.children.length + 1);
  root.children.forEach((child, idx) => {
    const cy = step * (idx + 1);
    const cx = 250;
    nodes.push(
      `<path d="M ${rx + 130} ${ry} C ${rx + 180} ${ry}, ${cx - 50} ${cy}, ${cx} ${cy}" fill="none" stroke="rgba(28,28,26,0.2)" stroke-width="1.5"/>`,
      `<rect x="${cx}" y="${cy - 15}" width="160" height="30" rx="6" fill="#FFFFFF" stroke="rgba(28,28,26,0.14)"/><text x="${cx + 12}" y="${cy + 4}" font-size="12" fill="#1C1C1A">${escapeXml(child.label)}</text>`,
    );
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><rect width="${w}" height="${h}" fill="#FAFAF9"/>${nodes.join('')}</svg>`;
}

export function buildPosterSvg(opts: {
  title: string;
  subtitle: string;
  badge: string;
  dark: boolean;
}): string {
  const bg = opts.dark ? '#161615' : '#FAFAF9';
  const card = opts.dark ? '#1E1E1C' : '#FFFFFF';
  const fg = opts.dark ? '#ECECEA' : '#1C1C1A';
  const muted = opts.dark ? '#A3A29D' : '#5F5E5A';
  const accent = opts.dark ? '#2DD4BF' : '#0F766E';

  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
    <rect width="1200" height="630" fill="${bg}"/>
    <rect x="64" y="64" width="1072" height="502" rx="20" fill="${card}" stroke="rgba(128,128,128,0.16)"/>
    <rect x="120" y="130" width="140" height="34" rx="8" fill="${accent}"/>
    <text x="190" y="152" text-anchor="middle" font-size="15" font-weight="600" fill="${opts.dark ? '#161615' : '#FFFFFF'}">${escapeXml(opts.badge)}</text>
    <text x="120" y="250" font-size="52" font-weight="700" fill="${fg}">${escapeXml(opts.title)}</text>
    <text x="120" y="315" font-size="24" fill="${muted}">${escapeXml(opts.subtitle)}</text>
  </svg>`;
}
