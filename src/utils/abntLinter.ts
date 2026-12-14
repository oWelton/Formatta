import type { ReferenceItem } from '../types/document';

const ABNT_MONTHS = [
  'jan.',
  'fev.',
  'mar.',
  'abr.',
  'maio',
  'jun.',
  'jul.',
  'ago.',
  'set.',
  'out.',
  'nov.',
  'dez.',
];

/**
 * Formata a data de acesso no padrão ABNT NBR 6023: "14 dez. 2026".
 * Observação: "maio" não leva ponto abreviativo segundo a NBR 6023.
 */
export function formatAbntAccessDate(date: Date = new Date()): string {
  const day = String(date.getDate()).padStart(2, '0');
  const month = ABNT_MONTHS[date.getMonth()] ?? '';
  const year = date.getFullYear();
  return `${day} ${month} ${year}`;
}

/**
 * Mapa de normalização de unidades do Sistema Internacional (SI) e grandezas comuns.
 * Chaves em minúsculo -> grafia canônica.
 */
const SI_UNIT_MAP: Record<string, string> = {
  ml: 'mL',
  l: 'L',
  ul: 'µL',
  'µl': 'µL',
  kl: 'kL',
  kg: 'kg',
  mg: 'mg',
  ug: 'µg',
  'µg': 'µg',
  g: 'g',
  km: 'km',
  cm: 'cm',
  mm: 'mm',
  um: 'µm',
  'µm': 'µm',
  nm: 'nm',
  m: 'm',
  ms: 'ms',
  min: 'min',
  s: 's',
  h: 'h',
  kcal: 'kcal',
  cal: 'cal',
  kwh: 'kWh',
  wh: 'Wh',
  ghz: 'GHz',
  mhz: 'MHz',
  khz: 'kHz',
  hz: 'Hz',
  mpa: 'MPa',
  kpa: 'kPa',
  pa: 'Pa',
  atm: 'atm',
  bar: 'bar',
  mmol: 'mmol',
  mol: 'mol',
  v: 'V',
  mv: 'mV',
  kv: 'kV',
  a: 'A',
  ma: 'mA',
  w: 'W',
  kw: 'kW',
  mw: 'mW',
  j: 'J',
  kj: 'kJ',
  n: 'N',
  kn: 'kN',
  k: 'K',
};

