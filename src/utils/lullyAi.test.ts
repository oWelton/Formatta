import { describe, expect, it } from 'vitest';
import type { AbntDocument } from '../types/document';
import {
  analyzeSectionHealth,
  askLullyOffline,
  buildOfflineAbstract,
  formalizeAcademicText,
} from './lullyAi';

const SAMPLE_DOC: AbntDocument = {
  id: 'doc_test',
  updatedAt: Date.now(),
  font: 'sans',
  cover: {
    template: 'relatorio',
    institution: 'Universidade Federal Exemplo',
    course: 'Química Analítica',
    title: 'Titulação Ácido-Base em Amostras',
    subtitle: '',
    author: 'Maria Silva',
    authors: ['Maria Silva'],
    city: 'São Paulo',
    year: '2026',
    workNature: 'Relatório técnico',
  },
  abstract: { enabled: false, text: '', keywords: '' },
  sections: [
    {
      id: 'sec_intro',
      title: 'Introdução',
      content:
        'Eu fiz este experimento para analisar a acidez de amostras com 10ml de solução.',
      blocks: [],
      subsections: [],
    },
    {
      id: 'sec_met',
      title: 'Metodologia',
      content: '',
      blocks: [],
      subsections: [],
    },
  ],
  references: [],
  annexes: [],
};

describe('lullyAi (100% offline)', () => {
  it('formaliza texto informal para 3ª pessoa e corrige unidades ABNT', () => {
    const out = formalizeAcademicText(
      'Eu fiz a mistura pra ver e nós observamos 10ml a 25ºC. Na minha opinião, deu certo.',
    );
    expect(out).toContain('Realizou-se');
    expect(out).toContain('Observou-se');
    expect(out).toContain('10 mL');
    expect(out).toContain('25 °C');
    expect(out).toContain('Sob essa perspectiva');
    expect(out).toContain('obteve êxito');
  });

  it('detecta problemas comuns no Raio-X da seção', () => {
    const issues = analyzeSectionHealth('Nós fizemos o teste (sem fechar');
    expect(issues.some((i) => i.includes('1ª pessoa'))).toBe(true);
    expect(issues.some((i) => i.includes('parêntese'))).toBe(true);
  });

  it('gera Resumo ABNT com palavras-chave', () => {
    const res = buildOfflineAbstract(SAMPLE_DOC);
    expect(res).toContain('Palavras-chave:');
    expect(res.length).toBeGreaterThan(80);
  });

  it('responde sobre quem criou a Lully (Welton)', async () => {
    const reply = await askLullyOffline(SAMPLE_DOC, 'Quem te criou?');
    expect(reply).toContain('Welton');
    expect(reply).toContain('Lully');
  });

  it('entende dúvidas mesmo com erros de digitação', async () => {
    const citacao = await askLullyOffline(SAMPLE_DOC, 'como faz sitasao direta');
    expect(citacao).toContain('Citação');

    const anexo = await askLullyOffline(
      SAMPLE_DOC,
      'qual diferenca de anecso e apendice',
    );
    expect(anexo).toContain('Apêndice');
    expect(anexo).toContain('Anexo');
  });

  it('responde sobre apud, et al., conectivos, plágio e erro experimental', async () => {
    expect(await askLullyOffline(SAMPLE_DOC, 'o que é apud?')).toContain('apud');
    expect(
      await askLullyOffline(SAMPLE_DOC, 'como citar varios autores et al'),
    ).toContain('et al.');
    expect(await askLullyOffline(SAMPLE_DOC, 'quais conectivos usar?')).toContain(
      'Conectivos',
    );
    expect(
      await askLullyOffline(SAMPLE_DOC, 'como evitar plagio no trabalho'),
    ).toContain('plágio');
    expect(
      await askLullyOffline(SAMPLE_DOC, 'meu experimento deu errado no laboratorio'),
    ).toContain('divergência');
  });

  it('gera modelo pronto para Metodologia quando solicitado', async () => {
    const reply = await askLullyOffline(
      SAMPLE_DOC,
      'me dê ideias para começar metodologia',
    );
    expect(reply).toContain('Titulação Ácido-Base');
    expect(reply).toContain('Química Analítica');
  });
});
