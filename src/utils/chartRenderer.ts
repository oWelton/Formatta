export type ChartType = 'bar' | 'line' | 'pie';
export type ChartPaletteId = 'pink' | 'academic' | 'pastel';

export interface ChartDatum {
  label: string;
  value: number;
}

export const CHART_PALETTES: Record<
  ChartPaletteId,
  { name: string; colors: string[] }
> = {
  pink: {
    name: 'Rosa Formatta',
    colors: ['#EC4899', '#F472B6', '#BE185D', '#FB7185', '#A855F7', '#F9A8D4'],
  },
  academic: {
    name: 'Clássico',
    colors: ['#1E3A8A', '#2563EB', '#0F766E', '#475569', '#0284C7', '#334155'],
  },
  pastel: {
    name: 'Colorido',
    colors: ['#EC4899', '#8B5CF6', '#06B6D4', '#10B981', '#F59E0B', '#F43F5E'],
  },
};

export function parseChartNumber(raw: string): number {
  const cleaned = raw.trim().replace(/\s+/g, '').replace(',', '.');
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : 0;
}

export function parsePastedChartData(raw: string): ChartDatum[] {
  const lines = raw
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const items: ChartDatum[] = [];
  for (const line of lines) {
    const parts = line.includes('\t')
      ? line.split('\t')
      : line.includes(';')
        ? line.split(';')
        : line.split(',');

    if (parts.length >= 2) {
      const label = parts[0].trim();
      const valStr = parts[1].trim();
      const value = parseChartNumber(valStr);
      // Ignora linha de cabeçalho se o segundo campo não tiver dígitos
      if (label && /\d/.test(valStr)) {
        items.push({ label, value });
      }
    }
  }
  return items;
}

function formatTick(val: number): string {
  if (Math.abs(val) >= 1000) {
    return val.toLocaleString('pt-BR', { maximumFractionDigits: 1 });
  }
  if (Number.isInteger(val)) return String(val);
  return val.toLocaleString('pt-BR', { maximumFractionDigits: 2 });
}

function truncateLabel(label: string, maxLen: number): string {
  if (label.length <= maxLen) return label;
  return `${label.slice(0, maxLen - 1)}…`;
}