// Unidades ordenadas da mais longa para a mais curta para evitar match parcial
const SI_UNIT_PATTERN = Object.keys(SI_UNIT_MAP)
  .sort((a, b) => b.length - a.length)
  .map((u) => u.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
  .join('|');

// Regex para números seguidos de unidade SI sem espaço ou com grafia fora do padrão
// Evita alterar letras que fazem parte de palavras (exige fim de palavra ou pontuação após a unidade)
const SI_REGEX = new RegExp(
  `(\\b\\d+(?:[.,]\\d+)?)\\s*(${SI_UNIT_PATTERN})(?![\\p{L}\\d])`,
  'giu',
);

// Regex para temperatura em graus Celsius / Fahrenheit (ex: 25ºC, 25°c, 25 oC -> 25 °C)
const TEMP_REGEX = /(\b\d+(?:[.,]\d+)?)\s*(?:º|°|o)\s*([CF])(?![\p{L}\d])/giu;

/**
 * Linter silencioso e 100% determinístico para texto acadêmico ABNT:
 * - Normaliza quebras de linha (remove 3+ quebras consecutivas)
 * - Remove espaços múltiplos
 * - Corrige espaçamento e grafia de unidades do SI (10ml -> 10 mL, 25ºC -> 25 °C, 5kg -> 5 kg)
 * - Remove espaços antes de pontuação básica (, . ; : ? !)
 * - Garante espaço após vírgula/ponto-e-vírgula/interrogação/exclamação quando seguido de letra
 */
export function lintAbntText(rawText: string): string {
  if (!rawText) return '';

  // 1. Normalizar quebras de linha e remover quebras triplas ou maiores
  let text = rawText
    .replace(/\r\n?/g, '\n')
    .replace(/\n{3,}/g, '\n\n');

  // 2. Processar linha a linha preservando parágrafos
  const lines = text.split('\n').map((line) => {
    let cleaned = line.replace(/[ \t]{2,}/g, ' ').trim();
    if (!cleaned) return '';

    // Preservar URLs para não alterar pontuação/unidades dentro de links
    const urls: string[] = [];
    cleaned = cleaned.replace(/https?:\/\/[^\s)]+/gi, (match) => {
      const token = `__URL_TOKEN_${urls.length}__`;
      urls.push(match);
      return token;
    });

    // 3. Corrigir temperaturas (25ºC -> 25 °C)
    cleaned = cleaned.replace(
      TEMP_REGEX,
      (_m, value: string, scale: string) => `${value} °${scale.toUpperCase()}`,
    );

    // 4. Corrigir unidades do SI (10ml -> 10 mL, 5kg -> 5 kg)
    // Observação: para unidades de 1 letra como "a", só converte se originalmente
    // estava colada ao número (ex: "10A") ou em maiúscula ("10 A"), para não afetar
    // frases em português como "de 10 a 20 alunos".
    cleaned = cleaned.replace(
      SI_REGEX,
      (fullMatch, value: string, unit: string) => {
        const lower = unit.toLowerCase();
        const hadSpace = /\s/.test(fullMatch.slice(value.length));
        if (lower === 'a' && hadSpace && unit === 'a') {
          return fullMatch;
        }
        if (lower === 'l' && hadSpace && unit === 'l') {
          return `${value} L`;
        }
        const canonical = SI_UNIT_MAP[lower];
        if (!canonical) return fullMatch;
        return `${value} ${canonical}`;
      },
    );

    // 5. Remover espaço antes de pontuação básica (mantendo reticências)
    cleaned = cleaned.replace(/\s+([,.;:?!])/g, '$1');

    // 6. Garantir espaço após vírgula/ponto-e-vírgula/interrogação/exclamação seguida de letra
    cleaned = cleaned.replace(/([,;?!])([\p{L}])/gu, '$1 $2');

    // 7. Remover espaços múltiplos residuais
    cleaned = cleaned.replace(/\s{2,}/g, ' ').trim();

    // Restaurar URLs
    urls.forEach((url, idx) => {
      cleaned = cleaned.replace(`__URL_TOKEN_${idx}__`, url);
    });

    return cleaned;
  });

  text = lines.join('\n').replace(/\n{3,}/g, '\n\n').trim();
  return text;
}

/**
 * Converte texto colado do Excel/Google Sheets (\t) ou CSV (; ou ,)
 * em matriz de células limpas para tabela ABNT/IBGE.
 */
export function parseTableText(raw: string): string[][] {
  const normalized = raw.replace(/\r\n?/g, '\n').trim();
  if (!normalized) return [];

  const rawLines = normalized
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 0);

  if (rawLines.length === 0) return [];

  // Detectar delimitador predominante: Tab > Ponto-e-vírgula > Vírgula
  const hasTab = rawLines.some((l) => l.includes('\t'));
  const hasSemicolon = rawLines.some((l) => l.includes(';'));

  const delimiter = hasTab ? '\t' : hasSemicolon ? ';' : ',';

  const parsedRows = rawLines.map((line) =>
    line.split(delimiter).map((cell) => lintAbntText(cell.trim())),
  );

  const maxCols = Math.max(...parsedRows.map((r) => r.length));
  if (maxCols === 0) return [];

  // Padronizar todas as linhas com o mesmo número de colunas
  return parsedRows.map((row) => {
    const padded = [...row];
    while (padded.length < maxCols) {
      padded.push('');
    }
    return padded;
  });
}

/**
 * Formata nome de autor para padrão ABNT NBR 6023:
 * "Maria da Silva" -> "SILVA, Maria da"
 * Se já contiver vírgula ("SILVA, Maria") ou for sigla/instituição em maiúsculas, preserva formatado.
 */
