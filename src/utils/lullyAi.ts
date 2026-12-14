import type { AbntDocument, Section } from '../types/document';
import { lintAbntText } from './abntLinter';

export const MAX_LULLY_INPUT_CHARS = 1500;
export const LULLY_COOLDOWN_MS = 600;

export interface LullyMessage {
  role: 'user' | 'assistant';
  text: string;
}

export interface LullyOfflineContext {
  applyMode?: 'section' | 'abstract';
  targetSectionId?: string;
}

/**
 * Converte frases informais comuns em linguagem acadêmica impessoal (3ª pessoa)
 * e aplica o linter determinístico ABNT.
 */
export function formalizeAcademicText(rawText: string): string {
  let text = lintAbntText(rawText);

  const replacements: Array<[RegExp, string]> = [
    [/\b[Ee]u fiz\b/g, 'Realizou-se'],
    [/\b[Nn]ós fizemos\b/g, 'Realizou-se'],
    [/\b[Aa] gente fez\b/g, 'Realizou-se'],
    [/\b[Ee]u observei\b/g, 'Observou-se'],
    [/\b[Nn]ós observamos\b/g, 'Observou-se'],
    [/\b[Aa] gente observou\b/g, 'Observou-se'],
    [/\b[Ee]u analisei\b/g, 'Analisou-se'],
    [/\b[Nn]ós analisamos\b/g, 'Analisou-se'],
    [/\b[Ee]u utilizei\b/g, 'Utilizou-se'],
    [/\b[Nn]ós utilizamos\b/g, 'Utilizou-se'],
    [/\b[Ee]u usei\b/g, 'Empregou-se'],
    [/\b[Nn]ós usamos\b/g, 'Empregou-se'],
    [/\b[Ee]u concluí\b/g, 'Conclui-se'],
    [/\b[Nn]ós concluímos\b/g, 'Conclui-se'],
    [/\b[Dd]á pra ver que\b/g, 'Verifica-se que'],
    [/\b[Dd]á para ver que\b/g, 'Verifica-se que'],
    [/\b[Pp]ode-se ver que\b/g, 'Observa-se que'],
    [/\b[Nn]esse trabalho\b/g, 'Neste trabalho'],
    [/\b[Nn]essa prática\b/g, 'Nesta prática'],
    [/\bpra\b/gi, 'para'],
    [/\bpro\b/gi, 'para o'],
    [/\btá\b/gi, 'está'],
    [/\bvc\b/gi, 'você'],
    [/\bmuito bom\b/gi, 'satisfatório'],
    [/\bmuito boa\b/gi, 'satisfatória'],
    [/\bcoisa\b/gi, 'elemento'],
    [/\bcoisas\b/gi, 'elementos'],
  ];

  for (const [pattern, target] of replacements) {
    text = text.replace(pattern, target);
  }

  return lintAbntText(text);
}

function firstSentence(text: string): string {
  const clean = lintAbntText(text).replace(/\s+/g, ' ').trim();
  if (!clean) return '';
  const match = clean.match(/^(.{15,240}?[.!?])(?:\s|$)/);
  if (match) return match[1];
  return clean.length > 220 ? `${clean.slice(0, 217).trim()}...` : clean;
}

export function buildOfflineAbstract(doc: AbntDocument): string {
  const title = lintAbntText(doc.cover.title) || 'o tema proposto';
  const course = lintAbntText(doc.cover.course);
  const intro = doc.sections.find((s) => /introdu/i.test(s.title));
  const method = doc.sections.find((s) => /metodolog|materiais/i.test(s.title));
  const results = doc.sections.find((s) => /result|discuss/i.test(s.title));
  const conclusion = doc.sections.find((s) => /conclus|considera/i.test(s.title));

  const p1 = intro?.content.trim()
    ? firstSentence(intro.content)
    : `O presente trabalho aborda ${title}${course ? `, desenvolvido na disciplina de ${course}` : ''}, apresentando seus fundamentos e objetivos principais.`;

  const p2 = method?.content.trim()
    ? firstSentence(method.content)
    : 'A metodologia adotada consistiu em levantamento bibliográfico e/ou execução de procedimentos práticos estruturados.';

  const p3 = results?.content.trim()
    ? firstSentence(results.content)
    : 'Os resultados obtidos permitiram analisar os aspectos centrais do estudo de forma clara e objetiva.';

  const p4 = conclusion?.content.trim()
    ? firstSentence(conclusion.content)
    : 'Conclui-se que os objetivos propostos foram alcançados, contribuindo para a consolidação do conhecimento na área.';

  const rawKeywords = [
    ...title
      .split(/\s+/)
      .map((w) => w.replace(/[^a-zA-ZÀ-ÿ0-9-]/g, ''))
      .filter((w) => w.length > 4),
    ...(course
      ? course
          .split(/\s+/)
          .map((w) => w.replace(/[^a-zA-ZÀ-ÿ0-9-]/g, ''))
          .filter((w) => w.length > 4)
      : []),
  ];

  const uniqueKeywords = Array.from(
    new Set(rawKeywords.map((w) => w[0].toUpperCase() + w.slice(1).toLowerCase())),
  ).slice(0, 4);

  const keywordsLine =
    uniqueKeywords.length >= 2
      ? uniqueKeywords.join('. ') + '.'
      : 'Trabalho acadêmico. Metodologia. Análise.';

  return `${p1} ${p2} ${p3} ${p4}\nPalavras-chave: ${keywordsLine}`;
}

