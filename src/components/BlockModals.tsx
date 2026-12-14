import {
  AtSign,
  BarChart3,
  BookMarked,
  Camera,
  Check,
  LineChart,
  Paperclip,
  PieChart,
  Plus,
  Quote,
  Search,
  Star,
  Table2,
  Trash2,
  X,
} from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import type {
  AnnexItem,
  FigureBlock,
  QuoteBlock,
  ReferenceItem,
  TableBlock,
} from '../types/document';
import {
  formatAbntAccessDate,
  formatAbntReference,
  parseTableText,
  suggestAuthorFromUrl,
} from '../utils/abntLinter';
import type { ChartPaletteId, ChartType } from '../utils/chartRenderer';
import {
  CHART_PALETTES,
  parseChartNumber,
  parsePastedChartData,
  renderChartToDataUrl,
} from '../utils/chartRenderer';
import { compressImageFile } from '../utils/imageCompressor';
import {
  createId,
  loadFavoriteReferences,
  removeFavoriteReference,
  saveFavoriteReference,
} from '../utils/storage';

interface ModalShellProps {
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: React.ReactNode;
}

function ModalShell({ title, subtitle, onClose, children }: ModalShellProps) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#1F2937]/45 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-3xl border border-[#FCE7F3] bg-white p-5 shadow-2xl sm:rounded-3xl safe-bottom">
        <div className="mb-4 flex items-start justify-between gap-3">
          <div>
            <h3 className="text-lg font-bold text-[#1F2937]">{title}</h3>
            {subtitle && (
              <p className="mt-0.5 text-sm text-[#6B7280]">{subtitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar janela"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#FDF2F8] text-[#BE185D] transition hover:bg-[#FCE7F3]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

/* ==================== 1. MODAL DE FOTO / PRINT ==================== */

interface FigureModalProps {
  nextNumber: number;
  initialDataUrl?: string;
  initialSizeKb?: number;
  onClose: () => void;
  onSave: (block: FigureBlock) => void;
}

export function FigureModal({
  nextNumber,
  initialDataUrl = '',
  initialSizeKb,
  onClose,
  onSave,
}: FigureModalProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [dataUrl, setDataUrl] = useState(initialDataUrl);
  const [sizeKb, setSizeKb] = useState<number | null>(initialSizeKb ?? null);
  const [caption, setCaption] = useState('');
  const [source, setSource] = useState('Autoria própria');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    setLoading(true);
    try {
      const result = await compressImageFile(file, 1000, 0.8);
      setDataUrl(result.dataUrl);
      setSizeKb(result.sizeKb);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Erro ao processar a imagem.',
      );
    } finally {
      setLoading(false);
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!dataUrl) {
      setError('Escolha uma foto ou print primeiro.');
      return;
    }
    onSave({
      id: createId('fig'),
      type: 'figure',
      dataUrl,
      caption: caption.trim() || 'Imagem ilustrativa',
      source: source.trim() || 'Autoria própria',
    });
  }

  return (
    <ModalShell
      title={`Adicionar Figura ${nextNumber}`}
      subtitle="A imagem é comprimida automaticamente e formatada com título acima e fonte abaixo."
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <input
          ref={fileInputRef}
          id="input-figure-file"
          type="file"
          accept="image/*"
          onChange={handleFileChange}
          className="hidden"
        />

        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="flex min-h-[120px] w-full flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-[#F9A8D4] bg-[#FFF9FB] p-4 text-center transition hover:bg-[#FDF2F8]"
        >
          {loading ? (
            <span className="text-sm font-semibold text-[#EC4899]">
              Otimizando imagem...
            </span>
          ) : dataUrl ? (
            <div className="space-y-2">
              <img
                src={dataUrl}
                alt="Prévia da figura"
                className="mx-auto max-h-48 rounded-xl object-contain shadow-sm"
              />
              <span className="inline-block rounded-full bg-[#FDF2F8] px-3 py-1 text-xs font-medium text-[#BE185D]">
                Pronta ({sizeKb} KB) • Toque para trocar
              </span>
            </div>
          ) : (
            <>
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FCE7F3] text-[#EC4899]">
                <Camera className="h-6 w-6" />
              </div>
              <span className="text-sm font-semibold text-[#1F2937]">
                Toque para escolher Foto ou Print
              </span>
              <span className="text-xs text-[#6B7280]">
                Abre a galeria ou câmera do celular
              </span>
            </>
          )}
        </button>

        {error && (
          <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">
            {error}
          </p>
        )}

        <div>
          <label
            htmlFor="input-figure-caption"
            className="mb-1.5 block text-sm font-semibold text-[#1F2937]"
          >
            Legenda curta
          </label>
          <input
            id="input-figure-caption"
            type="text"
            className="input-abnt"
            placeholder="Ex: Resultado da reação após 10 minutos"
            value={caption}
            onChange={(e) => setCaption(e.target.value)}
          />
        </div>

        <div>
          <label
            htmlFor="input-figure-source"
            className="mb-1.5 block text-sm font-semibold text-[#1F2937]"
          >
            Fonte
          </label>
          <input
            id="input-figure-source"
            type="text"
            className="input-abnt"
            placeholder="Ex: Autoria própria"
            value={source}
            onChange={(e) => setSource(e.target.value)}
          />
        </div>

        <button
          type="submit"
          disabled={!dataUrl || loading}
          className="btn-primary flex w-full items-center justify-center gap-2 rounded-2xl px-4 py-3 text-base font-bold"
        >
          <Check className="h-5 w-5" />
          <span>Inserir Figura {nextNumber}</span>
        </button>
      </form>
    </ModalShell>
  );
}

/* ==================== 2. MODAL DE TABELA (EXCEL/CSV) ==================== */

interface TableModalProps {
  nextNumber: number;
  onClose: () => void;
  onSave: (block: TableBlock) => void;
}

export function TableModal({ nextNumber, onClose, onSave }: TableModalProps) {
  const [title, setTitle] = useState('');
  const [source, setSource] = useState('Autoria própria');
  const [rawText, setRawText] = useState('');

  const parsedRows = useMemo(() => parseTableText(rawText), [rawText]);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (parsedRows.length === 0) return;
    onSave({
      id: createId('tbl'),
      type: 'table',
      title: title.trim() || 'Dados coletados',
      source: source.trim() || 'Autoria própria',
      rawText,
      rows: parsedRows,
    });
  }

  return (
    <ModalShell
      title={`Adicionar Tabela ${nextNumber}`}
      subtitle="Cole direto do Excel, Planilhas Google ou separe colunas com ponto-e-vírgula (;)."
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label
            htmlFor="input-table-title"
            className="mb-1.5 block text-sm font-semibold text-[#1F2937]"
          >
            Título da tabela
          </label>
          <input
            id="input-table-title"
            type="text"
            className="input-abnt"
            placeholder="Ex: Comparação das amostras analisadas"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
        </div>

        <div>
          <label
            htmlFor="input-table-raw"
            className="mb-1.5 block text-sm font-semibold text-[#1F2937]"
          >
            Dados da tabela (primeira linha = cabeçalho)
          </label>
          <textarea
            id="input-table-raw"
            rows={5}
            className="input-abnt resize-y"
            placeholder={'Amostra; Temperatura; Volume\nA1; 25ºC; 10ml\nA2; 30ºC; 15ml'}
            value={rawText}
            onChange={(e) => setRawText(e.target.value)}
          />
        </div>

        {parsedRows.length > 0 && (
          <div className="rounded-2xl border border-[#FCE7F3] bg-[#FFF9FB] p-3">
            <p className="mb-2 text-center text-xs font-semibold text-[#1F2937]">
              Tabela {nextNumber} – {title.trim() || 'Prévia ABNT/IBGE'}
            </p>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-xs">
                <thead>
                  <tr className="border-y border-[#1F2937]">
                    {parsedRows[0].map((cell, idx) => (
                      <th
                        key={idx}
                        className="px-2 py-1.5 text-center font-bold text-[#1F2937]"
                      >
                        {cell || '—'}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="border-b border-[#1F2937]">
                  {parsedRows.slice(1).map((row, rIdx) => (
                    <tr key={rIdx}>
                      {row.map((cell, cIdx) => (
                        <td
                          key={cIdx}
                          className="px-2 py-1 text-left text-[#374151]"
                        >
                          {cell}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="mt-2 text-center text-[11px] text-[#6B7280]">
              Fonte: {source.trim() || 'Autoria própria'}.
            </p>
          </div>
        )}

        <div>
          <label
            htmlFor="input-table-source"
            className="mb-1.5 block text-sm font-semibold text-[#1F2937]"
          >
            Fonte
          </label>
          <input
            id="input-table-source"
            type="text"
            className="input-abnt"
            placeholder="Ex: Autoria própria"
            value={source}
            onChange={(e) => setSource(e.target.value)}
          />
        </div>

        <button
          type="submit"
          disabled={parsedRows.length === 0}
          className="btn-primary flex w-full items-center justify-center gap-2 rounded-2xl px-4 py-3 text-base font-bold"
        >
          <Table2 className="h-5 w-5" />
          <span>Inserir Tabela {nextNumber}</span>
        </button>
      </form>
    </ModalShell>
  );
}

/* ==================== 3. MODAL DE CITAÇÃO LONGA ==================== */

interface QuoteModalProps {
  onClose: () => void;
  onSave: (block: QuoteBlock) => void;
}

export function QuoteModal({ onClose, onSave }: QuoteModalProps) {
  const [text, setText] = useState('');
  const [citation, setCitation] = useState('');

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!text.trim()) return;
    onSave({
      id: createId('cit'),
      type: 'quote',
      text: text.trim(),
      citation: citation.trim(),
    });
  }

  return (
    <ModalShell
      title="Citação Longa (+ de 3 linhas)"
      subtitle="No PDF, o texto ganha recuo de 4 cm à esquerda, fonte 10, espaçamento simples e fica sem aspas."
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label
            htmlFor="input-quote-text"
            className="mb-1.5 block text-sm font-semibold text-[#1F2937]"
          >
            Trecho citado
          </label>
          <textarea
            id="input-quote-text"
            rows={5}
            className="input-abnt resize-y"
            placeholder="Cole ou digite aqui o trecho exato do autor (não precisa colocar aspas)..."
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
        </div>

        <div>
          <label
            htmlFor="input-quote-citation"
            className="mb-1.5 block text-sm font-semibold text-[#1F2937]"
          >
            Autor, ano e página{' '}
            <span className="font-normal text-[#6B7280]">(opcional)</span>
          </label>
          <input
            id="input-quote-citation"
            type="text"
            className="input-abnt"
            placeholder="Ex: (SILVA, 2024, p. 42)"
            value={citation}
            onChange={(e) => setCitation(e.target.value)}
          />
        </div>

        <button
          type="submit"
          disabled={!text.trim()}
          className="btn-primary flex w-full items-center justify-center gap-2 rounded-2xl px-4 py-3 text-base font-bold"
        >
          <Quote className="h-5 w-5" />
          <span>Inserir Citação Longa</span>
        </button>
      </form>
    </ModalShell>
  );
}

/* ==================== 4. MODAL DE REFERÊNCIA BIBLIOGRÁFICA ==================== */

interface ReferenceModalProps {
  onClose: () => void;
  onSave: (ref: ReferenceItem) => void;
}

export function ReferenceModal({ onClose, onSave }: ReferenceModalProps) {
  const [author, setAuthor] = useState('');
  const [title, setTitle] = useState('');
  const [year, setYear] = useState(String(new Date().getFullYear()));
  const [publisher, setPublisher] = useState('');
  const [url, setUrl] = useState('');
  const [saveAsFavorite, setSaveAsFavorite] = useState(false);
  const [favorites, setFavorites] = useState<ReferenceItem[]>(() =>
    loadFavoriteReferences(),
  );

  const suggestedAuthor = useMemo(() => {
    if (author.trim()) return '';
    return suggestAuthorFromUrl(url);
  }, [author, url]);

  const previewRef = useMemo<ReferenceItem | null>(() => {
    if (!author.trim() && !title.trim()) return null;
    return {
      id: 'preview',
      author: author.trim() || 'Sobrenome, Nome',
      title: title.trim() || 'Título da obra',
      year: year.trim(),
      publisher: publisher.trim() || undefined,
      url: url.trim() || undefined,
      accessDate: url.trim() ? formatAbntAccessDate() : undefined,
    };
  }, [author, title, year, publisher, url]);

  const formattedPreview = useMemo(
    () => (previewRef ? formatAbntReference(previewRef) : null),
    [previewRef],
  );

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!author.trim() || !title.trim()) return;
    const trimmedUrl = url.trim();
    const newRef: ReferenceItem = {
      id: createId('ref'),
      author: author.trim(),
      title: title.trim(),
      year: year.trim(),
      publisher: publisher.trim() || undefined,
      url: trimmedUrl || undefined,
      accessDate: trimmedUrl ? formatAbntAccessDate() : undefined,
    };
    if (saveAsFavorite) {
      saveFavoriteReference(newRef);
    }
    onSave(newRef);
  }

  return (
    <ModalShell
      title="Nova Referência Bibliográfica"
      subtitle="Vai automaticamente para a página REFERÊNCIAS em ordem alfabética."
      onClose={onClose}
    >
      <div className="space-y-4">
        {/* Banco de Favoritas */}
        {favorites.length > 0 && (
          <div className="rounded-2xl border border-[#FCE7F3] bg-[#FFF9FB] p-3">
            <p className="mb-2 flex items-center gap-1.5 text-xs font-bold text-[#BE185D]">
              <Star className="h-3.5 w-3.5 fill-[#EC4899] text-[#EC4899]" />
              <span>Suas Favoritas (toque para usar):</span>
            </p>
            <div className="max-h-32 space-y-1.5 overflow-y-auto">
              {favorites.map((fav) => (
                <div
                  key={fav.id}
                  className="flex items-center justify-between gap-2 rounded-xl bg-white px-2.5 py-1.5 border border-[#FCE7F3]"
                >
                  <button
                    type="button"
                    onClick={() =>
                      onSave({
                        ...fav,
                        id: createId('ref'),
                        accessDate: fav.url ? formatAbntAccessDate() : undefined,
                      })
                    }
                    className="min-w-0 flex-1 text-left text-xs"
                  >
                    <span className="font-bold text-[#1F2937]">{fav.author}</span>{' '}
                    — <span className="text-[#6B7280]">{fav.title}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setFavorites(removeFavoriteReference(fav.id))}
                    aria-label="Remover favorita"
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[#9CA3AF] hover:bg-red-50 hover:text-red-500"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="input-ref-author"
              className="mb-1.5 block text-sm font-semibold text-[#1F2937]"
            >
              Autor ou Instituição
            </label>
            <input
              id="input-ref-author"
              type="text"
              className="input-abnt"
              placeholder="Ex: Maria da Silva (ou IBGE)"
              value={author}
              onChange={(e) => setAuthor(e.target.value)}
            />
            {suggestedAuthor && (
              <button
                type="button"
                id="btn-use-suggested-author"
                onClick={() => setAuthor(suggestedAuthor)}
                className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-[#FDF2F8] px-3 py-1 text-xs font-bold text-[#BE185D] transition hover:bg-[#FCE7F3]"
              >
                <span>Usar autor do site: {suggestedAuthor}</span>
              </button>
            )}
          </div>

          <div>
            <label
              htmlFor="input-ref-title"
              className="mb-1.5 block text-sm font-semibold text-[#1F2937]"
            >
              Título do livro, artigo ou página
            </label>
            <input
              id="input-ref-title"
              type="text"
              className="input-abnt"
              placeholder="Ex: Metodologia científica aplicada à saúde"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label
                htmlFor="input-ref-year"
                className="mb-1.5 block text-sm font-semibold text-[#1F2937]"
              >
                Ano
              </label>
              <input
                id="input-ref-year"
                type="text"
                inputMode="numeric"
                maxLength={4}
                className="input-abnt text-center"
                placeholder="2024"
                value={year}
                onChange={(e) => setYear(e.target.value)}
              />
            </div>

            <div className="col-span-2">
              <label
                htmlFor="input-ref-publisher"
                className="mb-1.5 block text-sm font-semibold text-[#1F2937]"
              >
                Editora / Revista{' '}
                <span className="font-normal text-[#6B7280]">(opcional)</span>
              </label>
              <input
                id="input-ref-publisher"
                type="text"
                className="input-abnt"
                placeholder="Ex: São Paulo: Atlas"
                value={publisher}
                onChange={(e) => setPublisher(e.target.value)}
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="input-ref-url"
              className="mb-1.5 block text-sm font-semibold text-[#1F2937]"
            >
              Site / Link{' '}
              <span className="font-normal text-[#6B7280]">
                (opcional — adiciona data de acesso automática)
              </span>
            </label>
            <input
              id="input-ref-url"
              type="url"
              className="input-abnt"
              placeholder="https://exemplo.com.br/artigo"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
            />
          </div>

          <label className="flex min-h-[44px] cursor-pointer items-center gap-2.5 rounded-2xl bg-[#FFF9FB] px-3.5 py-2 text-xs font-semibold text-[#1F2937]">
            <input
              type="checkbox"
              checked={saveAsFavorite}
              onChange={(e) => setSaveAsFavorite(e.target.checked)}
              className="h-4 w-4 accent-[#EC4899]"
            />
            <span>Salvar nas Favoritas para usar em outros trabalhos</span>
          </label>

          {formattedPreview && (
            <div className="rounded-2xl border border-[#FCE7F3] bg-[#FFF9FB] p-3 text-xs leading-relaxed text-[#374151]">
              <p className="mb-1 font-semibold uppercase tracking-wide text-[#BE185D]">
                Prévia nas Referências:
              </p>
              <p className="break-words">
                {formattedPreview.author}.{' '}
                <strong className="text-[#1F2937]">
                  {formattedPreview.title}
                </strong>
                {formattedPreview.rest}
              </p>
            </div>
          )}

          <button
            type="submit"
            disabled={!author.trim() || !title.trim()}
            className="btn-primary flex w-full items-center justify-center gap-2 rounded-2xl px-4 py-3 text-base font-bold"
          >
            <BookMarked className="h-5 w-5" />
            <span>Salvar Referência</span>
          </button>
        </form>
      </div>
    </ModalShell>
  );
}

/* ==================== 5. MODAL DE CITAR AUTOR NO TEXTO ==================== */

interface CiteAuthorModalProps {
  onClose: () => void;
  onInsert: (citationText: string) => void;
}

export function CiteAuthorModal({ onClose, onInsert }: CiteAuthorModalProps) {
  const [surname, setSurname] = useState('');
  const [year, setYear] = useState(String(new Date().getFullYear()));
  const [page, setPage] = useState('');
  const [directQuote, setDirectQuote] = useState('');

  const formatted = useMemo(() => {
    const cleanSurname = surname.trim().toUpperCase();
    if (!cleanSurname) return '';
    const cleanYear = year.trim() || String(new Date().getFullYear());
    const cleanPage = page.trim();
    const citePart = cleanPage
      ? `(${cleanSurname}, ${cleanYear}, p. ${cleanPage})`
      : `(${cleanSurname}, ${cleanYear})`;

    const cleanQuote = directQuote
      .trim()
      .replace(/^[""“”'«»]+/, '')
      .replace(/[""“”'«»]+$/, '')
      .trim();

    if (cleanQuote) {
      return `"${cleanQuote}" ${citePart}.`;
    }
    return citePart;
  }, [surname, year, page, directQuote]);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!formatted) return;
    onInsert(formatted);
  }

  return (
    <ModalShell
      title="Citar Autor no Texto"
      subtitle="Insere citação indireta ou citação direta curta (com aspas) no padrão ABNT."
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label
            htmlFor="input-cite-surname"
            className="mb-1.5 block text-sm font-semibold text-[#1F2937]"
          >
            Sobrenome do Autor (ou Instituição)
          </label>
          <input
            id="input-cite-surname"
            type="text"
            className="input-abnt"
            placeholder="Ex: Silva (ou IBGE)"
            value={surname}
            onChange={(e) => setSurname(e.target.value)}
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label
              htmlFor="input-cite-year"
              className="mb-1.5 block text-sm font-semibold text-[#1F2937]"
            >
              Ano
            </label>
            <input
              id="input-cite-year"
              type="text"
              inputMode="numeric"
              maxLength={4}
              className="input-abnt text-center"
              placeholder="2024"
              value={year}
              onChange={(e) => setYear(e.target.value)}
            />
          </div>

          <div>
            <label
              htmlFor="input-cite-page"
              className="mb-1.5 block text-sm font-semibold text-[#1F2937]"
            >
              Página{' '}
              <span className="font-normal text-[#6B7280]">(opcional)</span>
            </label>
            <input
              id="input-cite-page"
              type="text"
              inputMode="numeric"
              className="input-abnt text-center"
              placeholder="42"
              value={page}
              onChange={(e) => setPage(e.target.value)}
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="input-cite-quote"
            className="mb-1.5 block text-sm font-semibold text-[#1F2937]"
          >
            Frase exata do autor{' '}
            <span className="font-normal text-[#6B7280]">
              (opcional — até 3 linhas, coloca aspas sozinho)
            </span>
          </label>
          <textarea
            id="input-cite-quote"
            rows={2}
            className="input-abnt resize-y"
            placeholder="Deixe vazio para inserir apenas (SILVA, 2024)"
            value={directQuote}
            onChange={(e) => setDirectQuote(e.target.value)}
          />
        </div>

        {formatted && (
          <div className="rounded-2xl border border-[var(--accent-border)] bg-[var(--canvas-bg)] p-3 text-center">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--accent-mid)]">
              Será inserido:
            </p>
            <p className="mt-1 text-sm font-bold text-[#1F2937]">
              {formatted}
            </p>
          </div>
        )}

        <button
          type="submit"
          disabled={!formatted}
          className="btn-primary flex w-full items-center justify-center gap-2 rounded-2xl px-4 py-3 text-base font-bold"
        >
          <AtSign className="h-5 w-5" />
          <span>Inserir Citação</span>
        </button>
      </form>
    </ModalShell>
  );
}

/* ==================== 6. MODAL DE BUSCAR E SUBSTITUIR ==================== */

interface FindReplaceModalProps {
  allTexts: string[];
  onClose: () => void;
  onReplaceAll: (findText: string, replaceText: string) => void;
}

export function FindReplaceModal({
  allTexts,
  onClose,
  onReplaceAll,
}: FindReplaceModalProps) {
  const [findText, setFindText] = useState('');
  const [replaceText, setReplaceText] = useState('');

  const matchCount = useMemo(() => {
    if (!findText) return 0;
    const escaped = findText.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(escaped, 'g');
    return allTexts.reduce((sum, txt) => {
      const m = txt.match(regex);
      return sum + (m ? m.length : 0);
    }, 0);
  }, [allTexts, findText]);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!findText || matchCount === 0) return;
    onReplaceAll(findText, replaceText);
  }

  return (
    <ModalShell
      title="Buscar e Substituir no Trabalho"
      subtitle="Troca um termo em todas as seções, subseções e resumo de uma só vez."
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label
            htmlFor="input-find-text"
            className="mb-1.5 block text-sm font-semibold text-[#1F2937]"
          >
            Buscar por
          </label>
          <input
            id="input-find-text"
            type="text"
            className="input-abnt"
            placeholder="Ex: ph"
            value={findText}
            onChange={(e) => setFindText(e.target.value)}
          />
        </div>

        <div>
          <label
            htmlFor="input-replace-text"
            className="mb-1.5 block text-sm font-semibold text-[#1F2937]"
          >
            Substituir por
          </label>
          <input
            id="input-replace-text"
            type="text"
            className="input-abnt"
            placeholder="Ex: pH"
            value={replaceText}
            onChange={(e) => setReplaceText(e.target.value)}
          />
        </div>

        {findText && (
          <p className="rounded-2xl bg-[var(--accent-soft)] px-3.5 py-2 text-center text-xs font-bold text-[var(--accent-mid)]">
            {matchCount === 0
              ? 'Nenhuma ocorrência encontrada.'
              : `${matchCount} ${matchCount === 1 ? 'ocorrência encontrada' : 'ocorrências encontradas'}`}
          </p>
        )}

        <button
          type="submit"
          disabled={!findText || matchCount === 0}
          className="btn-primary flex w-full items-center justify-center gap-2 rounded-2xl px-4 py-3 text-base font-bold"
        >
          <Search className="h-5 w-5" />
          <span>Substituir tudo</span>
        </button>
      </form>
    </ModalShell>
  );
}

/* ==================== 7. MODAL DE ANEXO (ANEXO A, B...) ==================== */

interface AnnexModalProps {
  letter: string;
  onClose: () => void;
  onSave: (annex: AnnexItem) => void;
}

export function AnnexModal({ letter, onClose, onSave }: AnnexModalProps) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [title, setTitle] = useState('');
  const [dataUrl, setDataUrl] = useState('');
  const [sizeKb, setSizeKb] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    setLoading(true);
    try {
      const res = await compressImageFile(file, 1000, 0.8);
      setDataUrl(res.dataUrl);
      setSizeKb(res.sizeKb);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Erro ao processar a imagem.',
      );
    } finally {
      setLoading(false);
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!dataUrl) return;
    onSave({
      id: createId('anx'),
      title: title.trim() || `Documento complementar ${letter}`,
      dataUrl,
    });
  }

  return (
    <ModalShell
      title={`Adicionar ANEXO ${letter}`}
      subtitle="Fica em página separada após as Referências (ex: ficha de laboratório, termo ou questionário)."
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          onChange={handleFileChange}
          className="hidden"
        />

        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          className="flex min-h-[115px] w-full flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-[var(--accent-border-strong)] bg-[var(--canvas-bg)] p-4 text-center transition hover:bg-[var(--accent-soft)]"
        >
          {loading ? (
            <span className="text-sm font-semibold text-[var(--accent)]">
              Otimizando imagem...
            </span>
          ) : dataUrl ? (
            <div className="space-y-2">
              <img
                src={dataUrl}
                alt="Prévia do anexo"
                className="mx-auto max-h-44 rounded-xl object-contain shadow-sm"
              />
              <span className="inline-block rounded-full bg-[var(--accent-soft)] px-3 py-1 text-xs font-medium text-[var(--accent-mid)]">
                Pronto ({sizeKb} KB) • Toque para trocar
              </span>
            </div>
          ) : (
            <>
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--accent-border)] text-[var(--accent)]">
                <Paperclip className="h-6 w-6" />
              </div>
              <span className="text-sm font-semibold text-[#1F2937]">
                Toque para escolher Foto ou Ficha
              </span>
            </>
          )}
        </button>

        {error && (
          <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">
            {error}
          </p>
        )}

        <div>
          <label
            htmlFor="input-annex-title"
            className="mb-1.5 block text-sm font-semibold text-[#1F2937]"
          >
            Título do Anexo
          </label>
          <input
            id="input-annex-title"
            type="text"
            className="input-abnt"
            placeholder="Ex: Ficha de coleta de dados do laboratório"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
        </div>

        <button
          type="submit"
          disabled={!dataUrl || loading}
          className="btn-primary flex w-full items-center justify-center gap-2 rounded-2xl px-4 py-3 text-base font-bold"
        >
          <Paperclip className="h-5 w-5" />
          <span>Salvar ANEXO {letter}</span>
        </button>
      </form>
    </ModalShell>
  );
}

interface ChartModalProps {
  nextNumber: number;
  onClose: () => void;
  onSave: (block: FigureBlock) => void;
}

interface ChartRowInput {
  id: string;
  label: string;
  value: string;
}

export function ChartModal({ nextNumber, onClose, onSave }: ChartModalProps) {
  const [chartType, setChartType] = useState<ChartType>('bar');
  const [paletteId, setPaletteId] = useState<ChartPaletteId>('pink');
  const [rows, setRows] = useState<ChartRowInput[]>([
    { id: 'r1', label: 'Amostra 1', value: '12' },
    { id: 'r2', label: 'Amostra 2', value: '18' },
    { id: 'r3', label: 'Amostra 3', value: '15' },
  ]);
  const [yLabel, setYLabel] = useState('');
  const [caption, setCaption] = useState('');
  const [source, setSource] = useState('Autoria própria');
  const [pasteBox, setPasteBox] = useState('');
  const [error, setError] = useState('');

  const parsedData = useMemo(
    () =>
      rows
        .filter((r) => r.label.trim().length > 0)
        .map((r) => ({
          label: r.label.trim(),
          value: parseChartNumber(r.value),
        })),
    [rows],
  );

  const previewDataUrl = useMemo(() => {
    if (parsedData.length === 0) return '';
    try {
      return renderChartToDataUrl({
        type: chartType,
        paletteId,
        data: parsedData,
        yLabel,
      });
    } catch {
      return '';
    }
  }, [chartType, paletteId, parsedData, yLabel]);

  function handleApplyPaste(raw: string) {
    setPasteBox(raw);
    const items = parsePastedChartData(raw);
    if (items.length > 0) {
      setRows(
        items.map((item, idx) => ({
          id: `p_${idx}_${Date.now()}`,
          label: item.label,
          value: String(item.value).replace('.', ','),
        })),
      );
      setError('');
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (parsedData.length < 2) {
      setError('Adicione pelo menos 2 itens com nome e valor para gerar o gráfico.');
      return;
    }
    if (!caption.trim()) {
      setError('Digite uma legenda curta para o gráfico.');
      return;
    }
    const finalUrl = renderChartToDataUrl({
      type: chartType,
      paletteId,
      data: parsedData,
      yLabel,
    });

    onSave({
      id: createId('fig'),
      type: 'figure',
      dataUrl: finalUrl,
      caption: caption.trim(),
      source: source.trim() || 'Autoria própria',
    });
    onClose();
  }

  return (
    <ModalShell
      title={`Gerar Gráfico (Figura ${nextNumber})`}
      subtitle="100% offline • já entra formatado na ABNT e nos Slides"
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Tipo do gráfico */}
        <div>
          <p className="mb-1.5 text-xs font-bold uppercase tracking-wide text-[#6B7280]">
            Tipo de Gráfico
          </p>
          <div className="grid grid-cols-3 gap-2">
            {[
              { id: 'bar' as const, label: 'Barras', icon: BarChart3 },
              { id: 'line' as const, label: 'Linhas', icon: LineChart },
              { id: 'pie' as const, label: 'Pizza', icon: PieChart },
            ].map((opt) => {
              const Icon = opt.icon;
              const active = chartType === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  id={`chart-type-${opt.id}`}
                  onClick={() => setChartType(opt.id)}
                  className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-2xl border px-2 py-2 text-xs font-bold transition ${
                    active
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-deep)] shadow-xs'
                      : 'border-[var(--accent-border)] bg-white text-[#4B5563]'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  <span>{opt.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Paleta de cores */}
        <div className="grid grid-cols-3 gap-2">
          {(Object.keys(CHART_PALETTES) as ChartPaletteId[]).map((pid) => {
            const pal = CHART_PALETTES[pid];
            const active = paletteId === pid;
            return (
              <button
                key={pid}
                type="button"
                onClick={() => setPaletteId(pid)}
                className={`flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border px-2 py-1.5 text-[11px] font-bold transition ${
                  active
                    ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-deep)]'
                    : 'border-[var(--accent-border)] bg-white text-[#4B5563]'
                }`}
              >
                <span
                  className="h-3 w-3 rounded-full"
                  style={{ backgroundColor: pal.colors[0] }}
                />
                <span>{pal.name}</span>
              </button>
            );
          })}
        </div>

        {/* Prévia ao vivo */}
        {previewDataUrl && (
          <div className="overflow-hidden rounded-2xl border border-[var(--accent-border)] bg-white p-2 shadow-xs">
            <img
              src={previewDataUrl}
              alt="Prévia do gráfico"
              className="mx-auto max-h-48 w-full object-contain"
            />
          </div>
        )}

        {/* Colar direto do Excel / CSV */}
        <div>
          <label
            htmlFor="input-chart-paste"
            className="mb-1 block text-xs font-semibold text-[#6B7280]"
          >
            Colar do Excel/CSV (opcional — 2 colunas: Nome e Valor)
          </label>
          <textarea
            id="input-chart-paste"
            rows={2}
            className="input-abnt !min-h-[58px] text-xs"
            placeholder={'Ex:\nAmostra A\t14,5\nAmostra B\t22,0'}
            value={pasteBox}
            onChange={(e) => handleApplyPaste(e.target.value)}
          />
        </div>

        {/* Linhas manuais */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[#1F2937]">
              Dados do Gráfico
            </span>
            <button
              type="button"
              onClick={() =>
                setRows((prev) => [
                  ...prev,
                  {
                    id: createId('row'),
                    label: `Item ${prev.length + 1}`,
                    value: '10',
                  },
                ])
              }
              className="inline-flex items-center gap-1 rounded-xl bg-[var(--accent-soft)] px-2.5 py-1 text-xs font-bold text-[var(--accent-mid)]"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Adicionar linha</span>
            </button>
          </div>

          <div className="space-y-1.5">
            {rows.map((row, idx) => (
              <div key={row.id} className="flex items-center gap-2">
                <input
                  type="text"
                  className="input-abnt !min-h-[42px] flex-1 !py-1.5 text-sm"
                  placeholder={`Nome ${idx + 1}`}
                  value={row.label}
                  onChange={(e) =>
                    setRows((prev) =>
                      prev.map((r) =>
                        r.id === row.id ? { ...r, label: e.target.value } : r,
                      ),
                    )
                  }
                />
                <input
                  type="text"
                  inputMode="decimal"
                  className="input-abnt !min-h-[42px] w-24 !py-1.5 text-sm"
                  placeholder="Valor"
                  value={row.value}
                  onChange={(e) =>
                    setRows((prev) =>
                      prev.map((r) =>
                        r.id === row.id ? { ...r, value: e.target.value } : r,
                      ),
                    )
                  }
                />
                {rows.length > 2 && (
                  <button
                    type="button"
                    aria-label="Remover linha"
                    onClick={() =>
                      setRows((prev) => prev.filter((r) => r.id !== row.id))
                    }
                    className="flex h-10 w-9 shrink-0 items-center justify-center rounded-xl text-[#9CA3AF] hover:bg-red-50 hover:text-red-600"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>

        {chartType !== 'pie' && (
          <div>
            <label
              htmlFor="input-chart-ylabel"
              className="mb-1 block text-xs font-semibold text-[#6B7280]"
            >
              Unidade / Eixo vertical (opcional)
            </label>
            <input
              id="input-chart-ylabel"
              type="text"
              className="input-abnt !min-h-[42px] text-sm"
              placeholder="Ex: Concentração (mg/L) ou pH"
              value={yLabel}
              onChange={(e) => setYLabel(e.target.value)}
            />
          </div>
        )}

        <div>
          <label
            htmlFor="input-chart-caption"
            className="mb-1.5 block text-sm font-semibold text-[#1F2937]"
          >
            Legenda (aparece acima do gráfico) *
          </label>
          <input
            id="input-chart-caption"
            type="text"
            className="input-abnt"
            placeholder="Ex: Variação do pH nas amostras analisadas"
            value={caption}
            onChange={(e) => {
              setCaption(e.target.value);
              setError('');
            }}
          />
        </div>

        <div>
          <label
            htmlFor="input-chart-source"
            className="mb-1.5 block text-sm font-semibold text-[#1F2937]"
          >
            Fonte (aparece abaixo)
          </label>
          <input
            id="input-chart-source"
            type="text"
            className="input-abnt"
            placeholder="Ex: Autoria própria"
            value={source}
            onChange={(e) => setSource(e.target.value)}
          />
        </div>

        {error && (
          <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">
            {error}
          </p>
        )}

        <button
          type="submit"
          id="btn-save-chart"
          className="btn-primary flex w-full items-center justify-center gap-2 rounded-2xl px-4 py-3 text-base font-bold"
        >
          <BarChart3 className="h-5 w-5" />
          <span>Inserir Gráfico (Figura {nextNumber})</span>
        </button>
      </form>
    </ModalShell>
  );
}