export function formatAbntAuthor(rawAuthor: string): string {
  const trimmed = rawAuthor.trim();
  if (!trimmed) return 'AUTOR DESCONHECIDO';

  if (trimmed.includes(',')) {
    const [surname, ...rest] = trimmed.split(',');
    return `${surname.trim().toUpperCase()}, ${rest.join(',').trim()}`;
  }

  // Se for tudo maiúsculo (ex: IBGE, OMS, BRASIL), manter como entidade
  if (trimmed === trimmed.toUpperCase() && trimmed.length > 1) {
    return trimmed;
  }

  const parts = trimmed.split(/\s+/).filter(Boolean);
  if (parts.length === 1) {
    return parts[0].toUpperCase();
  }

  // Sobrenomes compostos comuns (Júnior, Filho, Neto, Sobrinho)
  const suffixes = new Set(['junior', 'júnior', 'filho', 'neto', 'sobrinho']);
  const lastWord = parts[parts.length - 1];
  if (
    parts.length >= 3 &&
    suffixes.has(lastWord.toLowerCase())
  ) {
    const surname = `${parts[parts.length - 2]} ${lastWord}`.toUpperCase();
    const givenNames = parts.slice(0, -2).join(' ');
    return `${surname}, ${givenNames}`;
  }

  const surname = lastWord.toUpperCase();
  const givenNames = parts.slice(0, -1).join(' ');
  return `${surname}, ${givenNames}`;
}

export interface FormattedReferenceParts {
  author: string;
  title: string;
  rest: string;
  fullPlainText: string;
}

/**
 * Monta as partes de uma referência NBR 6023 (com título destacado em negrito no PDF).
 */
export function formatAbntReference(ref: ReferenceItem): FormattedReferenceParts {
  const author = formatAbntAuthor(ref.author);
  const title = lintAbntText(ref.title).replace(/\.+$/, '');
  const year = ref.year.trim();
  const publisher = ref.publisher ? lintAbntText(ref.publisher).replace(/\.+$/, '') : '';
  const url = ref.url?.trim() ?? '';
  const accessDate = ref.accessDate?.trim() || (url ? formatAbntAccessDate() : '');

  const tailParts: string[] = [];
  if (publisher) tailParts.push(`${publisher}`);
  if (year) tailParts.push(`${year}`);

  let rest = tailParts.length > 0 ? `. ${tailParts.join(', ')}.` : '.';

  if (url) {
    rest += ` Disponível em: ${url}. Acesso em: ${accessDate}.`;
  }

  const fullPlainText = `${author}. ${title}${rest}`;
  return { author, title, rest, fullPlainText };
}

/**
 * Ordena referências em ordem alfabética segundo o autor formatado (pt-BR).
 */
export function sortReferencesAlphabetically(
  references: ReferenceItem[],
): ReferenceItem[] {
  return [...references].sort((a, b) => {
    const authorA = formatAbntAuthor(a.author);
    const authorB = formatAbntAuthor(b.author);
    const cmp = authorA.localeCompare(authorB, 'pt-BR', { sensitivity: 'base' });
    if (cmp !== 0) return cmp;
    return a.title.localeCompare(b.title, 'pt-BR', { sensitivity: 'base' });
  });
}

/**
 * Conta palavras e estima páginas no padrão ABNT (fonte 12, espaçamento 1.5 ~ 300 palavras/página).
 */
export function countWordsAndPages(texts: string[]): {
  words: number;
  estimatedPages: number;
} {
  const combined = texts.join(' ').trim();
  if (!combined) return { words: 0, estimatedPages: 0 };
  const words = combined.split(/\s+/).filter(Boolean).length;
  const estimatedPages = Math.round((words / 300) * 10) / 10;
  return { words, estimatedPages };
}

/**
 * Sugere um nome de autor institucional a partir de uma URL colada (sem IA).
 */
