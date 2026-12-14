import * as pdfMakeImported from 'pdfmake/build/pdfmake';
import type {
  Content,
  TableCell,
  TDocumentDefinitions,
} from 'pdfmake/interfaces';
import type {
  AbntDocument,
  FontChoice,
  SectionBlock,
} from '../types/document';
import {
  formatAbntReference,
  lintAbntText,
  sortReferencesAlphabetically,
} from '../utils/abntLinter';
import { getDefaultWorkNature } from '../utils/storage';

// Conversões ABNT exatas (1 cm ≈ 28.3465 pt)
const MARGIN_TOP = 85; // 3 cm
const MARGIN_LEFT = 85; // 3 cm
const MARGIN_BOTTOM = 56; // 2 cm
const MARGIN_RIGHT = 56; // 2 cm
const FIRST_LINE_INDENT = 35; // 1.25 cm
const LONG_QUOTE_INDENT = 113; // 4 cm

const loadedFontsCache = new Set<FontChoice>();

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  const chunkSize = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary);
}

async function fetchFontAsBase64(filename: string): Promise<string> {
  const baseUrl = import.meta.env.BASE_URL || '/';
  const normalizedBase = baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`;
  const response = await fetch(`${normalizedBase}fonts/${filename}`);
  if (!response.ok) {
    throw new Error(`Não foi possível carregar a fonte offline: ${filename}`);
  }
  const buffer = await response.arrayBuffer();
  return arrayBufferToBase64(buffer);
}

interface PdfMakeModule {
  createPdf: typeof import('pdfmake/build/pdfmake').createPdf;
  addVirtualFileSystem: typeof import('pdfmake/build/pdfmake').addVirtualFileSystem;
  addFonts: typeof import('pdfmake/build/pdfmake').addFonts;
}

async function getPdfMakeInstance(fontChoice: FontChoice): Promise<PdfMakeModule> {
  const pdfMake = (
    'default' in pdfMakeImported && pdfMakeImported.default
      ? pdfMakeImported.default
      : pdfMakeImported
  ) as unknown as PdfMakeModule;

  if (!loadedFontsCache.has(fontChoice)) {
    const familyPrefix =
      fontChoice === 'serif' ? 'LiberationSerif' : 'LiberationSans';
    const fontKey = fontChoice === 'serif' ? 'LiberationSerif' : 'LiberationSans';

    const files = {
      normal: `${familyPrefix}-Regular.ttf`,
      bold: `${familyPrefix}-Bold.ttf`,
      italics: `${familyPrefix}-Italic.ttf`,
      bolditalics: `${familyPrefix}-BoldItalic.ttf`,
    };

    const [normalB64, boldB64, italicsB64, boldItalicsB64] = await Promise.all([
      fetchFontAsBase64(files.normal),
      fetchFontAsBase64(files.bold),
      fetchFontAsBase64(files.italics),
      fetchFontAsBase64(files.bolditalics),
    ]);

    pdfMake.addVirtualFileSystem({
      [files.normal]: normalB64,
      [files.bold]: boldB64,
      [files.italics]: italicsB64,
      [files.bolditalics]: boldItalicsB64,
    });

    pdfMake.addFonts({
      [fontKey]: {
        normal: files.normal,
        bold: files.bold,
        italics: files.italics,
        bolditalics: files.bolditalics,
      },
    });

    loadedFontsCache.add(fontChoice);
  }

  return pdfMake;
}

function buildParagraphNodes(rawText: string): Content[] {
  const cleaned = lintAbntText(rawText);
  if (!cleaned) return [];

  const paragraphs = cleaned
    .split(/\n+/)
    .map((p) => p.trim())
    .filter((p) => p.length > 0);

  return paragraphs.map((paragraph) => ({
    text: paragraph,
    alignment: 'justify' as const,
    leadingIndent: FIRST_LINE_INDENT,
    fontSize: 12,
    lineHeight: 1.5,
    margin: [0, 0, 0, 6] as [number, number, number, number],
  }));
}

interface Counters {
  figure: number;
  table: number;
}

function buildBlockNodes(blocks: SectionBlock[], counters: Counters): Content[] {
  const nodes: Content[] = [];

  for (const block of blocks) {
    if (block.type === 'figure') {
      if (!block.dataUrl) continue;
      counters.figure += 1;
      const caption = lintAbntText(block.caption) || 'Imagem ilustrativa';
      const source = lintAbntText(block.source) || 'Autoria própria';
      const sourceText = /^fonte\s*:/i.test(source)
        ? source
        : `Fonte: ${source.replace(/\.+$/, '')}.`;

      nodes.push({
        unbreakable: true,
        margin: [0, 12, 0, 12],
        stack: [
          {
            id: `abnt-fig-${counters.figure}`,
            text: [
              { text: `Figura ${counters.figure}`, bold: true },
              ` – ${caption}`,
            ],
            alignment: 'center',
            fontSize: 10,
            lineHeight: 1.15,
            margin: [0, 0, 0, 6],
          } as Content,
          {
            image: block.dataUrl,
            fit: [430, 310],
            alignment: 'center',
          },
          {
            text: sourceText,
            alignment: 'center',
            fontSize: 10,
            lineHeight: 1.15,
            margin: [0, 6, 0, 0],
          },
        ],
      });
    } else if (block.type === 'table') {
      if (!block.rows || block.rows.length === 0) continue;
      counters.table += 1;
      const title = lintAbntText(block.title) || 'Dados levantados';
      const source = lintAbntText(block.source) || 'Autoria própria';
      const sourceText = /^fonte\s*:/i.test(source)
        ? source
        : `Fonte: ${source.replace(/\.+$/, '')}.`;

      const colCount = block.rows[0].length;
      const widths = Array.from({ length: colCount }, () => '*');

      const body: TableCell[][] = block.rows.map((row, rowIndex) =>
        row.map((cell) => ({
          text: lintAbntText(cell),
          bold: rowIndex === 0,
          fontSize: 10,
          lineHeight: 1.15,
          alignment: rowIndex === 0 ? ('center' as const) : ('left' as const),
        })),
      );

      nodes.push({
        unbreakable: block.rows.length <= 12,
        margin: [0, 12, 0, 12],
        stack: [
          {
            id: `abnt-tbl-${counters.table}`,
            text: [
              { text: `Tabela ${counters.table}`, bold: true },
              ` – ${title}`,
            ],
            alignment: 'center',
            fontSize: 10,
            lineHeight: 1.15,
            margin: [0, 0, 0, 6],
          } as Content,
          {
            table: {
              headerRows: 1,
              widths,
              body,
            },
            layout: {
              // Padrão ABNT/IBGE: laterais abertas (sem linhas verticais),
              // linha horizontal no topo, abaixo do cabeçalho e na base
              vLineWidth: () => 0,
              hLineWidth: (i, node) =>
                i === 0 || i === 1 || i === node.table.body.length ? 0.8 : 0,
              hLineColor: () => '#000000',
              paddingLeft: () => 6,
              paddingRight: () => 6,
              paddingTop: () => 4,
              paddingBottom: () => 4,
            },
          },
          {
            text: sourceText,
            alignment: 'center',
            fontSize: 10,
            lineHeight: 1.15,
            margin: [0, 6, 0, 0],
          },
        ],
      });
    } else if (block.type === 'quote') {
      // Citação longa (>3 linhas): recuo 4 cm, fonte 10, espaçamento simples, sem aspas
      const quoteBody = lintAbntText(block.text)
        .replace(/^[""“”'«»]+/, '')
        .replace(/[""“”'«»]+$/, '')
        .trim();
      if (!quoteBody) continue;

      const citation = lintAbntText(block.citation).trim();
      const fullQuote = citation ? `${quoteBody} ${citation}` : quoteBody;

      nodes.push({
        text: fullQuote,
        fontSize: 10,
        lineHeight: 1.0,
        alignment: 'justify',
        margin: [LONG_QUOTE_INDENT, 10, 0, 10],
      });
    }
  }

  return nodes;
}

/**
 * Monta a definição completa do PDF seguindo a ABNT NBR 14724.
 * Exportada separadamente para permitir testes unitários determinísticos.
 */
export function buildAbntDocDefinition(
  doc: AbntDocument,
  abntPageMap?: Record<string, number>,
  capturePageMap?: Record<string, number>,
): TDocumentDefinitions {
  const fontKey = doc.font === 'serif' ? 'LiberationSerif' : 'LiberationSans';

  const institution =
    lintAbntText(doc.cover.institution).toUpperCase() || 'INSTITUIÇÃO DE ENSINO';
  const course = lintAbntText(doc.cover.course).toUpperCase();
  const rawAuthors =
    Array.isArray(doc.cover.authors) && doc.cover.authors.length > 0
      ? doc.cover.authors
      : [doc.cover.author];
  const cleanedAuthors = rawAuthors
    .map((a) => lintAbntText(a).toUpperCase())
    .filter(Boolean)
    .sort((a, b) => a.localeCompare(b, 'pt-BR', { sensitivity: 'base' }));
  const author =
    cleanedAuthors.length > 0 ? cleanedAuthors.join('\n') : 'NOME DA AUTORA';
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

  const buildTitleNode = (): Content =>
    subtitle
      ? {
          text: [
            { text: `${title}: `, bold: true },
            { text: subtitle, bold: false },
          ],
          alignment: 'center',
          fontSize: 12,
          lineHeight: 1.5,
        }
      : {
          text: title,
          bold: true,
          alignment: 'center',
          fontSize: 12,
          lineHeight: 1.5,
        };

  const content: Content[] = [];

  // 1. CAPA (Página 1 do PDF — não entra na contagem ABNT)
  content.push({
    table: {
      widths: ['*'],
      heights: [190, 420, 75],
      body: [
        [
          {
            stack: [
              { text: institution, bold: true, alignment: 'center', fontSize: 12 },
              ...(course
                ? [
                    {
                      text: course,
                      alignment: 'center' as const,
                      fontSize: 12,
                      margin: [0, 4, 0, 0] as [number, number, number, number],
                    },
                  ]
                : []),
              {
                text: author,
                alignment: 'center',
                fontSize: 12,
                margin: [0, 56, 0, 0],
              },
            ],
          },
        ],
        [
          {
            stack: [buildTitleNode()],
            margin: [0, 145, 0, 0],
          },
        ],
        [
          {
            stack: [
              { text: city, alignment: 'center', fontSize: 12 },
              { text: year, alignment: 'center', fontSize: 12, margin: [0, 2, 0, 0] },
            ],
            margin: [0, 30, 0, 0],
          },
        ],
      ],
    },
    layout: 'noBorders',
    pageBreak: 'after',
  });

  // 2. FOLHA DE ROSTO (Página 2 do PDF — entra na contagem como p. 1, sem exibir)
  content.push({
    table: {
      widths: ['*'],
      heights: [150, 460, 75],
      body: [
        [
          {
            text: author,
            alignment: 'center',
            fontSize: 12,
          },
        ],
        [
          {
            stack: [
              { stack: [buildTitleNode()], margin: [0, 90, 0, 0] },
              {
                text: workNature,
                fontSize: 10,
                lineHeight: 1.0,
                alignment: 'justify',
                margin: [226, 54, 0, 0], // Recuo de ~8 cm à direita (NBR 14724)
              },
            ],
          },
        ],
        [
          {
            stack: [
              { text: city, alignment: 'center', fontSize: 12 },
              { text: year, alignment: 'center', fontSize: 12, margin: [0, 2, 0, 0] },
            ],
            margin: [0, 30, 0, 0],
          },
        ],
      ],
    },
    layout: 'noBorders',
    pageBreak: 'after',
  });

  // 2.5. RESUMO (Opcional — página dedicada antes do Sumário, espaçamento simples, sem recuo)
  const hasAbstract = Boolean(
    doc.abstract?.enabled && lintAbntText(doc.abstract.text).trim(),
  );
  if (hasAbstract && doc.abstract) {
    const abstractText = lintAbntText(doc.abstract.text);
    const abstractKeywords = lintAbntText(doc.abstract.keywords);

    content.push({
      stack: [
        {
          text: 'RESUMO',
          bold: true,
          fontSize: 12,
          alignment: 'center',
          margin: [0, 0, 0, 24],
        },
        {
          text: abstractText,
          fontSize: 12,
          lineHeight: 1.0,
          alignment: 'justify',
          margin: [0, 0, 0, 14],
        },
        ...(abstractKeywords
          ? [
              {
                text: [
                  { text: 'Palavras-chave: ', bold: true },
                  { text: abstractKeywords },
                ],
                fontSize: 12,
                lineHeight: 1.0,
                alignment: 'left' as const,
              },
            ]
          : []),
      ],
      pageBreak: 'after',
    });
  }

  // Pré-calcula entradas de Figuras, Tabelas e Sumário para o modo sincronizado (Pass 2)
  const figureEntries: Array<{ id: string; label: string }> = [];
  const tableEntries: Array<{ id: string; label: string }> = [];
  let figPreCount = 0;
  let tblPreCount = 0;

  for (const sec of doc.sections) {
    const allBlocks = [
      ...sec.blocks,
      ...sec.subsections.flatMap((sub) => sub.blocks),
    ];
    for (const b of allBlocks) {
      if (b.type === 'figure' && b.dataUrl) {
        figPreCount += 1;
        figureEntries.push({
          id: `abnt-fig-${figPreCount}`,
          label: `Figura ${figPreCount} – ${lintAbntText(b.caption) || 'Imagem ilustrativa'}`,
        });
      } else if (b.type === 'table' && b.rows.length > 0) {
        tblPreCount += 1;
        tableEntries.push({
          id: `abnt-tbl-${tblPreCount}`,
          label: `Tabela ${tblPreCount} – ${lintAbntText(b.title) || 'Dados levantados'}`,
        });
      }
    }
  }

  const buildAbntListPage = (
    listTitle: string,
    entries: Array<{ id: string; label: string; bold?: boolean; indent?: number }>,
  ): Content => ({
    stack: [
      {
        text: listTitle,
        alignment: 'center',
        bold: true,
        fontSize: 12,
        margin: [0, 0, 0, 24],
      },
      {
        table: {
          widths: ['*', 'auto'],
          body: entries.map((entry) => [
            {
              text: entry.label,
              bold: Boolean(entry.bold),
              fontSize: 12,
              margin: [entry.indent ?? 0, 3, 8, 3] as [
                number,
                number,
                number,
                number,
              ],
            },
            {
              text: abntPageMap ? String(abntPageMap[entry.id] ?? '') : '',
              fontSize: 12,
              alignment: 'right' as const,
              margin: [8, 3, 0, 3] as [number, number, number, number],
            },
          ]),
        },
        layout: {
          vLineWidth: () => 0,
          hLineWidth: (i, node) =>
            i > 0 && i < node.table.body.length ? 0.3 : 0,
          hLineColor: () => '#D1D5DB',
          paddingLeft: () => 0,
          paddingRight: () => 0,
          paddingTop: () => 1,
          paddingBottom: () => 1,
        },
      },
    ],
    pageBreak: 'after',
  });

  if (doc.includeLists && figureEntries.length > 0) {
    content.push(buildAbntListPage('LISTA DE ILUSTRAÇÕES', figureEntries));
  }

  if (doc.includeLists && tableEntries.length > 0) {
    content.push(buildAbntListPage('LISTA DE TABELAS', tableEntries));
  }

  const sortedRefs = sortReferencesAlphabetically(doc.references);
  const validAnnexes = (doc.annexes ?? []).filter((a) => Boolean(a.dataUrl));

  const tocEntries: Array<{
    id: string;
    label: string;
    bold: boolean;
    indent: number;
  }> = [];

  doc.sections.forEach((section, secIndex) => {
    const secNumber = secIndex + 1;
    const secTitle =
      lintAbntText(section.title).toUpperCase() || `SEÇÃO ${secNumber}`;
    const secId = secIndex === 0 ? 'abnt-intro-start' : `abnt-sec-${secIndex}`;
    tocEntries.push({
      id: secId,
      label: `${secNumber} ${secTitle}`,
      bold: true,
      indent: 0,
    });

    section.subsections.forEach((sub, subIndex) => {
      const subNumber = `${secNumber}.${subIndex + 1}`;
      const subTitle = lintAbntText(sub.title) || `Subseção ${subNumber}`;
      tocEntries.push({
        id: `abnt-sub-${secIndex}-${subIndex}`,
        label: `${subNumber} ${subTitle}`,
        bold: false,
        indent: 14,
      });
    });
  });

  if (sortedRefs.length > 0) {
    tocEntries.push({
      id: 'abnt-refs',
      label: 'REFERÊNCIAS',
      bold: true,
      indent: 0,
    });
  }

  validAnnexes.forEach((annex, idx) => {
    const letter = String.fromCharCode(65 + idx);
    const annexTitle =
      lintAbntText(annex.title).toUpperCase() || `DOCUMENTO ${letter}`;
    tocEntries.push({
      id: `abnt-annex-${idx}`,
      label: `ANEXO ${letter} – ${annexTitle}`,
      bold: true,
      indent: 0,
    });
  });

  // 3. SUMÁRIO AUTOMÁTICO (entra na contagem sequencial, sem exibir número)
  if (abntPageMap) {
    content.push({
      stack: [
        {
          text: 'SUMÁRIO',
          alignment: 'center',
          bold: true,
          fontSize: 12,
          margin: [0, 0, 0, 24],
        },
        {
          table: {
            widths: ['*', 'auto'],
            body: tocEntries.map((entry) => [
              {
                text: entry.label,
                bold: entry.bold,
                fontSize: 12,
                margin: [entry.indent, 3, 8, 3] as [
                  number,
                  number,
                  number,
                  number,
                ],
              },
              {
                text: String(abntPageMap[entry.id] ?? ''),
                fontSize: 12,
                alignment: 'right' as const,
                margin: [8, 3, 0, 3] as [number, number, number, number],
              },
            ]),
          },
          layout: {
            vLineWidth: () => 0,
            hLineWidth: (i, node) =>
              i > 0 && i < node.table.body.length ? 0.3 : 0,
            hLineColor: () => '#D1D5DB',
            paddingLeft: () => 0,
            paddingRight: () => 0,
            paddingTop: () => 1,
            paddingBottom: () => 1,
          },
        },
      ],
      pageBreak: 'after',
    });
  } else {
    content.push({
      toc: {
        id: 'abntToc',
        title: {
          text: 'SUMÁRIO',
          alignment: 'center',
          bold: true,
          fontSize: 12,
          margin: [0, 0, 0, 24],
        },
        textStyle: { fontSize: 12 },
        numberStyle: { fontSize: 12 },
        textMargin: [0, 3, 0, 3],
      },
      pageBreak: 'after',
    });
  }

  // 4. SEÇÕES TEXTUAIS (a partir daqui a numeração visível é exibida no canto superior direito)
  const counters: Counters = { figure: 0, table: 0 };

  doc.sections.forEach((section, secIndex) => {
    const secNumber = secIndex + 1;
    const secTitle = lintAbntText(section.title).toUpperCase() || `SEÇÃO ${secNumber}`;
    const headingText = `${secNumber} ${secTitle}`;
    const secId = secIndex === 0 ? 'abnt-intro-start' : `abnt-sec-${secIndex}`;

    // Título primário (MAIÚSCULAS e NEGRITO, alinhado à esquerda)
    content.push({
      id: secId,
      text: headingText,
      bold: true,
      fontSize: 12,
      alignment: 'left',
      margin: secIndex === 0 ? [0, 0, 0, 12] : [0, 18, 0, 12],
      tocItem: 'abntToc',
      tocStyle: { bold: true, fontSize: 12 },
      tocNumberStyle: { bold: false, fontSize: 12 },
    });

    content.push(...buildParagraphNodes(section.content));
    content.push(...buildBlockNodes(section.blocks, counters));

    section.subsections.forEach((sub, subIndex) => {
      const subNumber = `${secNumber}.${subIndex + 1}`;
      const subTitle = lintAbntText(sub.title) || `Subseção ${subNumber}`;
      const subHeadingText = `${subNumber} ${subTitle}`;

      // Título secundário (Negrito, capitalização normal)
      content.push({
        id: `abnt-sub-${secIndex}-${subIndex}`,
        text: subHeadingText,
        bold: true,
        fontSize: 12,
        alignment: 'left',
        margin: [0, 14, 0, 10],
        tocItem: 'abntToc',
        tocStyle: { bold: false, fontSize: 12 },
        tocNumberStyle: { bold: false, fontSize: 12 },
        tocMargin: [14, 2, 0, 2],
      });

      content.push(...buildParagraphNodes(sub.content));
      content.push(...buildBlockNodes(sub.blocks, counters));
    });
  });

  // 5. REFERÊNCIAS (se houver ao menos 1 referência)
  if (sortedRefs.length > 0) {
    content.push({
      id: 'abnt-refs',
      text: 'REFERÊNCIAS',
      bold: true,
      fontSize: 12,
      alignment: 'center',
      pageBreak: 'before',
      margin: [0, 0, 0, 18],
      tocItem: 'abntToc',
      tocStyle: { bold: true, fontSize: 12 },
      tocNumberStyle: { bold: false, fontSize: 12 },
    });

    for (const ref of sortedRefs) {
      const parts = formatAbntReference(ref);
      content.push({
        text: [
          { text: `${parts.author}. ` },
          { text: parts.title, bold: true },
          { text: parts.rest },
        ],
        alignment: 'left',
        fontSize: 12,
        lineHeight: 1.0,
        margin: [0, 0, 0, 12],
      });
    }
  }

  // 6. ANEXOS (ANEXO A, ANEXO B...) após as Referências
  validAnnexes.forEach((annex, idx) => {
    const letter = String.fromCharCode(65 + idx);
    const annexTitle =
      lintAbntText(annex.title).toUpperCase() || `DOCUMENTO ${letter}`;
    content.push({
      id: `abnt-annex-${idx}`,
      text: `ANEXO ${letter} – ${annexTitle}`,
      bold: true,
      fontSize: 12,
      alignment: 'center',
      pageBreak: 'before',
      margin: [0, 0, 0, 18],
      tocItem: 'abntToc',
      tocStyle: { bold: true, fontSize: 12 },
      tocNumberStyle: { bold: false, fontSize: 12 },
    });
    content.push({
      image: annex.dataUrl,
      fit: [450, 620],
      alignment: 'center',
    });
  });

  // Rastreamento dinâmico da página onde "1 INTRODUÇÃO" começa (caso o sumário ocupe mais de 1 página)
  let introStartPage = hasAbstract ? 5 : 4;

  const docDefinition: TDocumentDefinitions = {
    pageSize: 'A4',
    pageMargins: [MARGIN_LEFT, MARGIN_TOP, MARGIN_RIGHT, MARGIN_BOTTOM],
    info: {
      title: lintAbntText(doc.cover.title) || 'Trabalho ABNT',
      author: lintAbntText(doc.cover.author) || 'Formatta',
      creator: 'Formatta',
      producer: 'Formatta (pdfmake)',
    },
    defaultStyle: {
      font: fontKey,
      fontSize: 12,
      lineHeight: 1.5,
      color: '#000000',
    },
    pageBreakBefore: (currentNode) => {
      if (
        currentNode.id &&
        currentNode.startPosition &&
        typeof currentNode.startPosition.pageNumber === 'number'
      ) {
        if (currentNode.id === 'abnt-intro-start') {
          introStartPage = currentNode.startPosition.pageNumber;
        }
        if (capturePageMap) {
          capturePageMap[currentNode.id] =
            currentNode.startPosition.pageNumber - 1;
        }
      }
      return false;
    },
    header: (currentPage) => {
      // Capa (pág. 1 do PDF) não conta.
      // Folha de Rosto, Resumo e Sumário contam sequencialmente, mas NÃO exibem numeração.
      // A numeração visível aparece no canto superior direito (fonte 10 pt) a partir de 1. INTRODUÇÃO.
      if (currentPage < introStartPage) {
        return { text: '' };
      }
      const abntPageNumber = currentPage - 1;
      return {
        text: String(abntPageNumber),
        alignment: 'right',
        fontSize: 10,
        margin: [0, 42, MARGIN_RIGHT, 0],
      };
    },
    content,
  };

  return docDefinition;
}

function buildSafeFilename(title: string): string {
  const clean = lintAbntText(title)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '_')
    .slice(0, 48);

  return clean ? `${clean}_ABNT.pdf` : 'trabalho_ABNT.pdf';
}

export async function generateAbntPdfBlob(
  doc: AbntDocument,
): Promise<{ blob: Blob; filename: string }> {
  const pdfMake = await getPdfMakeInstance(doc.font);
  const filename = buildSafeFilename(doc.cover.title);

  // Passagem 1: mede as páginas exatas de cada título no padrão ABNT (página física - 1)
  const capturedMap: Record<string, number> = {};
  const pass1Def = buildAbntDocDefinition(doc, undefined, capturedMap);
  await pdfMake.createPdf(pass1Def).getBuffer();

  // Passagem 2: gera o PDF final com o Sumário 100% sincronizado com a numeração visível
  const pass2Def = buildAbntDocDefinition(doc, capturedMap);
  const blob = await pdfMake.createPdf(pass2Def).getBlob();
  return { blob, filename };
}

export function triggerPdfDownload(blob: Blob, filename: string): void {
  const blobUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = blobUrl;
  link.download = filename;
  link.rel = 'noopener';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(blobUrl), 10_000);
}

export async function generateAndDownloadAbntPdf(
  doc: AbntDocument,
): Promise<string> {
  const { blob, filename } = await generateAbntPdfBlob(doc);
  triggerPdfDownload(blob, filename);
  return filename;
}