function buildSectionStarter(doc: AbntDocument, section?: Section): string {
  const title = lintAbntText(doc.cover.title) || '[Tema do Trabalho]';
  const course = lintAbntText(doc.cover.course) || '[Disciplina]';
  const secTitle = section?.title ?? 'Seção';

  if (/introdu/i.test(secTitle)) {
    return `O presente trabalho tem como tema "${title}", desenvolvido no âmbito da disciplina de ${course}. A relevância deste estudo justifica-se pela necessidade de compreender os conceitos fundamentais e suas aplicações práticas.\n\nNesse contexto, o objetivo principal consiste em analisar os aspectos centrais relacionados ao tema, apresentando os procedimentos adotados e os resultados obtidos ao longo da atividade.`;
  }

  if (/metodolog|materiais/i.test(secTitle)) {
    return `Para o desenvolvimento deste estudo sobre "${title}", adotou-se uma abordagem descritiva e experimental, seguindo os procedimentos orientados na disciplina de ${course}.\n\nInicialmente, realizou-se a organização dos materiais e a definição das etapas de execução. Em seguida, os dados observados foram registrados e analisados de forma sistemática.`;
  }

  if (/result|discuss/i.test(secTitle)) {
    return `A partir dos procedimentos realizados, observou-se que os dados obtidos demonstram relação direta com os conceitos teóricos estudados em ${course}.\n\nOs resultados evidenciam a importância do controle adequado das variáveis analisadas, confirmando as hipóteses iniciais e permitindo uma interpretação clara do fenômeno observado.`;
  }

  if (/conclus|considera/i.test(secTitle)) {
    return `Diante do exposto, conclui-se que os objetivos propostos para o estudo sobre "${title}" foram plenamente atingidos.\n\nA atividade proporcionou maior compreensão prática e teórica dos conteúdos abordados em ${course}, reforçando a importância da metodologia aplicada.`;
  }

  return `Nesta seção (${secTitle}), apresentam-se as informações e análises referentes a "${title}", estruturadas de forma clara e objetiva conforme as normas da ABNT.`;
}

