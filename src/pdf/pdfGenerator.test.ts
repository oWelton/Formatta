import { describe, expect, it } from 'vitest';
import { createDefaultDocument } from '../utils/storage';
import { buildAbntDocDefinition } from './pdfGenerator';

describe('buildAbntDocDefinition (NBR 14724)', () => {
  it('configura papel A4, margens exatas 3/3/2/2 cm e tipografia ABNT', () => {
    const doc = createDefaultDocument({
      institution: 'Universidade Exemplo',
      course: 'Biomedicina',
      author: 'Mariana Santos',
      city: 'São Paulo',
    });
    doc.cover.title = 'Relatório Prático';

    const def = buildAbntDocDefinition(doc);
    expect(def.pageSize).toBe('A4');
    expect(def.pageMargins).toEqual([85, 85, 56, 56]);
    expect(def.defaultStyle?.fontSize).toBe(12);
    expect(def.defaultStyle?.lineHeight).toBe(1.5);
    expect(def.defaultStyle?.font).toBe('LiberationSans');
  });

  it('oculta numeração na Capa, Folha de Rosto e Sumário e inicia contagem em 3 na Introdução', () => {
    const doc = createDefaultDocument();
    const def = buildAbntDocDefinition(doc);
    const header = def.header as (
      currentPage: number,
      pageCount: number,
      pageSize: unknown,
    ) => { text: string; fontSize?: number; alignment?: string };

    expect(header(1, 6, {})).toEqual({ text: '' }); // Capa
    expect(header(2, 6, {})).toEqual({ text: '' }); // Folha de Rosto
    expect(header(3, 6, {})).toEqual({ text: '' }); // Sumário

    const introHeader = header(4, 6, {});
    expect(introHeader.text).toBe('3'); // Folha de Rosto=1, Sumário=2, Introdução=3
    expect(introHeader.fontSize).toBe(10);
    expect(introHeader.alignment).toBe('right');
  });

  it('remove aspas e aplica recuo de 4 cm (113pt) em citações longas', () => {
    const doc = createDefaultDocument();
    doc.sections[0].blocks.push({
      id: 'cit_1',
      type: 'quote',
      text: '“Texto citado diretamente com mais de três linhas.”',
      citation: '(SILVA, 2024, p. 12)',
    });

    const def = buildAbntDocDefinition(doc);
    const content = def.content as unknown as Array<Record<string, unknown>>;
    const quoteNode = content.find(
      (n) =>
        typeof n.text === 'string' &&
        n.text.includes('Texto citado diretamente'),
    );

    expect(quoteNode).toBeDefined();
    expect(quoteNode?.text).toBe(
      'Texto citado diretamente com mais de três linhas. (SILVA, 2024, p. 12)',
    );
    expect(quoteNode?.fontSize).toBe(10);
    expect(quoteNode?.lineHeight).toBe(1.0);
    expect(quoteNode?.margin).toEqual([113, 10, 0, 10]);
  });

  it('gera Lista de Ilustrações e Anexos quando configurados', () => {
    const doc = createDefaultDocument();
    doc.includeLists = true;
    doc.sections[0].blocks.push({
      id: 'fig_1',
      type: 'figure',
      dataUrl: 'data:image/jpeg;base64,abc',
      caption: 'Lâmina 1',
      source: 'Autoria própria',
    });
    doc.annexes = [
      {
        id: 'anx_1',
        title: 'Ficha de Campo',
        dataUrl: 'data:image/jpeg;base64,xyz',
      },
    ];

    const def = buildAbntDocDefinition(doc);
    const content = def.content as unknown as Array<Record<string, unknown>>;
    const hasList = content.some(
      (n) =>
        Array.isArray(n.stack) &&
        (n.stack[0] as Record<string, unknown>)?.text === 'LISTA DE ILUSTRAÇÕES',
    );
    const hasAnnex = content.some((n) => n.text === 'ANEXO A – FICHA DE CAMPO');

    expect(hasList).toBe(true);
    expect(hasAnnex).toBe(true);
  });
});
