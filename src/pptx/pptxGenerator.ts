import type {
  AbntDocument,
  FigureBlock,
  Section,
  TableBlock,
} from '../types/document';
import {
  formatAbntReference,
  lintAbntText,
  sortReferencesAlphabetically,
} from '../utils/abntLinter';

export type SlidePaletteId = 'soft-pink' | 'academic-navy' | 'minimal-slate';

export interface SlidePalette {
  id: SlidePaletteId;
  name: string;
  bg: string;
  accent: string;
  soft: string;
  text: string;
  muted: string;
}

export const SLIDE_PALETTES: Record<SlidePaletteId, SlidePalette> = {
  'soft-pink': {
    id: 'soft-pink',
    name: 'Rosa Suave',
    bg: 'FFF9FB',
    accent: 'DB2777',
    soft: 'FCE7F3',
    text: '1F2937',
    muted: '6B7280',
  },
  'academic-navy': {
    id: 'academic-navy',
    name: 'Clássico Acadêmico',
    bg: 'FFFFFF',
    accent: '1E3A8A',
    soft: 'DBEAFE',
    text: '1F2937',
    muted: '475569',
  },
  'minimal-slate': {
    id: 'minimal-slate',
    name: 'Minimalista Neutro',
    bg: 'F8FAFC',
    accent: '334155',
    soft: 'E2E8F0',
    text: '1F2937',
    muted: '64748B',
  },
};

const MAX_BULLET_CHARS = 160;
const MAX_BULLETS_PER_SLIDE = 4;

function truncateBullet(text: string, maxLen = MAX_BULLET_CHARS): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= maxLen) return clean;
  const slice = clean.slice(0, maxLen - 3);
  const lastSpace = slice.lastIndexOf(' ');
  const cut = lastSpace > maxLen * 0.6 ? slice.slice(0, lastSpace) : slice;
  return `${cut.trimEnd()}...`;
}

/**
 * Extrai as primeiras frases de cada parágrafo e limita cada tópico a 160 caracteres.
 */
export interface BulletWithNote {
  bullet: string;
  fullParagraph: string;
}

/**
 * Extrai as primeiras frases de cada parágrafo (até 160 chars) e guarda o parágrafo
 * completo para as Notas do Apresentador ("cola" para falar na apresentação).
 */
export function extractSlideBulletsWithNotes(
  rawTexts: string[],
): BulletWithNote[] {
  const items: BulletWithNote[] = [];

  for (const raw of rawTexts) {
    const cleaned = lintAbntText(raw);
    if (!cleaned) continue;

    const paragraphs = cleaned
      .split(/\n+/)
      .map((p) => p.trim())
      .filter(Boolean);

    for (const para of paragraphs) {
      const sentences = para
        .split(/(?<=[.!?])\s+/)
        .map((s) => s.trim())
        .filter(Boolean);

      if (sentences.length > 0) {
        items.push({
          bullet: truncateBullet(sentences[0]),
          fullParagraph: para,
        });
        if (paragraphs.length === 1 && sentences.length > 1) {
          items.push({
            bullet: truncateBullet(sentences[1]),
            fullParagraph: para,
          });
        }
      }
    }
  }

  return items;
}

export function extractSlideBullets(rawTexts: string[]): string[] {
  return extractSlideBulletsWithNotes(rawTexts).map((item) => item.bullet);
}

export type SlideMedia =
  | { kind: 'figure'; number: number; block: FigureBlock }
  | { kind: 'table'; number: number; block: TableBlock };

export interface PlannedSectionSlide {
  title: string;
  bullets: string[];
  speakerNotes: string;
  media?: SlideMedia;
}