function normalize(str: string): string {
  return str
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

export async function askLullyOffline(
  doc: AbntDocument,
  userPrompt: string,
  context?: LullyOfflineContext,
): Promise<string> {
  const cleanPrompt = userPrompt.trim().slice(0, MAX_LULLY_INPUT_CHARS);
  if (!cleanPrompt) {
    return 'Digite uma dúvida ou escolha um dos botões acima pra eu te ajudar! 💖';
  }

  const q = normalize(cleanPrompt);

  // Pequena pausa natural para a animação de digitação da Lully aparecer suavemente
  await new Promise((r) => window.setTimeout(r, 260));

  // 1. Quem é a Lully / Welton
  if (
    /\b(quem e voce|quem te criou|welton|seu nome|pra que voce serve|qual seu objetivo|intuito)\b/.test(
      q,
    )
  ) {
    return 'Oi! Eu sou a **Lully** 💖 Fui criada com muito carinho pelo **Welton** especialmente para facilitar sua vida nos trabalhos acadêmicos!\n\nMeu objetivo é cuidar das regras da ABNT, te ajudar a começar textos sem travar, formalizar anotações e deixar seus PDFs e Slides lindos — tudo 100% offline no seu celular!';
  }

  // 2. Formalizar / Melhorar seção específica
  if (
    context?.applyMode === 'section' ||
    /\b(melhorar|formalizar|reescrever|corrigir|revisar)\b/.test(q)
  ) {
    const targetSec =
      doc.sections.find((s) => s.id === context?.targetSectionId) ??
      doc.sections.find((s) => s.content.trim().length > 0) ??
      doc.sections[0];

    if (!targetSec) {
      return 'Adicione uma seção na aba Escrever primeiro que eu te ajudo a formalizar o texto! 💕';
    }

    if (!targetSec.content.trim()) {
      return buildSectionStarter(doc, targetSec);
    }

    return formalizeAcademicText(targetSec.content);
  }

  // 3. Gerar Resumo ABNT
  if (context?.applyMode === 'abstract' || /\bresumo\b/.test(q)) {
    return buildOfflineAbstract(doc);
  }

  // 4. Ideias / Como começar seções
  if (
    /\b(ideia|comecar|topico|introducao|metodologia|resultados|conclusao|resenha|escrever)\b/.test(
      q,
    )
  ) {
    let matchedSection = doc.sections[0];
    if (/metodolog|materiais/.test(q)) {
      matchedSection =
        doc.sections.find((s) => /metodolog|materiais/i.test(s.title)) ??
        matchedSection;
    } else if (/result|discuss/.test(q)) {
      matchedSection =
        doc.sections.find((s) => /result|discuss/i.test(s.title)) ??
        matchedSection;
    } else if (/conclus|considera/.test(q)) {
      matchedSection =
        doc.sections.find((s) => /conclus|considera/i.test(s.title)) ??
        matchedSection;
    } else if (/introdu/.test(q)) {
      matchedSection =
        doc.sections.find((s) => /introdu/i.test(s.title)) ?? matchedSection;
    }

    return buildSectionStarter(doc, matchedSection);
  }

  // 5. Dúvidas sobre Citações ABNT
  if (/\b(citac|citar|direta|indireta|aspas|recuo|4 cm|4cm)\b/.test(q)) {
    return '📚 **Como citar na ABNT de forma simples:**\n\n• **Citação indireta** (com suas palavras): cite autor e ano no texto, ex.: *Segundo Silva (2023), a prática facilita o aprendizado.*\n• **Citação direta curta** (até 3 linhas): coloque entre aspas no meio do parágrafo com a página, ex.: *Conforme Silva (2023, p. 14), "o método foi eficaz".*\n• **Citação direta longa** (mais de 3 linhas): use o botão **+ Citação Longa** dentro da seção aqui no Formatta! Ele já aplica recuo de 4 cm, fonte 10 e espaçamento simples sem aspas.';
  }

  // 6. Referências bibliográficas
  if (/\b(referenc|bibliograf|site|livro|artigo|link|url)\b/.test(q)) {
    return '📖 **Referências na ABNT (NBR 6023):**\n\nVocê não precisa decorar a ordem! Dentro de qualquer seção na aba **Escrever**, toque em **+ Referência**, preencha Autor, Título, Ano e o link (se for site).\n\nO Formatta já coloca tudo em **ordem alfabética** no final do PDF e adiciona a data de acesso automática (*Acesso em: ...*)!';
  }

  // 7. Formatação ABNT (margens, fonte, capa, sumário, figuras, tabelas)
  if (
    /\b(margem|margens|fonte|arial|times|capa|sumario|figura|foto|tabela|excel|medida|unidade|abnt|pagina|numeracao)\b/.test(
      q,
    )
  ) {
    return '📏 **Regras ABNT que o Formatta já faz por você:**\n\n• **Margens:** Superior e Esquerda `3 cm`, Inferior e Direita `2 cm`.\n• **Texto:** Fonte `12 pt` (Arial ou Times), justificado, espaçamento `1,5` e recuo de `1,25 cm`.\n• **Paginação:** Capa não conta; Folha de Rosto e Sumário contam mas não mostram número; o número aparece no canto superior direito a partir da **1. Introdução**.\n• **Fotos e Tabelas:** Use **+ Foto** ou **+ Tabela** (pode colar direto do Excel!) que a numeração e a fonte saem prontinhas.';
  }

  // 8. Como usar o app / PDF / Slides / Ensaio / WhatsApp
  if (/\b(pdf|slide|pptx|apresenta|ensaia|cronometro|whatsapp|baixar|salvar|backup|como usar)\b/.test(q)) {
    return '🎀 **Passo a passo rápido no Formatta:**\n\n1️⃣ **Capa:** Escolha o modelo (Relatório, Trabalho ou Resenha) e preencha seus dados — eles ficam salvos pros próximos!\n2️⃣ **Escrever:** Toque nas seções para digitar, colar fotos ou tabelas do Excel.\n3️⃣ **Exportar:** Veja a prévia real do PDF, baixe ou envie pro WhatsApp! Logo abaixo também dá pra gerar **Slides (.pptx)** com suas falas nas anotações e treinar no modo **Ensaiar Apresentação** com cronômetro.';
  }

  // 9. Resposta padrão acolhedora
  return 'Oi! Eu tô funcionando **100% offline** aqui no seu celular 💖 Posso te ajudar na hora com:\n\n• **✨ Formalizar texto:** toque em *Formalizar seção* ali em cima pra eu deixar seu texto em linguagem acadêmica.\n• **📝 Resumo ABNT:** toque em *Gerar Resumo ABNT* pra eu montar o resumo com palavras-chave.\n• **💡 Ideias pra começar:** pergunte *"me dê ideias para introdução"* (ou metodologia, resultados, conclusão).\n• **📚 Dúvidas da ABNT:** pergunte sobre citações, referências, margens, fotos ou tabelas!';
}
