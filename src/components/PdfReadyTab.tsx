import {
  AlertCircle,
  BookMarked,
  Camera,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Circle,
  Download,
  Eye,
  FileText,
  Loader2,
  Presentation,
  Quote,
  Share2,
  Table2,
  Timer,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { generateAbntDocxBlob } from '../docx/docxGenerator';
import {
  generateAbntPdfBlob,
  triggerPdfDownload,
} from '../pdf/pdfGenerator';
import type { SlidePaletteId } from '../pptx/pptxGenerator';
import {
  SLIDE_PALETTES,
  generatePptxBlob,
  planSectionSlides,
} from '../pptx/pptxGenerator';
import type { AbntDocument, FontChoice } from '../types/document';
import {
  countInlineCitations,
  detectCommonTextIssues,
  hasInlineCitations,
} from '../utils/abntLinter';
import { PdfCanvasPreview } from './PdfCanvasPreview';
import { SlideRehearsalModal } from './SlideRehearsalModal';

interface PdfReadyTabProps {
  document: AbntDocument;
  onChangeFont: (font: FontChoice) => void;
  onToggleIncludeLists: (include: boolean) => void;
  onJumpToCover: () => void;
  onJumpToSection: (sectionId: string) => void;
}

export function PdfReadyTab({
  document: doc,
  onChangeFont,
  onToggleIncludeLists,
  onJumpToCover,
  onJumpToSection,
}: PdfReadyTabProps) {
  const [pdfResult, setPdfResult] = useState<{
    blob: Blob;
    filename: string;
  } | null>(null);
  const [generating, setGenerating] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [burstKey, setBurstKey] = useState(0);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const [slidePalette, setSlidePalette] =
    useState<SlidePaletteId>('soft-pink');
  const [showSlidePreview, setShowSlidePreview] = useState(false);
  const [showRehearsal, setShowRehearsal] = useState(false);
  const [generatingPptx, setGeneratingPptx] = useState(false);
  const [sharingPptx, setSharingPptx] = useState(false);
  const [pptxStatus, setPptxStatus] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const [generatingDocx, setGeneratingDocx] = useState(false);
  const [docxStatus, setDocxStatus] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const plannedSlides = useMemo(
    () => planSectionSlides(doc.sections),
    [doc.sections],
  );

  const estimatedSlidesCount = useMemo(() => {
    const refCount =
      doc.references.length > 0 ? Math.ceil(doc.references.length / 6) : 0;
    return 1 + plannedSlides.length + refCount + 1;
  }, [plannedSlides.length, doc.references.length]);

  const buildPreviewPdf = useCallback(async () => {
    setGenerating(true);
    setPreviewError(null);
    try {
      const result = await generateAbntPdfBlob(doc);
      setPdfResult(result);
    } catch (err) {
      setPreviewError(
        err instanceof Error
          ? err.message
          : 'Não foi possível gerar a prévia do PDF.',
      );
    } finally {
      setGenerating(false);
    }
  }, [doc]);

  useEffect(() => {
    void buildPreviewPdf();
  }, [buildPreviewPdf]);

  const stats = useMemo(() => {
    let figures = 0;
    let tables = 0;
    let quotes = 0;

    for (const sec of doc.sections) {
      for (const b of sec.blocks) {
        if (b.type === 'figure') figures += 1;
        else if (b.type === 'table') tables += 1;
        else if (b.type === 'quote') quotes += 1;
      }
      for (const sub of sec.subsections) {
        for (const b of sub.blocks) {
          if (b.type === 'figure') figures += 1;
          else if (b.type === 'table') tables += 1;
          else if (b.type === 'quote') quotes += 1;
        }
      }
    }

    const hasAnyAuthor =
      Boolean(doc.cover.author.trim()) ||
      Boolean(doc.cover.authors?.some((a) => a.trim()));

    const coverComplete = Boolean(
      doc.cover.institution.trim() &&
        doc.cover.title.trim() &&
        hasAnyAuthor &&
        doc.cover.city.trim(),
    );

    const allTexts = doc.sections.flatMap((s) => [
      s.content,
      ...s.subsections.map((sub) => sub.content),
    ]);
    const inlineCitationsCount = countInlineCitations(allTexts);
    const missingRefsForCitations =
      hasInlineCitations(allTexts) && doc.references.length === 0;

    const sectionChecklist = doc.sections.map((sec, idx) => {
      const filled =
        sec.content.trim().length > 0 ||
        sec.blocks.length > 0 ||
        sec.subsections.some(
          (sub) => sub.content.trim().length > 0 || sub.blocks.length > 0,
        );
      return {
        id: sec.id,
        number: idx + 1,
        title: sec.title.trim() || `Seção ${idx + 1}`,
        filled,
      };
    });

    const emptySections = sectionChecklist.filter((s) => !s.filled);

    const textIssues = detectCommonTextIssues(doc.sections);

    return {
      figures,
      tables,
      quotes: quotes + inlineCitationsCount,
      references: doc.references.length,
      coverComplete,
      hasTitle: Boolean(doc.cover.title.trim()),
      hasAnyAuthor,
      missingRefsForCitations,
      emptySections,
      textIssues,
      sectionChecklist,
    };
  }, [doc]);

  async function handleDownload() {
    setStatusMessage(null);
    try {
      const result = pdfResult ?? (await generateAbntPdfBlob(doc));
      if (!pdfResult) setPdfResult(result);
      triggerPdfDownload(result.blob, result.filename);
      setBurstKey((k) => k + 1);
      setStatusMessage({
        type: 'success',
        text: `PDF prontinho! Arrasou! 💖 (${result.filename})`,
      });
    } catch (err) {
      setStatusMessage({
        type: 'error',
        text:
          err instanceof Error
            ? err.message
            : 'Não foi possível gerar o PDF. Tente novamente.',
      });
    }
  }

  async function handleShare() {
    setSharing(true);
    setStatusMessage(null);
    try {
      const result = pdfResult ?? (await generateAbntPdfBlob(doc));
      if (!pdfResult) setPdfResult(result);

      const file = new File([result.blob], result.filename, {
        type: 'application/pdf',
      });

      if (
        typeof navigator !== 'undefined' &&
        typeof navigator.share === 'function' &&
        (!navigator.canShare || navigator.canShare({ files: [file] }))
      ) {
        await navigator.share({
          title: doc.cover.title.trim() || 'Trabalho ABNT',
          text: 'Trabalho formatado nas normas ABNT pelo Formatta.',
          files: [file],
        });
        setStatusMessage({
          type: 'success',
          text: 'Compartilhamento aberto com sucesso!',
        });
      } else {
        // Fallback em navegadores desktop sem Web Share de arquivos: baixa direto
        triggerPdfDownload(result.blob, result.filename);
        setStatusMessage({
          type: 'success',
          text: `Este navegador não suporta envio direto de arquivos; baixamos "${result.filename}" para você enviar.`,
        });
      }
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        return;
      }
      setStatusMessage({
        type: 'error',
        text: 'Não foi possível compartilhar o PDF neste navegador.',
      });
    } finally {
      setSharing(false);
    }
  }

  async function handleDownloadPptx() {
    setGeneratingPptx(true);
    setPptxStatus(null);
    try {
      const { blob, filename } = await generatePptxBlob(doc, slidePalette);
      triggerPdfDownload(blob, filename);
      setBurstKey((k) => k + 1);
      setPptxStatus({
        type: 'success',
        text: `Slides prontinhos! 💖 (${filename})`,
      });
    } catch (err) {
      setPptxStatus({
        type: 'error',
        text:
          err instanceof Error
            ? err.message
            : 'Não foi possível gerar os slides.',
      });
    } finally {
      setGeneratingPptx(false);
    }
  }

  async function handleSharePptx() {
    setSharingPptx(true);
    setPptxStatus(null);
    try {
      const { blob, filename } = await generatePptxBlob(doc, slidePalette);
      const file = new File([blob], filename, {
        type: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
      });

      if (
        typeof navigator !== 'undefined' &&
        typeof navigator.share === 'function' &&
        (!navigator.canShare || navigator.canShare({ files: [file] }))
      ) {
        await navigator.share({
          title: doc.cover.title.trim() || 'Apresentação Formatta',
          text: 'Slides gerados automaticamente pelo Formatta.',
          files: [file],
        });
        setPptxStatus({
          type: 'success',
          text: 'Compartilhamento dos slides aberto!',
        });
      } else {
        triggerPdfDownload(blob, filename);
        setPptxStatus({
          type: 'success',
          text: `Este navegador não suporta envio direto; baixamos "${filename}" para você enviar.`,
        });
      }
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') return;
      setPptxStatus({
        type: 'error',
        text: 'Não foi possível compartilhar os slides neste navegador.',
      });
    } finally {
      setSharingPptx(false);
    }
  }

  async function handleDownloadDocx() {
    setGeneratingDocx(true);
    setDocxStatus(null);
    try {
      const { blob, filename } = await generateAbntDocxBlob(doc);
      triggerPdfDownload(blob, filename);
      setBurstKey((k) => k + 1);
      setDocxStatus({
        type: 'success',
        text: `Word ABNT pronto! 💖 (${filename})`,
      });
    } catch (err) {
      setDocxStatus({
        type: 'error',
        text:
          err instanceof Error
            ? err.message
            : 'Não foi possível gerar o arquivo Word.',
      });
    } finally {
      setGeneratingDocx(false);
    }
  }

  const hasAnyWarning =
    !stats.hasTitle ||
    !stats.hasAnyAuthor ||
    stats.missingRefsForCitations ||
    stats.emptySections.length > 0 ||
    stats.textIssues.length > 0;

  return (
    <section className="space-y-4" aria-label="Exportar">
      {/* Checklist Final antes de Baixar */}
      <div className="card-surface rounded-3xl p-4">
        <div className="mb-2.5 flex items-center justify-between gap-2">
          <p className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wide text-[#1F2937]">
            <CheckCircle2
              className={`h-4 w-4 shrink-0 ${
                hasAnyWarning ? 'text-amber-500' : 'text-emerald-500'
              }`}
            />
            <span>Checklist Final antes de Baixar</span>
          </p>
          <span
            className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
              hasAnyWarning
                ? 'bg-amber-100 text-amber-800'
                : 'animate-ready-glow animate-pill-pop bg-emerald-100 text-emerald-800'
            }`}
          >
            {hasAnyWarning ? 'Ver pendências' : 'Pronto! 💖'}
          </span>
        </div>

        <ul className="space-y-1.5 text-xs">
          <li>
            <button
              type="button"
              onClick={onJumpToCover}
              className={`flex w-full items-center justify-between rounded-2xl px-3 py-2 text-left transition ${
                stats.hasTitle && stats.hasAnyAuthor
                  ? 'bg-emerald-50/70 text-emerald-900'
                  : 'bg-amber-50 text-amber-900 hover:bg-amber-100/80'
              }`}
            >
              <span className="font-semibold">
                {stats.hasTitle && stats.hasAnyAuthor ? '✅' : '⚠️'} Capa (Título
                e Autora)
              </span>
              <span className="text-[11px] font-bold">
                {stats.hasTitle && stats.hasAnyAuthor ? 'OK' : 'Preencher'}
              </span>
            </button>
          </li>

          <li>
            <button
              type="button"
              onClick={() =>
                onJumpToSection(
                  stats.emptySections[0]?.id ??
                    doc.sections[0]?.id ??
                    'sec_intro',
                )
              }
              className={`flex w-full items-center justify-between rounded-2xl px-3 py-2 text-left transition ${
                stats.emptySections.length === 0
                  ? 'bg-emerald-50/70 text-emerald-900'
                  : 'bg-amber-50 text-amber-900 hover:bg-amber-100/80'
              }`}
            >
              <span className="font-semibold">
                {stats.emptySections.length === 0 ? '✅' : '⚠️'} Seções
                preenchidas ({doc.sections.length - stats.emptySections.length}/
                {doc.sections.length})
              </span>
              <span className="text-[11px] font-bold">
                {stats.emptySections.length === 0 ? 'OK' : 'Completar'}
              </span>
            </button>
          </li>

          <li>
            <button
              type="button"
              onClick={() =>
                onJumpToSection(
                  stats.textIssues[0]?.sectionId ??
                    doc.sections[0]?.id ??
                    'sec_intro',
                )
              }
              className={`flex w-full items-center justify-between rounded-2xl px-3 py-2 text-left transition ${
                stats.textIssues.length === 0
                  ? 'bg-emerald-50/70 text-emerald-900'
                  : 'bg-amber-50 text-amber-900 hover:bg-amber-100/80'
              }`}
            >
              <span className="font-semibold">
                {stats.textIssues.length === 0 ? '✅' : '⚠️'} Revisão ABNT
                (aspas, parênteses e frases)
              </span>
              <span className="text-[11px] font-bold">
                {stats.textIssues.length === 0
                  ? 'OK'
                  : `${stats.textIssues.length} aviso(s)`}
              </span>
            </button>
          </li>

          <li>
            <button
              type="button"
              onClick={() =>
                onJumpToSection(doc.sections[0]?.id ?? 'sec_intro')
              }
              className={`flex w-full items-center justify-between rounded-2xl px-3 py-2 text-left transition ${
                !stats.missingRefsForCitations
                  ? 'bg-emerald-50/70 text-emerald-900'
                  : 'bg-amber-50 text-amber-900 hover:bg-amber-100/80'
              }`}
            >
              <span className="font-semibold">
                {!stats.missingRefsForCitations ? '✅' : '⚠️'} Referências
                bibliográficas ({doc.references.length})
              </span>
              <span className="text-[11px] font-bold">
                {!stats.missingRefsForCitations ? 'OK' : 'Adicionar'}
              </span>
            </button>
          </li>
        </ul>
      </div>

      {/* Pré-visualização Real Paginada */}
      <PdfCanvasPreview
        pdfBlob={pdfResult?.blob ?? null}
        generating={generating}
        error={previewError}
        onRetry={buildPreviewPdf}
      />

      {/* Ações de Download e Compartilhamento */}
      <div className="card-surface rounded-3xl p-5">
        <div className="mb-4">
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-[#6B7280]">
            Fonte oficial ABNT (offline)
          </p>
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              id="btn-font-sans"
              onClick={() => onChangeFont('sans')}
              className={`min-h-[48px] rounded-2xl border px-3 py-2 text-left transition ${
                doc.font === 'sans'
                  ? 'border-[#EC4899] bg-[#FDF2F8] text-[#9D174D] ring-2 ring-[#EC4899]/20'
                  : 'border-[#FCE7F3] bg-white text-[#374151] hover:bg-[#FFF9FB]'
              }`}
            >
              <span className="block text-sm font-bold">Arial</span>
              <span className="block text-[11px] opacity-80">
                Sem serifa (Liberation Sans)
              </span>
            </button>

            <button
              type="button"
              id="btn-font-serif"
              onClick={() => onChangeFont('serif')}
              className={`min-h-[48px] rounded-2xl border px-3 py-2 text-left transition ${
                doc.font === 'serif'
                  ? 'border-[#EC4899] bg-[#FDF2F8] text-[#9D174D] ring-2 ring-[#EC4899]/20'
                  : 'border-[#FCE7F3] bg-white text-[#374151] hover:bg-[#FFF9FB]'
              }`}
            >
              <span className="block font-serif text-sm font-bold">
                Times New Roman
              </span>
              <span className="block text-[11px] opacity-80">
                Serifada (Liberation Serif)
              </span>
            </button>
          </div>
        </div>

        {(stats.figures > 0 || stats.tables > 0) && (
          <label className="mb-4 flex min-h-[44px] cursor-pointer items-center gap-2.5 rounded-2xl bg-[var(--canvas-bg)] px-3.5 py-2 text-xs font-semibold text-[#1F2937] border border-[var(--accent-border)]">
            <input
              id="toggle-include-lists"
              type="checkbox"
              checked={Boolean(doc.includeLists)}
              onChange={(e) => onToggleIncludeLists(e.target.checked)}
              className="h-4 w-4 accent-[var(--accent)]"
            />
            <span>
              Incluir Lista de Ilustrações / Tabelas antes do Sumário
            </span>
          </label>
        )}

        <div className="relative space-y-2.5">
          {burstKey > 0 && (
            <div
              key={burstKey}
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 z-20 flex justify-center"
            >
              {[
                { symbol: '💖', x: '-90px', rot: '-20deg', left: '25%' },
                { symbol: '✨', x: '-45px', rot: '18deg', left: '38%' },
                { symbol: '🌸', x: '0px', rot: '-12deg', left: '50%' },
                { symbol: '💕', x: '50px', rot: '22deg', left: '62%' },
                { symbol: '💖', x: '95px', rot: '-18deg', left: '75%' },
              ].map((item, idx) => (
                <span
                  key={idx}
                  className="animate-confetti-rise absolute text-xl select-none"
                  style={
                    {
                      left: item.left,
                      '--burst-x': item.x,
                      '--burst-rot': item.rot,
                      animationDelay: `${idx * 45}ms`,
                    } as React.CSSProperties
                  }
                >
                  {item.symbol}
                </span>
              ))}
            </div>
          )}

          <button
            type="button"
            id="btn-download-pdf"
            disabled={generating}
            onClick={handleDownload}
            className="btn-primary btn-shimmer flex min-h-[56px] w-full items-center justify-center gap-2.5 rounded-2xl px-6 py-4 text-base font-bold"
          >
            {generating ? (
              <>
                <Loader2 className="h-5 w-5 animate-spin" />
                <span>Montando PDF ABNT...</span>
              </>
            ) : (
              <>
                <Download className="h-5 w-5" />
                <span>Baixar PDF ABNT</span>
              </>
            )}
          </button>

          <button
            type="button"
            id="btn-share-pdf"
            disabled={generating || sharing}
            onClick={handleShare}
            className="btn-soft flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl px-5 py-3 text-sm font-bold"
          >
            {sharing ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Preparando compartilhamento...</span>
              </>
            ) : (
              <>
                <Share2 className="h-4 w-4" />
                <span>Compartilhar PDF (WhatsApp / Drive)</span>
              </>
            )}
          </button>
        </div>

        {statusMessage && (
          <div
            role="status"
            className={`animate-celebrate mt-3 flex items-center gap-2 rounded-2xl px-3.5 py-2.5 text-sm font-medium ${
              statusMessage.type === 'success'
                ? 'bg-[var(--accent-soft)] text-[var(--accent-deep)] border border-[var(--accent-border-strong)]'
                : 'bg-red-50 text-red-700'
            }`}
          >
            {statusMessage.type === 'success' ? (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            ) : (
              <AlertCircle className="h-4 w-4 shrink-0" />
            )}
            <span className="min-w-0 break-all">{statusMessage.text}</span>
          </div>
        )}
      </div>

      {/* Card: Gerar Slides (.pptx) */}
      <div className="card-surface rounded-3xl p-5">
        <div className="mb-4 flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[var(--accent-soft)] text-[var(--accent)]">
              <Presentation className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-[#1F2937]">
                Gerar Slides (.pptx)
              </h3>
              <p className="mt-0.5 text-xs text-[#6B7280]">
                Transforma seu relatório em tópicos curtos, capa e encerramento
                (16:9).
              </p>
            </div>
          </div>
          <span className="shrink-0 rounded-full bg-[var(--accent-soft)] px-2.5 py-1 text-[11px] font-bold text-[var(--accent-mid)]">
            ~{estimatedSlidesCount} slides
          </span>
        </div>

        {/* Seletor de 3 Paletas */}
        <div className="mb-4">
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-[#6B7280]">
            Estilo dos slides
          </p>
          <div className="grid grid-cols-3 gap-2">
            {(
              Object.values(SLIDE_PALETTES) as Array<
                (typeof SLIDE_PALETTES)[SlidePaletteId]
              >
            ).map((pal) => {
              const active = slidePalette === pal.id;
              return (
                <button
                  key={pal.id}
                  id={`slide-palette-${pal.id}`}
                  type="button"
                  onClick={() => setSlidePalette(pal.id)}
                  className={`flex min-h-[58px] flex-col items-center justify-center gap-1.5 rounded-2xl border p-2 text-center transition ${
                    active
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)] ring-2 ring-[var(--accent)]/20'
                      : 'border-[var(--accent-border)] bg-white hover:bg-[#FFF9FB]'
                  }`}
                >
                  <span className="flex items-center gap-1">
                    <span
                      className="h-4 w-4 rounded-full border border-black/10"
                      style={{ backgroundColor: `#${pal.bg}` }}
                    />
                    <span
                      className="h-4 w-4 rounded-full"
                      style={{ backgroundColor: `#${pal.accent}` }}
                    />
                  </span>
                  <span className="text-[11px] font-bold leading-tight text-[#1F2937]">
                    {pal.name}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-2.5">
          <button
            type="button"
            id="btn-download-pptx"
            disabled={generatingPptx}
            onClick={handleDownloadPptx}
            className="btn-primary flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl px-5 py-3.5 text-sm font-bold sm:text-base"
          >
            {generatingPptx ? (
              <>
                <Loader2 className="h-5 w-5 animate-spin" />
                <span>Montando Slides...</span>
              </>
            ) : (
              <>
                <Presentation className="h-5 w-5" />
                <span>Baixar Slides (.pptx)</span>
              </>
            )}
          </button>

          <button
            type="button"
            id="btn-share-pptx"
            disabled={generatingPptx || sharingPptx}
            onClick={handleSharePptx}
            className="btn-soft flex min-h-[46px] w-full items-center justify-center gap-2 rounded-2xl px-4 py-2.5 text-sm font-bold"
          >
            {sharingPptx ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Preparando compartilhamento...</span>
              </>
            ) : (
              <>
                <Share2 className="h-4 w-4" />
                <span>Compartilhar Slides (WhatsApp / Canva)</span>
              </>
            )}
          </button>
        </div>

        {pptxStatus && (
          <div
            role="status"
            className={`animate-celebrate mt-3 flex items-center gap-2 rounded-2xl px-3.5 py-2.5 text-sm font-medium ${
              pptxStatus.type === 'success'
                ? 'border border-[var(--accent-border-strong)] bg-[var(--accent-soft)] text-[var(--accent-deep)]'
                : 'bg-red-50 text-red-700'
            }`}
          >
            {pptxStatus.type === 'success' ? (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            ) : (
              <AlertCircle className="h-4 w-4 shrink-0" />
            )}
            <span className="min-w-0 break-all">{pptxStatus.text}</span>
          </div>
        )}

        {/* Prévia rápida dos Slides + Modo Ensaio */}
        <div className="mt-4 space-y-2 border-t border-[var(--accent-border)] pt-3">
          <button
            type="button"
            id="btn-open-rehearsal"
            onClick={() => setShowRehearsal(true)}
            className="btn-soft flex min-h-[44px] w-full items-center justify-center gap-2 rounded-2xl px-4 py-2 text-xs font-bold sm:text-sm"
          >
            <Timer className="h-4 w-4" />
            <span>Ensaiar Apresentação (com Cronômetro)</span>
          </button>

          <button
            type="button"
            id="btn-toggle-slide-preview"
            onClick={() => setShowSlidePreview((v) => !v)}
            className="flex min-h-[40px] w-full items-center justify-between rounded-xl px-2 py-1.5 text-xs font-bold text-[var(--accent-mid)] hover:bg-[var(--accent-soft)]"
          >
            <span className="inline-flex items-center gap-1.5">
              <Eye className="h-4 w-4" />
              <span>Ver prévia dos {estimatedSlidesCount} slides</span>
            </span>
            {showSlidePreview ? (
              <ChevronUp className="h-4 w-4" />
            ) : (
              <ChevronDown className="h-4 w-4" />
            )}
          </button>

          {showSlidePreview && (
            <div className="mt-2.5 max-h-64 space-y-2 overflow-y-auto pr-1">
              <div
                className="rounded-2xl border p-3 text-xs"
                style={{
                  backgroundColor: `#${SLIDE_PALETTES[slidePalette].bg}`,
                  borderColor: `#${SLIDE_PALETTES[slidePalette].soft}`,
                }}
              >
                <p
                  className="text-[10px] font-bold uppercase"
                  style={{ color: `#${SLIDE_PALETTES[slidePalette].accent}` }}
                >
                  Slide 1 • Capa
                </p>
                <p className="mt-0.5 font-bold text-[#1F2937]">
                  {doc.cover.title.trim() || 'Trabalho Acadêmico'}
                </p>
              </div>

              {plannedSlides.map((s, idx) => (
                <div
                  key={idx}
                  className="rounded-2xl border p-3 text-xs"
                  style={{
                    backgroundColor: `#${SLIDE_PALETTES[slidePalette].bg}`,
                    borderColor: `#${SLIDE_PALETTES[slidePalette].soft}`,
                  }}
                >
                  <p
                    className="text-[10px] font-bold uppercase"
                    style={{ color: `#${SLIDE_PALETTES[slidePalette].accent}` }}
                  >
                    Slide {idx + 2} • {s.title}
                  </p>
                  {s.bullets.length > 0 && (
                    <ul className="mt-1 list-disc space-y-0.5 pl-4 text-[11px] text-[#374151]">
                      {s.bullets.map((b, bIdx) => (
                        <li key={bIdx}>{b}</li>
                      ))}
                    </ul>
                  )}
                  {s.media && (
                    <p className="mt-1 text-[11px] font-semibold text-[#6B7280]">
                      + {s.media.kind === 'figure' ? 'Figura' : 'Tabela'}{' '}
                      {s.media.number} à direita
                    </p>
                  )}
                </div>
              ))}

              <div
                className="rounded-2xl border p-3 text-center text-xs"
                style={{
                  backgroundColor: `#${SLIDE_PALETTES[slidePalette].soft}`,
                  borderColor: `#${SLIDE_PALETTES[slidePalette].soft}`,
                }}
              >
                <p
                  className="font-bold"
                  style={{ color: `#${SLIDE_PALETTES[slidePalette].accent}` }}
                >
                  Último Slide • Obrigada!
                </p>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Card: Exportar Word (.docx) */}
      <div className="card-surface rounded-3xl p-5">
        <div className="mb-3 flex items-start gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[var(--accent-soft)] text-[var(--accent)]">
            <FileText className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-[#1F2937]">
              Baixar Word Editável (.docx)
            </h3>
            <p className="mt-0.5 text-xs text-[#6B7280]">
              Caso o professor peça entrega em Word já formatado na ABNT
              (margens 3/3/2/2 cm, fonte 12 e recuo 1,25 cm).
            </p>
          </div>
        </div>

        <button
          type="button"
          id="btn-download-docx"
          disabled={generatingDocx}
          onClick={handleDownloadDocx}
          className="btn-soft flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl px-5 py-3 text-sm font-bold"
        >
          {generatingDocx ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Montando Word ABNT...</span>
            </>
          ) : (
            <>
              <Download className="h-4 w-4" />
              <span>Baixar Word (.docx)</span>
            </>
          )}
        </button>

        {docxStatus && (
          <div
            role="status"
            className={`animate-celebrate mt-3 flex items-center gap-2 rounded-2xl px-3.5 py-2.5 text-sm font-medium ${
              docxStatus.type === 'success'
                ? 'border border-[var(--accent-border-strong)] bg-[var(--accent-soft)] text-[var(--accent-deep)]'
                : 'bg-red-50 text-red-700'
            }`}
          >
            {docxStatus.type === 'success' ? (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            ) : (
              <AlertCircle className="h-4 w-4 shrink-0" />
            )}
            <span className="min-w-0 break-all">{docxStatus.text}</span>
          </div>
        )}
      </div>

      {/* Checklist de Seções */}
      <div className="card-surface rounded-3xl p-5">
        <h3 className="mb-3 text-base font-bold text-[#1F2937]">
          Checklist do Trabalho
        </h3>

        <ul className="space-y-2">
          <li>
            <button
              type="button"
              onClick={onJumpToCover}
              className="flex min-h-[46px] w-full items-center justify-between gap-3 rounded-2xl bg-[#FFF9FB] px-3.5 py-2.5 text-left transition hover:bg-[#FDF2F8]"
            >
              <span className="flex items-center gap-2.5 text-sm font-semibold text-[#1F2937]">
                {stats.coverComplete ? (
                  <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-500" />
                ) : (
                  <Circle className="h-5 w-5 shrink-0 text-[#F472B6]" />
                )}
                Capa e Folha de Rosto
              </span>
              <span className="text-xs font-medium text-[#BE185D]">
                {stats.coverComplete ? 'Completa' : 'Completar'}
              </span>
            </button>
          </li>

          {stats.sectionChecklist.map((item) => (
            <li key={item.id}>
              <button
                type="button"
                onClick={() => onJumpToSection(item.id)}
                className="flex min-h-[46px] w-full items-center justify-between gap-3 rounded-2xl bg-[#FFF9FB] px-3.5 py-2.5 text-left transition hover:bg-[#FDF2F8]"
              >
                <span className="flex min-w-0 items-center gap-2.5 text-sm font-medium text-[#1F2937]">
                  {item.filled ? (
                    <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-500" />
                  ) : (
                    <Circle className="h-5 w-5 shrink-0 text-[#D1D5DB]" />
                  )}
                  <span className="truncate">
                    {item.number}. {item.title}
                  </span>
                </span>
                <span
                  className={`shrink-0 text-xs font-medium ${
                    item.filled ? 'text-emerald-600' : 'text-[#6B7280]'
                  }`}
                >
                  {item.filled ? 'Preenchida' : 'Vazia'}
                </span>
              </button>
            </li>
          ))}
        </ul>

        <div className="mt-4 grid grid-cols-4 gap-2 text-center">
          <div className="rounded-2xl bg-[#FDF2F8] p-2.5">
            <Camera className="mx-auto mb-1 h-4 w-4 text-[#EC4899]" />
            <p className="text-sm font-bold text-[#1F2937]">{stats.figures}</p>
            <p className="text-[11px] text-[#6B7280]">Figuras</p>
          </div>
          <div className="rounded-2xl bg-[#FDF2F8] p-2.5">
            <Table2 className="mx-auto mb-1 h-4 w-4 text-[#EC4899]" />
            <p className="text-sm font-bold text-[#1F2937]">{stats.tables}</p>
            <p className="text-[11px] text-[#6B7280]">Tabelas</p>
          </div>
          <div className="rounded-2xl bg-[#FDF2F8] p-2.5">
            <Quote className="mx-auto mb-1 h-4 w-4 text-[#EC4899]" />
            <p className="text-sm font-bold text-[#1F2937]">{stats.quotes}</p>
            <p className="text-[11px] text-[#6B7280]">Citações</p>
          </div>
          <div className="rounded-2xl bg-[#FDF2F8] p-2.5">
            <BookMarked className="mx-auto mb-1 h-4 w-4 text-[#EC4899]" />
            <p className="text-sm font-bold text-[#1F2937]">
              {stats.references}
            </p>
            <p className="text-[11px] text-[#6B7280]">Refer.</p>
          </div>
        </div>
      </div>
      {showRehearsal && (
        <SlideRehearsalModal
          document={doc}
          paletteId={slidePalette}
          onClose={() => setShowRehearsal(false)}
        />
      )}
    </section>
  );
}