export function planSectionSlides(
  sections: Section[],
): PlannedSectionSlide[] {
  const planned: PlannedSectionSlide[] = [];
  let figCounter = 0;
  let tblCounter = 0;

  sections.forEach((sec, secIdx) => {
    const secNumber = secIdx + 1;
    const baseTitle = `${secNumber}. ${
      lintAbntText(sec.title).toUpperCase() || `SEÇÃO ${secNumber}`
    }`;

    const items = extractSlideBulletsWithNotes([
      sec.content,
      ...sec.subsections.map((sub) => sub.content),
    ]);

    const mediaItems: SlideMedia[] = [];
    const allBlocks = [
      ...sec.blocks,
      ...sec.subsections.flatMap((sub) => sub.blocks),
    ];

    for (const block of allBlocks) {
      if (block.type === 'figure') {
        figCounter += 1;
        mediaItems.push({ kind: 'figure', number: figCounter, block });
      } else if (block.type === 'table') {
        tblCounter += 1;
        mediaItems.push({ kind: 'table', number: tblCounter, block });
      }
    }

    if (items.length === 0 && mediaItems.length === 0) {
      return;
    }

    const itemChunks: BulletWithNote[][] = [];
    for (let i = 0; i < items.length; i += MAX_BULLETS_PER_SLIDE) {
      itemChunks.push(items.slice(i, i + MAX_BULLETS_PER_SLIDE));
    }

    const slideCount = Math.max(itemChunks.length, mediaItems.length, 1);

    for (let i = 0; i < slideCount; i += 1) {
      const chunk = itemChunks[i] ?? [];
      const uniqueParagraphs = Array.from(
        new Set(chunk.map((c) => c.fullParagraph)),
      );
      const media = mediaItems[i];
      const mediaNote = media
        ? media.kind === 'figure'
          ? `Apresentar a Figura ${media.number}: ${lintAbntText(media.block.caption)}.`
          : `Explicar os dados da Tabela ${media.number}: ${lintAbntText(media.block.title)}.`
        : '';

      const speakerNotes = [...uniqueParagraphs, mediaNote]
        .filter(Boolean)
        .join('\n\n');

      planned.push({
        title: i === 0 ? baseTitle : `${baseTitle} (cont.)`,
        bullets: chunk.map((c) => c.bullet),
        speakerNotes,
        media,
      });
    }
  });

  return planned;
}

function getSortedAuthorsList(doc: AbntDocument): string[] {
  const rawAuthors =
    Array.isArray(doc.cover.authors) && doc.cover.authors.length > 0
      ? doc.cover.authors
      : [doc.cover.author];

  return rawAuthors
    .map((a) => lintAbntText(a))
    .filter(Boolean)
    .sort((a, b) => a.localeCompare(b, 'pt-BR', { sensitivity: 'base' }));
}

function buildSafePptxFilename(title: string): string {
  const clean = lintAbntText(title)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '_')
    .slice(0, 48);

  return clean ? `${clean}_Slides.pptx` : 'Apresentacao_Formatta.pptx';
}

