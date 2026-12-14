import type { AbntDocument, Section } from '../types/document';
import { lintAbntText } from './abntLinter';

export const MAX_LULLY_INPUT_CHARS = 1500;
export const LULLY_COOLDOWN_MS = 500;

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
    [/\b[Ee]u acho que\b/g, 'Considera-se que'],
    [/\b[Ee]u penso que\b/g, 'Infere-se que'],
    [/\b[Nn]a minha opinião,?\s*/g, 'Sob essa perspectiva, '],
    [/\b[Aa]o meu ver,?\s*/g, 'Sob essa ótica, '],
    [/\b[Dd]á pra ver que\b/g, 'Verifica-se que'],
    [/\b[Dd]á para ver que\b/g, 'Verifica-se que'],
    [/\b[Pp]ode-se ver que\b/g, 'Observa-se que'],
    [/\b[Dd]eu certo\b/g, 'obteve êxito'],
    [/\b[Nn]ão deu certo\b/g, 'não atingiu o resultado esperado'],
    [/\b[Hh]oje em dia\b/g, 'Atualmente'],
    [/\b[Nn]os dias de hoje\b/g, 'Contemporaneamente'],
    [/\b[Nn]esse trabalho\b/g, 'Neste trabalho'],
    [/\b[Nn]essa prática\b/g, 'Nesta prática'],
    [/\b[Tt]ipo assim,?\s*/g, 'isto é, '],
    [/\bpra\b/gi, 'para'],
    [/\bpro\b/gi, 'para o'],
    [/\btá\b/gi, 'está'],
    [/\bvc\b/gi, 'você'],
    [/\bpq\b/gi, 'porque'],
    [/\btbm?\b/gi, 'também'],
    [/\bmsm\b/gi, 'mesmo'],
    [/\bmuito bom\b/gi, 'satisfatório'],
    [/\bmuito boa\b/gi, 'satisfatória'],
    [/\bbem legal\b/gi, 'relevante'],
    [/\bmuita coisa\b/gi, 'diversos aspectos'],
    [/\bvárias coisas\b/gi, 'diversos elementos'],
    [/\bcoisas\b/gi, 'elementos'],
    [/\bcoisa\b/gi, 'elemento'],
  ];

  for (const [pattern, target] of replacements) {
    text = text.replace(pattern, target);
  }

  return lintAbntText(text);
}

/**
 * Raio-X rápido de uma seção para apontar melhorias acadêmicas.
 */
export function analyzeSectionHealth(rawText: string): string[] {
  const issues: string[] = [];
  const trimmed = rawText.trim();
  if (!trimmed) {
    return ['A seção ainda está vazia. Use "Modelo pronto" para começar sem travar!'];
  }

  const words = trimmed.split(/\s+/).filter(Boolean);
  if (words.length < 25) {
    issues.push('O texto está bem curtinho — tente detalhar um pouco mais o "como" e o "porquê".');
  }

  if (/\b(eu|nós|nosso|nossa|meu|minha|a gente)\b/i.test(trimmed)) {
    issues.push('Encontrei palavras em 1ª pessoa ("eu/nós/meu"). Use "Formalizar seção" para deixar impessoal!');
  }

  const sentences = trimmed.split(/[.!?]+/).filter((s) => s.trim().length > 0);
  const hasLongSentence = sentences.some(
    (s) => s.trim().split(/\s+/).length > 45,
  );
  if (hasLongSentence) {
    issues.push('Há frases com mais de 45 palavras. Dividir em duas frases deixa a leitura muito mais clara.');
  }

  const openParens = (trimmed.match(/\(/g) ?? []).length;
  const closeParens = (trimmed.match(/\)/g) ?? []).length;
  if (openParens !== closeParens) {
    issues.push('Parece haver um parêntese aberto sem fechar.');
  }

  if (issues.length === 0) {
    issues.push('Seu texto está bem estruturado, claro e adequado para o padrão acadêmico! 💖');
  }

  return issues;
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
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\w\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function editDistanceAtMostOne(a: string, b: string): boolean {
  if (a === b) return true;
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  let j = 0;
  let edits = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      i++;
      j++;
    } else {
      edits++;
      if (edits > 1) return false;
      if (a.length > b.length) i++;
      else if (b.length > a.length) j++;
      else {
        i++;
        j++;
      }
    }
  }
  if (i < a.length || j < b.length) edits++;
  return edits <= 1;
}

function scoreKeywords(
  normalizedQuery: string,
  queryWords: string[],
  keywords: string[],
): number {
  let score = 0;
  for (const kw of keywords) {
    if (kw.includes(' ')) {
      if (normalizedQuery.includes(kw)) score += 4;
      continue;
    }
    if (queryWords.includes(kw)) {
      score += 3;
      continue;
    }
    if (kw.length >= 4 && normalizedQuery.includes(kw)) {
      score += 2;
      continue;
    }
    if (
      kw.length >= 5 &&
      queryWords.some((w) => w.length >= 4 && editDistanceAtMostOne(w, kw))
    ) {
      score += 2;
    }
  }
  return score;
}

