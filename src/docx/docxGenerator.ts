import {
  AlignmentType,
  BorderStyle,
  Document,
  ImageRun,
  Packer,
  PageBreak,
  Paragraph,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from 'docx';
import type { AbntDocument, SectionBlock } from '../types/document';
import {
  formatAbntReference,
  lintAbntText,
  sortReferencesAlphabetically,
} from '../utils/abntLinter';
import { getDefaultWorkNature } from '../utils/storage';

// Conversões ABNT para twips (1 cm ≈ 567 twips) e half-points (1 pt = 2 half-pt)
const MARGIN_3CM = 1701;
const MARGIN_2CM = 1134;
const INDENT_1_25CM = 709;
const INDENT_4CM = 2268;
const INDENT_8CM = 4536;
const A4_WIDTH = 11906;
const A4_HEIGHT = 16838;

function dataUrlToUint8Array(dataUrl: string): Uint8Array {
  const base64 = dataUrl.split(',')[1] ?? '';
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function getSortedAuthorsList(doc: AbntDocument): string[] {
  const rawAuthors =
    Array.isArray(doc.cover.authors) && doc.cover.authors.length > 0
      ? doc.cover.authors
      : [doc.cover.author];

  return rawAuthors
    .map((a) => lintAbntText(a).toUpperCase())
    .filter(Boolean)
    .sort((a, b) => a.localeCompare(b, 'pt-BR', { sensitivity: 'base' }));
}

function buildSafeDocxFilename(title: string): string {
  const clean = lintAbntText(title)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '_')
    .slice(0, 48);

  return clean ? `${clean}_ABNT.docx` : 'trabalho_ABNT.docx';
}

function buildBodyParagraphs(rawText: string, font: string): Paragraph[] {
  const cleaned = lintAbntText(rawText);
  if (!cleaned) return [];

  return cleaned
    .split(/\n+/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map(
      (p) =>
        new Paragraph({
          alignment: AlignmentType.JUSTIFIED,
          indent: { firstLine: INDENT_1_25CM },
          spacing: { line: 360, after: 120 },
          children: [
            new TextRun({
              text: p,
              font,
              size: 24,
            }),
          ],
        }),
    );
}

function buildBlockElements(
  blocks: SectionBlock[],
  font: string,
  counters: { figure: number; table: number },
): Array<Paragraph | Table> {
  const elements: Array<Paragraph | Table> = [];

  for (const block of blocks) {
    if (block.type === 'figure') {
      if (!block.dataUrl) continue;
      counters.figure += 1;
      const caption = lintAbntText(block.caption) || 'Imagem ilustrativa';
      const source = lintAbntText(block.source) || 'Autoria própria';
      const sourceText = /^fonte\s*:/i.test(source)
        ? source
        : `Fonte: ${source.replace(/\.+$/, '')}.`;

      elements.push(
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { before: 200, after: 80, line: 276 },
          children: [
            new TextRun({
              text: `Figura ${counters.figure}`,
              bold: true,
              font,
              size: 20,
            }),
            new TextRun({
              text: ` – ${caption}`,
              font,
              size: 20,
            }),
          ],
        }),
      );

      try {
        const bytes = dataUrlToUint8Array(block.dataUrl);
        elements.push(
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { after: 80 },
            children: [
              new ImageRun({
                type: 'jpg',
                data: bytes,
                transformation: { width: 400, height: 280 },
              }),
            ],
          }),
        );
      } catch {
        // Ignorar imagem inválida
      }

      elements.push(
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { after: 200, line: 276 },
          children: [
            new TextRun({
              text: sourceText,
              font,
              size: 20,
            }),
          ],
        }),
      );
    } else if (block.type === 'table') {
      if (!block.rows || block.rows.length === 0) continue;
      counters.table += 1;
      const title = lintAbntText(block.title) || 'Dados levantados';
      const source = lintAbntText(block.source) || 'Autoria própria';
      const sourceText = /^fonte\s*:/i.test(source)
        ? source
        : `Fonte: ${source.replace(/\.+$/, '')}.`;

      elements.push(
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { before: 200, after: 80, line: 276 },
          children: [
            new TextRun({
              text: `Tabela ${counters.table}`,
              bold: true,
              font,
              size: 20,
            }),
            new TextRun({
              text: ` – ${title}`,
              font,
              size: 20,
            }),
          ],
        }),
      );

      const noBorder = { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' };
      const lineBorder = { style: BorderStyle.SINGLE, size: 6, color: '000000' };

      const tableRows = block.rows.map(
        (row, rIdx) =>
          new TableRow({
            children: row.map(
              (cell) =>
                new TableCell({
                  borders: {
                    left: noBorder,
                    right: noBorder,
                    top: rIdx === 0 ? lineBorder : noBorder,
                    bottom:
                      rIdx === 0 || rIdx === block.rows.length - 1
                        ? lineBorder
                        : noBorder,
                  },
                  children: [
                    new Paragraph({
                      alignment:
                        rIdx === 0 ? AlignmentType.CENTER : AlignmentType.LEFT,
                      spacing: { before: 40, after: 40, line: 240 },
                      children: [
                        new TextRun({
                          text: lintAbntText(cell),
                          bold: rIdx === 0,
                          font,
                          size: 20,
                        }),
                      ],
                    }),
                  ],
                }),
            ),
          }),
      );

      elements.push(
        new Table({
          width: { size: 100, type: WidthType.PERCENTAGE },
          rows: tableRows,
        }),
      );

      elements.push(
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { before: 80, after: 200, line: 276 },
          children: [
            new TextRun({
              text: sourceText,
              font,
              size: 20,
            }),
          ],
        }),
      );
    } else if (block.type === 'quote') {
      const quoteBody = lintAbntText(block.text)
        .replace(/^[""“”'«»]+/, '')
        .replace(/[""“”'«»]+$/, '')
        .trim();
      if (!quoteBody) continue;
      const citation = lintAbntText(block.citation).trim();
      const fullQuote = citation ? `${quoteBody} ${citation}` : quoteBody;

      elements.push(
        new Paragraph({
          alignment: AlignmentType.JUSTIFIED,
          indent: { left: INDENT_4CM },
          spacing: { before: 160, after: 160, line: 240 },
          children: [
            new TextRun({
              text: fullQuote,
              font,
              size: 20,
            }),
          ],
        }),
      );
    }
  }

  return elements;
}

export async function generateAbntDocxBlob(
  doc: AbntDocument,
): Promise<{ blob: Blob; filename: string }> {
  const font = doc.font === 'serif' ? 'Times New Roman' : 'Arial';

  const institution =
    lintAbntText(doc.cover.institution).toUpperCase() || 'INSTITUIÇÃO DE ENSINO';
  const course = lintAbntText(doc.cover.course).toUpperCase();
  const authors = getSortedAuthorsList(doc);
  const title = lintAbntText(doc.cover.title).toUpperCase() || 'TÍTULO DO TRABALHO';
  const subtitle = lintAbntText(doc.cover.subtitle);
  const city = lintAbntText(doc.cover.city).toUpperCase() || 'CIDADE';
  const year = doc.cover.year.trim() || String(new Date().getFullYear());

  const defaultWorkNature = getDefaultWorkNature(
    doc.cover.template ?? 'relatorio',
    lintAbntText(doc.cover.course),
    lintAbntText(doc.cover.institution),
  );
  const workNature = lintAbntText(doc.cover.workNature) || defaultWorkNature;

  const children: Array<Paragraph | Table> = [];

  // ==================== 1. CAPA ====================
  children.push(
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { line: 360, after: 60 },
      children: [new TextRun({ text: institution, bold: true, font, size: 24 })],
    }),
  );

  if (course) {
    children.push(
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { line: 360, after: 480 },
        children: [new TextRun({ text: course, font, size: 24 })],
      }),
    );
  }

  (authors.length > 0 ? authors : ['NOME DA AUTORA']).forEach((name, idx) => {
    children.push(
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { before: idx === 0 ? 720 : 40, line: 360 },
        children: [new TextRun({ text: name, font, size: 24 })],
      }),
    );
  });

  children.push(
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 2800, after: 2800, line: 360 },
      children: subtitle
        ? [
            new TextRun({ text: `${title}: `, bold: true, font, size: 24 }),
            new TextRun({ text: subtitle, font, size: 24 }),
          ]
        : [new TextRun({ text: title, bold: true, font, size: 24 })],
    }),
  );

  children.push(
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 1200, line: 360 },
      children: [new TextRun({ text: city, font, size: 24 })],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { line: 360 },
      children: [
        new TextRun({ text: year, font, size: 24 }),
        new PageBreak(),
      ],
    }),
  );

  // ==================== 2. FOLHA DE ROSTO ====================
  (authors.length > 0 ? authors : ['NOME DA AUTORA']).forEach((name) => {
    children.push(
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { line: 360 },
        children: [new TextRun({ text: name, font, size: 24 })],
      }),
    );
  });

  children.push(
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 2200, after: 900, line: 360 },
      children: subtitle
        ? [
            new TextRun({ text: `${title}: `, bold: true, font, size: 24 }),
            new TextRun({ text: subtitle, font, size: 24 }),
          ]
        : [new TextRun({ text: title, bold: true, font, size: 24 })],
    }),
    new Paragraph({
      alignment: AlignmentType.JUSTIFIED,
      indent: { left: INDENT_8CM },
      spacing: { line: 240, after: 2400 },
      children: [new TextRun({ text: workNature, font, size: 20 })],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 1000, line: 360 },
      children: [new TextRun({ text: city, font, size: 24 })],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { line: 360 },
      children: [
        new TextRun({ text: year, font, size: 24 }),
        new PageBreak(),
      ],
    }),
  );

  // ==================== 2.5 RESUMO (OPCIONAL) ====================
  if (doc.abstract?.enabled && lintAbntText(doc.abstract.text).trim()) {
    const abstractText = lintAbntText(doc.abstract.text);
    const abstractKeywords = lintAbntText(doc.abstract.keywords);

    children.push(
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { after: 360, line: 360 },
        children: [new TextRun({ text: 'RESUMO', bold: true, font, size: 24 })],
      }),
      new Paragraph({
        alignment: AlignmentType.JUSTIFIED,
        spacing: { line: 240, after: 240 },
        children: [new TextRun({ text: abstractText, font, size: 24 })],
      }),
    );

    if (abstractKeywords) {
      children.push(
        new Paragraph({
          alignment: AlignmentType.LEFT,
          spacing: { line: 240 },
          children: [
            new TextRun({
              text: 'Palavras-chave: ',
              bold: true,
              font,
              size: 24,
            }),
            new TextRun({ text: abstractKeywords, font, size: 24 }),
            new PageBreak(),
          ],
        }),
      );
    } else {
      children.push(new Paragraph({ children: [new PageBreak()] }));
    }
  }

  // ==================== 3. SEÇÕES TEXTUAIS ====================
  const counters = { figure: 0, table: 0 };

  doc.sections.forEach((section, secIndex) => {
    const secNumber = secIndex + 1;
    const secTitle =
      lintAbntText(section.title).toUpperCase() || `SEÇÃO ${secNumber}`;

    children.push(
      new Paragraph({
        alignment: AlignmentType.LEFT,
        spacing: { before: secIndex === 0 ? 0 : 280, after: 180, line: 360 },
        children: [
          new TextRun({
            text: `${secNumber} ${secTitle}`,
            bold: true,
            font,
            size: 24,
          }),
        ],
      }),
    );

    children.push(...buildBodyParagraphs(section.content, font));
    children.push(...buildBlockElements(section.blocks, font, counters));

    section.subsections.forEach((sub, subIndex) => {
      const subNumber = `${secNumber}.${subIndex + 1}`;
      const subTitle = lintAbntText(sub.title) || `Subseção ${subNumber}`;

      children.push(
        new Paragraph({
          alignment: AlignmentType.LEFT,
          spacing: { before: 220, after: 140, line: 360 },
          children: [
            new TextRun({
              text: `${subNumber} ${subTitle}`,
              bold: true,
              font,
              size: 24,
            }),
          ],
        }),
      );

      children.push(...buildBodyParagraphs(sub.content, font));
      children.push(...buildBlockElements(sub.blocks, font, counters));
    });
  });

  // ==================== 4. REFERÊNCIAS ====================
  const sortedRefs = sortReferencesAlphabetically(doc.references);
  if (sortedRefs.length > 0) {
    children.push(
      new Paragraph({
        alignment: AlignmentType.CENTER,
        pageBreakBefore: true,
        spacing: { after: 280, line: 360 },
        children: [
          new TextRun({ text: 'REFERÊNCIAS', bold: true, font, size: 24 }),
        ],
      }),
    );

    for (const ref of sortedRefs) {
      const parts = formatAbntReference(ref);
      children.push(
        new Paragraph({
          alignment: AlignmentType.LEFT,
          spacing: { line: 240, after: 180 },
          children: [
            new TextRun({ text: `${parts.author}. `, font, size: 24 }),
            new TextRun({ text: parts.title, bold: true, font, size: 24 }),
            new TextRun({ text: parts.rest, font, size: 24 }),
          ],
        }),
      );
    }
  }

  // ==================== 5. ANEXOS ====================
  const validAnnexes = (doc.annexes ?? []).filter((a) => Boolean(a.dataUrl));
  validAnnexes.forEach((annex, idx) => {
    const letter = String.fromCharCode(65 + idx);
    const annexTitle =
      lintAbntText(annex.title).toUpperCase() || `DOCUMENTO ${letter}`;

    children.push(
      new Paragraph({
        alignment: AlignmentType.CENTER,
        pageBreakBefore: true,
        spacing: { after: 280, line: 360 },
        children: [
          new TextRun({
            text: `ANEXO ${letter} – ${annexTitle}`,
            bold: true,
            font,
            size: 24,
          }),
        ],
      }),
    );

    try {
      const bytes = dataUrlToUint8Array(annex.dataUrl);
      children.push(
        new Paragraph({
          alignment: AlignmentType.CENTER,
          children: [
            new ImageRun({
              type: 'jpg',
              data: bytes,
              transformation: { width: 460, height: 600 },
            }),
          ],
        }),
      );
    } catch {
      // Ignorar anexo inválido
    }
  });

  const wordDoc = new Document({
    sections: [
      {
        properties: {
          page: {
            size: { width: A4_WIDTH, height: A4_HEIGHT },
            margin: {
              top: MARGIN_3CM,
              left: MARGIN_3CM,
              bottom: MARGIN_2CM,
              right: MARGIN_2CM,
            },
          },
        },
        children,
      },
    ],
  });

  const blob = await Packer.toBlob(wordDoc);
  const filename = buildSafeDocxFilename(doc.cover.title);
  return { blob, filename };
}