export async function generatePptxBlob(
  doc: AbntDocument,
  paletteId: SlidePaletteId = 'soft-pink',
): Promise<{ blob: Blob; filename: string }> {
  const PptxGenJS = (await import('pptxgenjs')).default;
  const pres = new PptxGenJS();
  pres.layout = 'LAYOUT_16x9';

  const palette = SLIDE_PALETTES[paletteId] ?? SLIDE_PALETTES['soft-pink'];
  const fontFace = doc.font === 'serif' ? 'Georgia' : 'Arial';

  const institution =
    lintAbntText(doc.cover.institution).toUpperCase() || 'INSTITUIÇÃO DE ENSINO';
  const course = lintAbntText(doc.cover.course);
  const title = lintAbntText(doc.cover.title) || 'Trabalho Acadêmico';
  const subtitle = lintAbntText(doc.cover.subtitle);
  const authors = getSortedAuthorsList(doc);
  const authorsText =
    authors.length > 0 ? authors.join(' • ') : 'Nome da Autora';
  const city = lintAbntText(doc.cover.city);
  const year = doc.cover.year.trim() || String(new Date().getFullYear());

  pres.title = title;
  pres.author = authorsText;
  pres.subject = course || 'Apresentação Acadêmica';

  // ==================== SLIDE 1: CAPA ====================
  const coverSlide = pres.addSlide();
  coverSlide.background = { color: palette.bg };

  // Faixa lateral decorativa
  coverSlide.addShape(pres.ShapeType.rect, {
    x: 0,
    y: 0,
    w: 0.28,
    h: 5.625,
    fill: { color: palette.accent },
    line: { color: palette.accent },
  });

  coverSlide.addText(
    course ? `${institution}  •  ${course}` : institution,
    {
      x: 0.75,
      y: 0.6,
      w: 8.7,
      h: 0.45,
      fontFace,
      fontSize: 13,
      bold: true,
      color: palette.accent,
    },
  );

  coverSlide.addText(title, {
    x: 0.75,
    y: 1.55,
    w: 8.6,
    h: 1.4,
    fontFace,
    fontSize: 30,
    bold: true,
    color: palette.text,
    valign: 'middle',
  });

  if (subtitle) {
    coverSlide.addText(subtitle, {
      x: 0.75,
      y: 2.95,
      w: 8.4,
      h: 0.65,
      fontFace,
      fontSize: 16,
      color: palette.muted,
    });
  }

  coverSlide.addShape(pres.ShapeType.rect, {
    x: 0.75,
    y: 3.9,
    w: 2.0,
    h: 0.05,
    fill: { color: palette.accent },
    line: { color: palette.accent },
  });

  coverSlide.addText(authorsText, {
    x: 0.75,
    y: 4.1,
    w: 8.6,
    h: 0.45,
    fontFace,
    fontSize: 15,
    bold: true,
    color: palette.text,
  });

  coverSlide.addText(city ? `${city} • ${year}` : year, {
    x: 0.75,
    y: 4.65,
    w: 8.6,
    h: 0.35,
    fontFace,
    fontSize: 12,
    color: palette.muted,
  });

  coverSlide.addNotes(
    `Olá! Hoje vou apresentar o trabalho "${title}"${course ? `, da disciplina ${course}` : ''}.`,
  );

  // ==================== SLIDES DAS SEÇÕES ====================
  const sectionSlides = planSectionSlides(doc.sections);

  for (const slidePlan of sectionSlides) {
    const slide = pres.addSlide();
    slide.background = { color: palette.bg };

    if (slidePlan.speakerNotes) {
      slide.addNotes(slidePlan.speakerNotes);
    }

    // Cabeçalho superior suave
    slide.addShape(pres.ShapeType.rect, {
      x: 0,
      y: 0,
      w: 10,
      h: 0.85,
      fill: { color: palette.soft },
      line: { color: palette.soft },
    });

    slide.addText(slidePlan.title, {
      x: 0.6,
      y: 0.18,
      w: 8.8,
      h: 0.5,
      fontFace,
      fontSize: 20,
      bold: true,
      color: palette.accent,
      valign: 'middle',
    });

    const hasMedia = Boolean(slidePlan.media);
    const hasBullets = slidePlan.bullets.length > 0;

    if (hasBullets) {
      const bulletRuns = slidePlan.bullets.map((b) => ({
        text: b,
        options: {
          bullet: true,
          breakLine: true,
          paraSpaceAfter: 10,
        },
      }));

      slide.addText(bulletRuns, {
        x: 0.6,
        y: 1.15,
        w: hasMedia ? 4.55 : 8.8,
        h: 4.0,
        fontFace,
        fontSize: hasMedia ? 15 : 17,
        color: palette.text,
        valign: 'top',
      });
    }

    if (slidePlan.media) {
      const mediaX = hasBullets ? 5.35 : 1.5;
      const mediaW = hasBullets ? 4.05 : 7.0;

      if (slidePlan.media.kind === 'figure') {
        const { number, block } = slidePlan.media;
        const caption = `Figura ${number} – ${lintAbntText(block.caption) || 'Imagem'}`;

        slide.addText(caption, {
          x: mediaX,
          y: 1.05,
          w: mediaW,
          h: 0.35,
          fontFace,
          fontSize: 11,
          bold: true,
          color: palette.accent,
          align: 'center',
        });

        slide.addImage({
          data: block.dataUrl,
          x: mediaX,
          y: 1.45,
          w: mediaW,
          h: 3.35,
          sizing: { type: 'contain', w: mediaW, h: 3.35 },
        });

        slide.addText(`Fonte: ${lintAbntText(block.source) || 'Autoria própria'}.`, {
          x: mediaX,
          y: 4.9,
          w: mediaW,
          h: 0.3,
          fontFace,
          fontSize: 10,
          color: palette.muted,
          align: 'center',
        });
      } else {
        const { number, block } = slidePlan.media;
        const tblTitle = `Tabela ${number} – ${lintAbntText(block.title) || 'Dados'}`;

        slide.addText(tblTitle, {
          x: mediaX,
          y: 1.05,
          w: mediaW,
          h: 0.35,
          fontFace,
          fontSize: 11,
          bold: true,
          color: palette.accent,
          align: 'center',
        });

        const maxRows = block.rows.slice(0, 7);
        const tableRows = maxRows.map((row, rIdx) =>
          row.slice(0, 5).map((cell) => ({
            text: cell,
            options: {
              bold: rIdx === 0,
              fill: { color: rIdx === 0 ? palette.soft : 'FFFFFF' },
              color: rIdx === 0 ? palette.accent : palette.text,
              fontSize: 10,
              fontFace,
            },
          })),
        );

        slide.addTable(tableRows, {
          x: mediaX,
          y: 1.5,
          w: mediaW,
          border: { pt: 0.75, color: palette.soft },
          valign: 'middle',
        });

        slide.addText(`Fonte: ${lintAbntText(block.source) || 'Autoria própria'}.`, {
          x: mediaX,
          y: 4.9,
          w: mediaW,
          h: 0.3,
          fontFace,
          fontSize: 10,
          color: palette.muted,
          align: 'center',
        });
      }
    }
  }

  // ==================== PENÚLTIMO SLIDE: REFERÊNCIAS (12pt) ====================
  const sortedRefs = sortReferencesAlphabetically(doc.references);
  if (sortedRefs.length > 0) {
    const REFS_PER_SLIDE = 6;
    for (let i = 0; i < sortedRefs.length; i += REFS_PER_SLIDE) {
      const chunk = sortedRefs.slice(i, i + REFS_PER_SLIDE);
      const refSlide = pres.addSlide();
      refSlide.background = { color: palette.bg };

      refSlide.addShape(pres.ShapeType.rect, {
        x: 0,
        y: 0,
        w: 10,
        h: 0.85,
        fill: { color: palette.soft },
        line: { color: palette.soft },
      });

      refSlide.addText(
        i === 0 ? 'REFERÊNCIAS' : 'REFERÊNCIAS (cont.)',
        {
          x: 0.6,
          y: 0.18,
          w: 8.8,
          h: 0.5,
          fontFace,
          fontSize: 20,
          bold: true,
          color: palette.accent,
          valign: 'middle',
        },
      );

      const refRuns = chunk.map((ref) => ({
        text: formatAbntReference(ref).fullPlainText,
        options: {
          breakLine: true,
          paraSpaceAfter: 10,
        },
      }));

      refSlide.addText(refRuns, {
        x: 0.6,
        y: 1.15,
        w: 8.8,
        h: 4.1,
        fontFace,
        fontSize: 12,
        color: palette.text,
        valign: 'top',
      });
    }
  }

  // ==================== ÚLTIMO SLIDE: ENCERRAMENTO ====================
  const endSlide = pres.addSlide();
  endSlide.background = { color: palette.soft };

  endSlide.addText('Obrigada!', {
    x: 0.8,
    y: 1.7,
    w: 8.4,
    h: 1.1,
    fontFace,
    fontSize: 42,
    bold: true,
    color: palette.accent,
    align: 'center',
    valign: 'middle',
  });

  endSlide.addText(authorsText, {
    x: 0.8,
    y: 3.0,
    w: 8.4,
    h: 0.5,
    fontFace,
    fontSize: 16,
    bold: true,
    color: palette.text,
    align: 'center',
  });

  if (course) {
    endSlide.addText(course, {
      x: 0.8,
      y: 3.55,
      w: 8.4,
      h: 0.4,
      fontFace,
      fontSize: 13,
      color: palette.muted,
      align: 'center',
    });
  }

  endSlide.addNotes(
    'Muito obrigada pela atenção! Fico à disposição para perguntas.',
  );

  const blob = (await pres.write({ outputType: 'blob' })) as Blob;
  const filename = buildSafePptxFilename(doc.cover.title);

  return { blob, filename };
}