export function renderChartToDataUrl(options: {
  type: ChartType;
  paletteId: ChartPaletteId;
  data: ChartDatum[];
  yLabel?: string;
}): string {
  const { type, paletteId, data, yLabel } = options;
  const width = 960;
  const height = 540;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas indisponível neste navegador.');
  }

  // Fundo branco limpo (padrão ABNT para impressão e slides)
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, width, height);

  const validData = data.filter((d) => d.label.trim().length > 0);
  if (validData.length === 0) {
    return canvas.toDataURL('image/png');
  }

  const colors = CHART_PALETTES[paletteId]?.colors ?? CHART_PALETTES.pink.colors;

  if (type === 'pie') {
    const positiveData = validData.map((d) => ({
      ...d,
      value: Math.max(0, d.value),
    }));
    const total = positiveData.reduce((acc, d) => acc + d.value, 0) || 1;
    const cx = 300;
    const cy = 270;
    const radius = 185;

    let startAngle = -Math.PI / 2;
    positiveData.forEach((item, idx) => {
      const sliceAngle = (item.value / total) * Math.PI * 2;
      const color = colors[idx % colors.length];

      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, radius, startAngle, startAngle + sliceAngle);
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 3;
      ctx.stroke();

      // Porcentagem dentro da fatia se for >= 6%
      const pct = (item.value / total) * 100;
      if (pct >= 6) {
        const midAngle = startAngle + sliceAngle / 2;
        const tx = cx + Math.cos(midAngle) * (radius * 0.64);
        const ty = cy + Math.sin(midAngle) * (radius * 0.64);
        ctx.fillStyle = '#FFFFFF';
        ctx.font = 'bold 20px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`${pct.toFixed(0)}%`, tx, ty);
      }

      startAngle += sliceAngle;
    });

    // Legenda lateral direita
    const legendX = 540;
    let legendY = Math.max(60, 270 - (positiveData.length * 42) / 2);
    positiveData.slice(0, 10).forEach((item, idx) => {
      const color = colors[idx % colors.length];
      const pct = ((item.value / total) * 100).toFixed(1).replace('.', ',');

      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.roundRect(legendX, legendY - 10, 22, 22, 6);
      ctx.fill();

      ctx.fillStyle = '#1F2937';
      ctx.font = 'bold 18px sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(
        `${truncateLabel(item.label, 20)} (${formatTick(item.value)} • ${pct}%)`,
        legendX + 34,
        legendY + 1,
      );
      legendY += 42;
    });

    return canvas.toDataURL('image/png');
  }

  // Barras ou Linhas
  const padLeft = 96;
  const padRight = 40;
  const padTop = 44;
  const padBottom = 86;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const maxVal = Math.max(...validData.map((d) => d.value), 1);
  const niceMax = maxVal <= 0 ? 10 : maxVal * 1.15;
  const gridSteps = 5;

  // Grades horizontais e eixo Y
  ctx.font = '17px sans-serif';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';

  for (let i = 0; i <= gridSteps; i++) {
    const ratio = i / gridSteps;
    const y = padTop + plotH - ratio * plotH;
    const tickVal = niceMax * ratio;

    ctx.strokeStyle = i === 0 ? '#9CA3AF' : '#E5E7EB';
    ctx.lineWidth = i === 0 ? 2 : 1.5;
    ctx.beginPath();
    ctx.moveTo(padLeft, y);
    ctx.lineTo(padLeft + plotW, y);
    ctx.stroke();

    ctx.fillStyle = '#4B5563';
    ctx.fillText(formatTick(tickVal), padLeft - 12, y);
  }

  // Rótulo opcional do eixo Y
  if (yLabel?.trim()) {
    ctx.save();
    ctx.translate(24, padTop + plotH / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.fillStyle = '#374151';
    ctx.font = 'bold 17px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(truncateLabel(yLabel.trim(), 28), 0, 0);
    ctx.restore();
  }

  const slotW = plotW / validData.length;

  if (type === 'bar') {
    const barW = Math.min(82, slotW * 0.58);
    validData.forEach((item, idx) => {
      const barH = Math.max(2, (Math.max(0, item.value) / niceMax) * plotH);
      const x = padLeft + idx * slotW + (slotW - barW) / 2;
      const y = padTop + plotH - barH;

      ctx.fillStyle = colors[idx % colors.length];
      ctx.beginPath();
      ctx.roundRect(x, y, barW, barH, [8, 8, 0, 0]);
      ctx.fill();

      // Valor acima da barra
      ctx.fillStyle = '#1F2937';
      ctx.font = 'bold 18px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.fillText(formatTick(item.value), x + barW / 2, y - 6);

      // Rótulo no eixo X
      ctx.fillStyle = '#374151';
      ctx.font = '17px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillText(
        truncateLabel(item.label, validData.length > 6 ? 10 : 15),
        x + barW / 2,
        padTop + plotH + 14,
      );
    });
  } else {
    // Gráfico de Linhas
    const lineColor = colors[0];
    const points = validData.map((item, idx) => {
      const x = padLeft + idx * slotW + slotW / 2;
      const y =
        padTop + plotH - (Math.max(0, item.value) / niceMax) * plotH;
      return { x, y, item };
    });

    // Área suave abaixo da linha
    if (points.length >= 2) {
      ctx.beginPath();
      ctx.moveTo(points[0].x, padTop + plotH);
      points.forEach((p) => ctx.lineTo(p.x, p.y));
      ctx.lineTo(points[points.length - 1].x, padTop + plotH);
      ctx.closePath();
      ctx.fillStyle = `${lineColor}22`;
      ctx.fill();

      // Linha principal
      ctx.beginPath();
      ctx.moveTo(points[0].x, points[0].y);
      points.slice(1).forEach((p) => ctx.lineTo(p.x, p.y));
      ctx.strokeStyle = lineColor;
      ctx.lineWidth = 4.5;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.stroke();
    }

    // Pontos e rótulos
    points.forEach((p) => {
      ctx.beginPath();
      ctx.arc(p.x, p.y, 7.5, 0, Math.PI * 2);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.strokeStyle = lineColor;
      ctx.lineWidth = 4;
      ctx.stroke();

      ctx.fillStyle = '#1F2937';
      ctx.font = 'bold 18px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.fillText(formatTick(p.item.value), p.x, p.y - 12);

      ctx.fillStyle = '#374151';
      ctx.font = '17px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillText(
        truncateLabel(p.item.label, validData.length > 6 ? 10 : 15),
        p.x,
        padTop + plotH + 14,
      );
    });
  }

  return canvas.toDataURL('image/png');
}