export function suggestAuthorFromUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  if (!trimmed) return '';
  try {
    const withProto = /^https?:\/\//i.test(trimmed)
      ? trimmed
      : `https://${trimmed}`;
    const url = new URL(withProto);
    const host = url.hostname.replace(/^www\./i, '').toLowerCase();

    if (host.includes('scielo')) return 'SCIELO';
    if (host.includes('gov.br')) return 'BRASIL';
    if (host.includes('who.int')) return 'OMS';
    if (host.includes('ibge.gov.br')) return 'IBGE';
    if (host.includes('wikipedia.org')) return 'WIKIPÉDIA';
    if (host.includes('brasilescola')) return 'BRASIL ESCOLA';
    if (host.includes('todamateria')) return 'TODA MATÉRIA';
    if (host.includes('mundoeducacao')) return 'MUNDO EDUCAÇÃO';
    if (host.includes('pubmed')) return 'PUBMED';

    const mainPart = host.split('.')[0] ?? '';
    return mainPart ? mainPart.toUpperCase() : '';
  } catch {
    return '';
  }
}

/**
 * Detecta se há citações no formato (AUTOR, 2024) no texto.
 */
export function countInlineCitations(texts: string[]): number {
  const combined = texts.join('\n');
  const matches = combined.match(
    /\([A-ZÁÉÍÓÚÂÊÔÃÕÇ][A-ZÁÉÍÓÚÂÊÔÃÕÇ\s-]{1,},\s*\d{4}[^)]*\)/g,
  );
  return matches ? matches.length : 0;
}

export function hasInlineCitations(texts: string[]): boolean {
  return countInlineCitations(texts) > 0;
}

export interface TextIssue {
  sectionId: string;
  sectionLabel: string;
  message: string;
}

/**
 * Detecta erros comuns antes de gerar o PDF:
 * - Parênteses abertos sem fechar (ou fechados sem abrir)
 * - Aspas duplas não fechadas
 * - Frases muito longas (> 450 caracteres) sem ponto final
 */
export function detectCommonTextIssues(
  sections: Array<{
    id: string;
    title: string;
    content: string;
    subsections: Array<{ title: string; content: string }>;
  }>,
): TextIssue[] {
  const issues: TextIssue[] = [];

  sections.forEach((sec, idx) => {
    const label = `${idx + 1}. ${sec.title.trim() || `Seção ${idx + 1}`}`;
    const combined = [
      sec.content,
      ...sec.subsections.map((s) => s.content),
    ]
      .filter((t) => t.trim().length > 0)
      .join('\n');

    if (!combined) return;

    // 1. Parênteses desbalanceados
    let parenBalance = 0;
    for (const ch of combined) {
      if (ch === '(') parenBalance += 1;
      else if (ch === ')') parenBalance -= 1;
      if (parenBalance < 0) break;
    }
    if (parenBalance !== 0) {
      issues.push({
        sectionId: sec.id,
        sectionLabel: label,
        message: `Há parênteses abertos ou fechados sem par na seção "${label}".`,
      });
    }

    // 2. Aspas duplas não fechadas (retas ou curvas)
    const straightQuotes = (combined.match(/"/g) ?? []).length;
    const openCurly = (combined.match(/“/g) ?? []).length;
    const closeCurly = (combined.match(/”/g) ?? []).length;
    if (straightQuotes % 2 !== 0 || openCurly !== closeCurly) {
      issues.push({
        sectionId: sec.id,
        sectionLabel: label,
        message: `Há aspas abertas sem fechar na seção "${label}".`,
      });
    }

    // 3. Frases muito longas sem ponto final (> 450 chars)
    const sentences = combined
      .split(/\n+/)
      .flatMap((p) => p.split(/[.!?]+/))
      .map((s) => s.trim())
      .filter(Boolean);

    if (sentences.some((s) => s.length > 450)) {
      issues.push({
        sectionId: sec.id,
        sectionLabel: label,
        message: `Há um trecho muito longo sem ponto final na seção "${label}" (considere dividir a frase).`,
      });
    }
  });

  return issues;
}


