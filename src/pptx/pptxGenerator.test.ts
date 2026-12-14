import { describe, expect, it } from 'vitest';
import { createDefaultSections } from '../utils/storage';
import {
  SLIDE_PALETTES,
  extractSlideBullets,
  planSectionSlides,
} from './pptxGenerator';

describe('pptxGenerator (conversão determinística para slides)', () => {
  it('extrai primeiras frases e limita cada tópico a 160 caracteres', () => {
    const longSentence = `${'Palavra '.repeat(35).trim()}. Segunda frase ignorada.`;
    const bullets = extractSlideBullets([
      `${longSentence}\n\nSegundo parágrafo curto. Outra frase.`,
    ]);

    expect(bullets).toHaveLength(2);
    expect(bullets[0].length).toBeLessThanOrEqual(160);
    expect(bullets[0].endsWith('...')).toBe(true);
    expect(bullets[1]).toBe('Segundo parágrafo curto.');
  });

  it('divide seções com mais de 4 tópicos e associa figuras/tabelas para layout em 2 colunas', () => {
    const sections = createDefaultSections('relatorio');
    sections[0].content = [
      'Primeiro parágrafo de introdução.',
      'Segundo parágrafo de introdução.',
      'Terceiro parágrafo de introdução.',
      'Quarto parágrafo de introdução.',
      'Quinto parágrafo vai para o slide seguinte.',
    ].join('\n\n');

    sections[0].blocks.push({
      id: 'fig_1',
      type: 'figure',
      dataUrl: 'data:image/jpeg;base64,abc',
      caption: 'Lâmina observada',
      source: 'Autoria própria',
    });

    const slides = planSectionSlides(sections);
    expect(slides).toHaveLength(2);
    expect(slides[0].title).toBe('1. INTRODUÇÃO');
    expect(slides[0].bullets).toHaveLength(4);
    expect(slides[0].media?.kind).toBe('figure');
    expect(slides[0].speakerNotes).toContain('Primeiro parágrafo de introdução.');
    expect(slides[0].speakerNotes).toContain('Figura 1: Lâmina observada');

    expect(slides[1].title).toBe('1. INTRODUÇÃO (cont.)');
    expect(slides[1].bullets).toHaveLength(1);
    expect(slides[1].media).toBeUndefined();
  });

  it('define as 3 paletas de cores pedidas', () => {
    expect(SLIDE_PALETTES['soft-pink'].bg).toBe('FFF9FB');
    expect(SLIDE_PALETTES['soft-pink'].accent).toBe('DB2777');
    expect(SLIDE_PALETTES['academic-navy'].bg).toBe('FFFFFF');
    expect(SLIDE_PALETTES['academic-navy'].accent).toBe('1E3A8A');
    expect(SLIDE_PALETTES['minimal-slate'].bg).toBe('F8FAFC');
    expect(SLIDE_PALETTES['minimal-slate'].accent).toBe('334155');
  });
});
