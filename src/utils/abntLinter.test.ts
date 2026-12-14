import { describe, expect, it } from 'vitest';
import {
  countWordsAndPages,
  detectCommonTextIssues,
  formatAbntAccessDate,
  formatAbntAuthor,
  formatAbntReference,
  hasInlineCitations,
  lintAbntText,
  parseTableText,
  sortReferencesAlphabetically,
  suggestAuthorFromUrl,
} from './abntLinter';

describe('lintAbntText', () => {
  it('remove quebras de linha triplas e espaços múltiplos', () => {
    const input = 'Primeiro   parágrafo.\n\n\n\nSegundo    parágrafo.';
    expect(lintAbntText(input)).toBe('Primeiro parágrafo.\n\nSegundo parágrafo.');
  });

  it('corrige unidades do Sistema Internacional via Regex', () => {
    const input = 'Adicionou-se 10ml de reagente a 25ºC com massa de 5kg e 2,5cm de altura.';
    expect(lintAbntText(input)).toBe(
      'Adicionou-se 10 mL de reagente a 25 °C com massa de 5 kg e 2,5 cm de altura.',
    );
  });

  it('não corrompe preposição "a" em português nem URLs', () => {
    const input = 'O grupo tinha de 10 a 20 alunas em https://exemplo.com/10ml.';
    expect(lintAbntText(input)).toBe(
      'O grupo tinha de 10 a 20 alunas em https://exemplo.com/10ml.',
    );
  });

  it('corrige espaçamento antes e depois de pontuação básica', () => {
    const input = 'Resultado obtido ,sem falhas ;conforme esperado .';
    expect(lintAbntText(input)).toBe('Resultado obtido, sem falhas; conforme esperado.');
  });
});

describe('parseTableText', () => {
  it('converte texto colado do Excel separado por tabulação', () => {
    const raw = 'Amostra\tTemperatura\tVolume\nA1\t25ºC\t10ml\nA2\t30ºC\t15ml';
    expect(parseTableText(raw)).toEqual([
      ['Amostra', 'Temperatura', 'Volume'],
      ['A1', '25 °C', '10 mL'],
      ['A2', '30 °C', '15 mL'],
    ]);
  });

  it('converte CSV brasileiro separado por ponto-e-vírgula', () => {
    const raw = 'Item; Quantidade\nAçúcar; 5kg\nÁgua; 2l';
    expect(parseTableText(raw)).toEqual([
      ['Item', 'Quantidade'],
      ['Açúcar', '5 kg'],
      ['Água', '2 L'],
    ]);
  });
});

describe('referências ABNT NBR 6023', () => {
  it('formata data de acesso com abreviação ABNT (maio sem ponto)', () => {
    expect(formatAbntAccessDate(new Date(2026, 4, 5))).toBe('05 maio 2026');
    expect(formatAbntAccessDate(new Date(2026, 11, 14))).toBe('14 dez. 2026');
  });

  it('formata autor e referência com link e data de acesso', () => {
    expect(formatAbntAuthor('Maria da Silva')).toBe('SILVA, Maria da');
    const formatted = formatAbntReference({
      id: '1',
      author: 'Maria da Silva',
      title: 'Manual de Laboratório',
      year: '2025',
      url: 'https://exemplo.edu.br/manual',
      accessDate: '14 dez. 2026',
    });
    expect(formatted.fullPlainText).toBe(
      'SILVA, Maria da. Manual de Laboratório. 2025. Disponível em: https://exemplo.edu.br/manual. Acesso em: 14 dez. 2026.',
    );
  });

  it('ordena referências em ordem alfabética pelo sobrenome', () => {
    const sorted = sortReferencesAlphabetically([
      { id: '1', author: 'Carlos Souza', title: 'B', year: '2023' },
      { id: '2', author: 'Ana Almeida', title: 'A', year: '2024' },
    ]);
    expect(sorted.map((r) => r.id)).toEqual(['2', '1']);
  });
});

describe('countWordsAndPages', () => {
  it('conta palavras e estima páginas ABNT corretamente', () => {
    const { words, estimatedPages } = countWordsAndPages([
      'Palavra '.repeat(150).trim(),
      'Outra '.repeat(150).trim(),
    ]);
    expect(words).toBe(300);
    expect(estimatedPages).toBe(1);
  });
});

describe('suggestAuthorFromUrl e hasInlineCitations', () => {
  it('sugere autor institucional a partir da URL', () => {
    expect(suggestAuthorFromUrl('https://www.scielo.br/j/abc/123')).toBe('SCIELO');
    expect(suggestAuthorFromUrl('https://www.gov.br/saude/pt-br')).toBe('BRASIL');
  });

  it('detecta citações (AUTOR, 2024) no texto', () => {
    expect(hasInlineCitations(['Segundo (SILVA, 2024), o resultado...'])).toBe(true);
    expect(hasInlineCitations(['Texto sem citação alguma.'])).toBe(false);
  });
});

describe('detectCommonTextIssues', () => {
  it('detecta parênteses e aspas não fechados', () => {
    const issues = detectCommonTextIssues([
      {
        id: 'sec_1',
        title: 'Introdução',
        content: 'Segundo (SILVA, 2024, o texto "ficou aberto.',
        subsections: [],
      },
    ]);
    expect(issues.length).toBe(2);
    expect(issues[0].message).toContain('parênteses');
    expect(issues[1].message).toContain('aspas');
  });
});