interface KnowledgeTopic {
  id: string;
  keywords: string[];
  answer: string;
}

const KNOWLEDGE_TOPICS: KnowledgeTopic[] = [
  {
    id: 'identity',
    keywords: [
      'quem e voce',
      'quem te criou',
      'welton',
      'seu nome',
      'pra que voce serve',
      'qual seu objetivo',
      'intuito',
    ],
    answer:
      'Oi! Eu sou a **Lully** 💖 Fui criada com muito carinho pelo **Welton** especialmente para facilitar sua vida nos trabalhos acadêmicos!\n\nMeu objetivo é cuidar das regras da ABNT, te ajudar a começar textos sem travar, formalizar anotações e deixar seus PDFs e Slides lindos — tudo 100% offline no seu celular!',
  },
  {
    id: 'apud',
    keywords: ['apud', 'citacao de citacao', 'citado por', 'segunda mao'],
    answer:
      '📚 **Citação de citação (`apud`):**\n\nUse quando você leu um autor citado dentro do livro de outro autor (tente usar só quando não achar a obra original):\n• **No texto:** *Segundo Silva (2010 apud Oliveira, 2022, p. 45), a técnica apresenta alta precisão.*\n• **Nas Referências:** você coloca apenas a obra que **você realmente leu** (no exemplo, Oliveira, 2022).',
  },
  {
    id: 'et-al',
    keywords: [
      'et al',
      'varios autores',
      'muitos autores',
      'dois autores',
      'tres autores',
      'sem autor',
    ],
    answer:
      '👥 **Como citar vários autores ou obra sem autor (ABNT):**\n\n• **Até 3 autores:** cite todos! Ex.: *(Silva; Souza; Lima, 2023)* ou *Silva, Souza e Lima (2023)*.\n• **4 ou mais autores:** use o 1º seguido de **et al.**! Ex.: *(Silva et al., 2023)*.\n• **Sem autor (ex.: site ou lei):** use a primeira palavra do título em maiúsculo, ex.: *(BRASIL, 2020)* ou *(GUIA..., 2024)*.',
  },
  {
    id: 'citations',
    keywords: [
      'citacao',
      'citacoes',
      'citar',
      'direta',
      'indireta',
      'aspas',
      'recuo',
      '4 cm',
    ],
    answer:
      '📚 **Como citar na ABNT de forma simples:**\n\n• **Citação indireta** (com suas palavras): cite autor e ano no texto, ex.: *Segundo Silva (2023), a prática facilita o aprendizado.*\n• **Citação direta curta** (até 3 linhas): coloque entre aspas no meio do parágrafo com a página, ex.: *Conforme Silva (2023, p. 14), "o método foi eficaz".*\n• **Citação direta longa** (mais de 3 linhas): use o botão **+ Citação Longa** dentro da seção! Ele já aplica recuo de 4 cm, fonte 10 e espaçamento simples sem aspas.',
  },
  {
    id: 'ref-types',
    keywords: [
      'livro',
      'artigo',
      'revista',
      'youtube',
      'video',
      'apostila',
      'slide do professor',
      'lei',
      'pdf da internet',
    ],
    answer:
      '📖 **Exemplos de Referências (NBR 6023):**\n\n• **Livro:** SOBRENOME, Nome. *Título do livro*. Cidade: Editora, Ano.\n• **Artigo:** SOBRENOME, Nome. Título do artigo. *Nome da Revista*, v. X, n. Y, p. 10-20, Ano.\n• **Site / YouTube / Apostila:** coloque Autor (ou Nome do Canal/Professor), Título, Ano e o link no botão **+ Referência** que o Formatta já ordena e coloca *Acesso em: ...* automaticamente!',
  },
  {
    id: 'references',
    keywords: ['referencia', 'referencias', 'bibliografia', 'bibliografica'],
    answer:
      '📖 **Referências na ABNT (NBR 6023):**\n\nVocê não precisa decorar a ordem! Dentro de qualquer seção na aba **Escrever**, toque em **+ Referência**, preencha Autor, Título, Ano e o link (se houver).\n\nO Formatta já coloca tudo em **ordem alfabética** no final do PDF e adiciona a data de acesso automática!',
  },
  {
    id: 'annex-appendix',
    keywords: ['anexo', 'anexos', 'apendice', 'apendices', 'ficha', 'questionario'],
    answer:
      '📎 **Diferença entre Apêndice e Anexo:**\n\n• **Apêndice:** material feito **por você** (ex.: questionário que você criou, roteiro próprio).\n• **Anexo:** material feito **por outras pessoas** (ex.: ficha do laboratório, bula, termo de estágio).\n\nNo Formatta, lá embaixo na aba **Escrever**, existe a área **Anexos (ANEXO A, ANEXO B...)** pra você colocar fotos dessas fichas em páginas separadas!',
  },
  {
    id: 'connectors',
    keywords: [
      'conectivo',
      'conectivos',
      'palavra bonita',
      'ligar paragrafo',
      'frases coringas',
    ],
    answer:
      '✨ **Conectivos Acadêmicos Coringas:**\n\n• **Para continuar / somar:** *Além disso, Ademais, Somado a isso, Outrossim...*\n• **Para explicar / exemplificar:** *Nesse sentido, Sob essa perspectiva, Isto é, Desse modo...*\n• **Para contrastar:** *Por outro lado, Entretanto, Contudo, Em contrapartida...*\n• **Para concluir:** *Portanto, Diante do exposto, Conclui-se que, Em suma...*',
  },
  {
    id: 'lab-error',
    keywords: [
      'deu errado',
      'erro experimental',
      'experimento falhou',
      'nao deu certo',
      'divergencia',
      'resultado diferente',
    ],
    answer:
      '🧪 **Quando o experimento no laboratório dá diferente do esperado:**\n\nNunca invente dados! Na **Discussão**, explique com elegância usando frases assim:\n• *"Os resultados obtidos apresentaram divergência em relação à literatura, possivelmente devido a variações de temperatura, calibração ou tempo de reação."*\n• *"Tal comportamento sugere a influência de fatores experimentais durante a execução da prática, reforçando a importância do controle rigoroso das variáveis."*',
  },
  {
    id: 'figures-tables',
    keywords: [
      'explicar tabela',
      'explicar grafico',
      'explicar figura',
      'foto',
      'imagem',
      'tabela',
      'excel',
      'csv',
    ],
    answer:
      '📊 **Como usar e citar Fotos e Tabelas na ABNT:**\n\n• Na aba **Escrever**, use **+ Foto** (ou cole um print direto!) e **+ Tabela** (pode colar do Excel/CSV).\n• No texto, sempre apresente antes: *"Conforme observado na Figura 1..."* ou *"De acordo com os dados da Tabela 1..."*.\n• O Formatta já coloca o título em cima e a *Fonte:* embaixo em tamanho 10!',
  },
  {
    id: 'plagiarism',
    keywords: ['plagio', 'copiar da internet', 'parafrase', 'parafrasear'],
    answer:
      '🛡️ **Como evitar plágio facilmente:**\n\n1. Leia o parágrafo da fonte e entenda a ideia central.\n2. Feche o site e explique com **suas próprias palavras**.\n3. Sempre coloque o sobrenome do autor e o ano no final, ex.: *(Santos, 2023)*.\n4. Se precisar usar as palavras exatas, coloque entre aspas (até 3 linhas) ou use **+ Citação Longa**!',
  },
  {
    id: 'third-person',
    keywords: [
      'terceira pessoa',
      'impessoal',
      'voz passiva',
      'primeira pessoa',
      'nao usar eu',
    ],
    answer:
      '✍️ **Escrita impessoal (3ª pessoa) sem complicação:**\n\nEvite *"eu fiz"*, *"nós observamos"* ou *"eu acho"*. Troque por:\n• *"Realizou-se..."* / *"Observou-se..."* / *"Analisou-se..."*\n• *"Verifica-se que..."* / *"Conclui-se que..."*\n\n💡 Dica: cole seu rascunho na seção e clique em **Formalizar seção** aqui comigo que eu já troco isso automaticamente!',
  },
  {
    id: 'abstract-vs-intro',
    keywords: ['abstract', 'ingles', 'diferenca resumo introducao'],
    answer:
      '📝 **Resumo vs Introdução (e Abstract):**\n\n• **Resumo:** parágrafo único (100 a 250 palavras) antes do Sumário contando o objetivo, método, resultado e conclusão + *Palavras-chave*.\n• **Introdução:** é a Seção 1 do trabalho, onde você apresenta o tema, a justificativa e os objetivos com mais calma.\n• O **Abstract** é apenas a versão em inglês do Resumo (opcional na maioria dos relatórios).',
  },
  {
    id: 'dedicatory',
    keywords: ['dedicatoria', 'agradecimento', 'agradecimentos', 'epigrafe'],
    answer:
      '🌸 **Dedicatória, Agradecimentos e Epígrafe:**\n\nSão elementos **opcionais** usados principalmente em TCCs e monografias — em relatórios de aula prática e trabalhos de disciplina comuns não precisa colocar!',
  },
  {
    id: 'abnt-rules',
    keywords: [
      'margem',
      'margens',
      'fonte',
      'arial',
      'times',
      'capa',
      'folha de rosto',
      'sumario',
      'medida',
      'unidade',
      'abnt',
      'pagina',
      'numeracao',
      'espacamento',
    ],
    answer:
      '📏 **Regras ABNT que o Formatta já faz por você:**\n\n• **Margens:** Superior e Esquerda `3 cm`, Inferior e Direita `2 cm`.\n• **Texto:** Fonte `12 pt` (Arial ou Times), justificado, espaçamento `1,5` e recuo de `1,25 cm`.\n• **Paginação:** Capa não conta; Folha de Rosto e Sumário contam mas não mostram número; o número aparece no canto superior direito a partir da **1. Introdução**.\n• **Unidades:** `10ml` vira `10 mL`, `25ºC` vira `25 °C` sozinho!',
  },
  {
    id: 'app-usage',
    keywords: [
      'pdf',
      'slide',
      'slides',
      'pptx',
      'apresenta',
      'apresentacao',
      'ensaia',
      'ensaiar',
      'cronometro',
      'whatsapp',
      'baixar',
      'salvar',
      'backup',
      'duplicar',
      'como usar',
    ],
    answer:
      '🎀 **Passo a passo no Formatta:**\n\n1️⃣ **Capa:** Escolha o modelo (Relatório, Trabalho ou Resenha) e preencha seus dados — eles ficam salvos pros próximos!\n2️⃣ **Escrever:** Toque nas seções para digitar, colar fotos ou tabelas do Excel.\n3️⃣ **Exportar:** Veja a prévia real do PDF, baixe ou envie pro WhatsApp! Logo abaixo também dá pra gerar **Slides (.pptx)** com suas falas nas anotações e treinar no modo **Ensaiar Apresentação** com cronômetro.',
  },
];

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
  const queryWords = q.split(' ').filter(Boolean);

  // Pequena pausa natural para a animação de digitação da Lully aparecer suavemente
  await new Promise((r) => globalThis.setTimeout(r, 240));

  // 1. Ações diretas de Formalização / Revisão
  if (
    context?.applyMode === 'section' ||
    /\b(melhorar|formalizar|reescrever|corrigir)\b/.test(q)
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

  // 2. Raio-X / Análise do texto da seção
  if (/\b(analisar|raio x|revisar|esta bom|o que falta)\b/.test(q)) {
    const targetSec =
      doc.sections.find((s) => s.id === context?.targetSectionId) ??
      doc.sections.find((s) => s.content.trim().length > 0) ??
      doc.sections[0];
    if (!targetSec) {
      return 'Ainda não há seções para analisar. Crie uma na aba Escrever!';
    }
    const issues = analyzeSectionHealth(targetSec.content);
    return `🔍 **Raio-X de "${targetSec.title}":**\n\n${issues.map((i) => `• ${i}`).join('\n')}`;
  }

  // 3. Gerar Resumo ABNT (apenas quando não está perguntando a diferença entre resumo e introdução)
  if (
    context?.applyMode === 'abstract' ||
    (/\bresumo\b/.test(q) && !/\b(diferenca|vs|o que e)\b/.test(q))
  ) {
    return buildOfflineAbstract(doc);
  }

  // 4. Ideias / Modelos prontos para começar uma seção específica
  if (
    /\b(ideia|ideias|modelo|comecar|topico|topicos|introducao|metodologia|resultados|conclusao|resenha)\b/.test(
      q,
    ) &&
    !/\b(diferenca|vs|erro|errado|deu errado)\b/.test(q)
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

  // 5. Busca inteligente por pontuação na base de conhecimento (tolerante a erros de digitação)
  let bestTopic: KnowledgeTopic | null = null;
  let bestScore = 0;

  for (const topic of KNOWLEDGE_TOPICS) {
    const s = scoreKeywords(q, queryWords, topic.keywords);
    if (s > bestScore) {
      bestScore = s;
      bestTopic = topic;
    }
  }

  if (bestTopic && bestScore >= 2) {
    return bestTopic.answer;
  }

  // 6. Resposta padrão acolhedora
  return 'Oi! Eu tô funcionando **100% offline** aqui no seu celular 💖 Posso te ajudar na hora com:\n\n• **✨ Formalizar texto:** toque em *Formalizar seção* ali em cima pra deixar em 3ª pessoa.\n• **📝 Resumo ABNT:** toque em *Gerar Resumo* pra montar o resumo com palavras-chave.\n• **💡 Modelos prontos:** pergunte *"ideias para introdução"* (ou metodologia, resultados, conclusão).\n• **📚 Dúvidas ABNT:** pergunte sobre citações, *apud*, referências, anexos, conectivos, erro experimental, margens, fotos ou tabelas!';
}
