import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  MessageSquareText,
  Pause,
  Play,
  RotateCcw,
  Timer,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { SlidePaletteId } from '../pptx/pptxGenerator';
import {
  SLIDE_PALETTES,
  planSectionSlides,
} from '../pptx/pptxGenerator';
import type { AbntDocument } from '../types/document';
import { formatAbntReference, sortReferencesAlphabetically } from '../utils/abntLinter';

interface SlideRehearsalModalProps {
  document: AbntDocument;
  paletteId: SlidePaletteId;
  onClose: () => void;
}

interface RehearsalSlide {
  kind: 'cover' | 'section' | 'refs' | 'end';
  title: string;
  subtitle?: string;
  bullets?: string[];
  mediaLabel?: string;
  mediaImage?: string;
  notes: string;
}

function formatTime(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function SlideRehearsalModal({
  document: doc,
  paletteId,
  onClose,
}: SlideRehearsalModalProps) {
  const palette = SLIDE_PALETTES[paletteId] ?? SLIDE_PALETTES['soft-pink'];
  const [slideIdx, setSlideIdx] = useState(0);
  const [targetMinutes, setTargetMinutes] = useState(5);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [running, setRunning] = useState(false);
  const [showNotes, setShowNotes] = useState(true);
  const touchStartX = useRef<number | null>(null);

  const slides = useMemo<RehearsalSlide[]>(() => {
    const title = doc.cover.title.trim() || 'Trabalho Acadêmico';
    const course = doc.cover.course.trim();
    const rawAuthors =
      Array.isArray(doc.cover.authors) && doc.cover.authors.length > 0
        ? doc.cover.authors
        : [doc.cover.author];
    const authors = rawAuthors
      .map((a) => a.trim())
      .filter(Boolean)
      .sort((a, b) => a.localeCompare(b, 'pt-BR', { sensitivity: 'base' }))
      .join(' • ');

    const list: RehearsalSlide[] = [
      {
        kind: 'cover',
        title,
        subtitle: [authors || 'Nome da Autora', course].filter(Boolean).join(' • '),
        notes: `Olá! Hoje vou apresentar o trabalho "${title}"${course ? `, da disciplina ${course}` : ''}.`,
      },
    ];

    const planned = planSectionSlides(doc.sections);
    for (const s of planned) {
      list.push({
        kind: 'section',
        title: s.title,
        bullets: s.bullets,
        mediaLabel: s.media
          ? s.media.kind === 'figure'
            ? `Figura ${s.media.number}: ${s.media.block.caption}`
            : `Tabela ${s.media.number}: ${s.media.block.title}`
          : undefined,
        mediaImage: s.media?.kind === 'figure' ? s.media.block.dataUrl : undefined,
        notes:
          s.speakerNotes ||
          'Explique os pontos principais deste tópico com calma.',
      });
    }

    const sortedRefs = sortReferencesAlphabetically(doc.references);
    if (sortedRefs.length > 0) {
      list.push({
        kind: 'refs',
        title: 'REFERÊNCIAS',
        bullets: sortedRefs
          .slice(0, 5)
          .map((r) => formatAbntReference(r).fullPlainText),
        notes: 'Estas foram as principais fontes utilizadas no trabalho.',
      });
    }

    list.push({
      kind: 'end',
      title: 'Obrigada!',
      subtitle: [authors, course].filter(Boolean).join(' • '),
      notes: 'Muito obrigada pela atenção! Fico à disposição para perguntas.',
    });

    return list;
  }, [doc]);

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      setElapsedSeconds((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [running]);

  const currentSlide = slides[slideIdx] ?? slides[0];
  const targetSeconds = targetMinutes * 60;
  const isOvertime = elapsedSeconds > targetSeconds;
  const progressPct = Math.min(
    100,
    Math.round((elapsedSeconds / targetSeconds) * 100),
  );

  function handleTouchStart(e: React.TouchEvent<HTMLDivElement>) {
    touchStartX.current = e.touches[0]?.clientX ?? null;
  }

  function handleTouchEnd(e: React.TouchEvent<HTMLDivElement>) {
    if (touchStartX.current === null) return;
    const endX = e.changedTouches[0]?.clientX ?? touchStartX.current;
    const diff = touchStartX.current - endX;
    if (diff > 45 && slideIdx < slides.length - 1) {
      setSlideIdx((i) => i + 1);
    } else if (diff < -45 && slideIdx > 0) {
      setSlideIdx((i) => i - 1);
    }
    touchStartX.current = null;
  }

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex flex-col bg-[#1F2937] text-white"
      role="dialog"
      aria-modal="true"
      aria-label="Modo Ensaiar Apresentação"
    >
      {/* Barra superior com Cronômetro */}
      <div className="border-b border-white/10 bg-[#111827] px-4 pb-3 pt-3 safe-top">
        <div className="mx-auto flex max-w-2xl items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Timer
              className={`h-5 w-5 ${
                isOvertime ? 'text-amber-400 animate-pulse' : 'text-[#F472B6]'
              }`}
            />
            <span
              id="rehearsal-timer-display"
              className={`font-mono text-base font-bold ${
                isOvertime ? 'text-amber-300' : 'text-white'
              }`}
            >
              {formatTime(elapsedSeconds)}
            </span>
            <span className="text-xs text-white/60">
              / {formatTime(targetSeconds)}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <select
              aria-label="Tempo alvo do ensaio"
              value={targetMinutes}
              onChange={(e) => setTargetMinutes(Number(e.target.value))}
              className="min-h-[36px] rounded-xl bg-white/10 px-2 py-1 text-xs font-bold text-white focus:outline-none"
            >
              <option value={3} className="text-[#1F2937]">
                3 min
              </option>
              <option value={5} className="text-[#1F2937]">
                5 min
              </option>
              <option value={10} className="text-[#1F2937]">
                10 min
              </option>
            </select>

            <button
              type="button"
              id="btn-rehearsal-play-pause"
              onClick={() => setRunning((r) => !r)}
              aria-label={running ? 'Pausar cronômetro' : 'Iniciar cronômetro'}
              className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#EC4899] text-white transition active:scale-95"
            >
              {running ? (
                <Pause className="h-4 w-4" />
              ) : (
                <Play className="h-4 w-4" />
              )}
            </button>

            <button
              type="button"
              id="btn-rehearsal-reset"
              onClick={() => {
                setRunning(false);
                setElapsedSeconds(0);
              }}
              aria-label="Zerar cronômetro"
              className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/10 text-white transition hover:bg-white/20 active:scale-95"
            >
              <RotateCcw className="h-4 w-4" />
            </button>

            <button
              type="button"
              id="btn-close-rehearsal"
              onClick={onClose}
              aria-label="Sair do ensaio"
              className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/10 text-white transition hover:bg-white/20"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Barra de progresso do tempo */}
        <div className="mx-auto mt-2.5 h-1.5 max-w-2xl overflow-hidden rounded-full bg-white/10">
          <div
            className={`h-full transition-all duration-500 ${
              isOvertime ? 'bg-amber-400' : 'bg-[#EC4899]'
            }`}
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </div>

      {/* Palco do Slide (16:9 responsivo + swipe) */}
      <div
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        className="flex flex-1 flex-col justify-between overflow-y-auto px-4 py-4"
      >
        <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center">
          <div
            className="relative flex aspect-video w-full flex-col justify-between overflow-hidden rounded-3xl p-5 shadow-2xl"
            style={{
              backgroundColor: `#${
                currentSlide.kind === 'end' ? palette.soft : palette.bg
              }`,
              color: `#${palette.text}`,
            }}
          >
            {currentSlide.kind === 'cover' ? (
              <div className="my-auto space-y-2 text-left">
                <p
                  className="text-xs font-bold uppercase tracking-wide"
                  style={{ color: `#${palette.accent}` }}
                >
                  Capa da Apresentação
                </p>
                <h2 className="text-lg font-extrabold leading-tight sm:text-2xl">
                  {currentSlide.title}
                </h2>
                {currentSlide.subtitle && (
                  <p className="text-xs text-[#6B7280] sm:text-sm">
                    {currentSlide.subtitle}
                  </p>
                )}
              </div>
            ) : currentSlide.kind === 'end' ? (
              <div className="my-auto text-center">
                <h2
                  className="text-3xl font-extrabold sm:text-4xl"
                  style={{ color: `#${palette.accent}` }}
                >
                  {currentSlide.title}
                </h2>
                {currentSlide.subtitle && (
                  <p className="mt-2 text-xs font-medium text-[#4B5563] sm:text-sm">
                    {currentSlide.subtitle}
                  </p>
                )}
              </div>
            ) : (
              <div className="flex h-full flex-col">
                <h2
                  className="mb-2 border-b pb-1.5 text-sm font-extrabold uppercase sm:text-lg"
                  style={{
                    color: `#${palette.accent}`,
                    borderColor: `#${palette.soft}`,
                  }}
                >
                  {currentSlide.title}
                </h2>
                <div className="flex flex-1 items-start gap-3 overflow-hidden">
                  {currentSlide.bullets && currentSlide.bullets.length > 0 && (
                    <ul className="flex-1 list-disc space-y-1.5 pl-4 text-xs leading-snug sm:text-sm">
                      {currentSlide.bullets.map((b, i) => (
                        <li key={i}>{b}</li>
                      ))}
                    </ul>
                  )}
                  {currentSlide.mediaImage && (
                    <img
                      src={currentSlide.mediaImage}
                      alt={currentSlide.mediaLabel || 'Figura'}
                      className="h-28 w-28 shrink-0 rounded-xl object-contain bg-white p-1 shadow sm:h-36 sm:w-36"
                    />
                  )}
                </div>
                {currentSlide.mediaLabel && !currentSlide.mediaImage && (
                  <p className="mt-1 text-[11px] font-semibold text-[#6B7280]">
                    📊 {currentSlide.mediaLabel}
                  </p>
                )}
              </div>
            )}
          </div>

          {/* Cola do Apresentador */}
          <div className="mt-3 rounded-2xl bg-white/10 p-3">
            <button
              type="button"
              onClick={() => setShowNotes((v) => !v)}
              className="flex w-full items-center justify-between text-xs font-bold text-[#F9A8D4]"
            >
              <span className="inline-flex items-center gap-1.5">
                <MessageSquareText className="h-4 w-4" />
                <span>Cola do Apresentador (o que falar)</span>
              </span>
              {showNotes ? (
                <ChevronUp className="h-4 w-4" />
              ) : (
                <ChevronDown className="h-4 w-4" />
              )}
            </button>
            {showNotes && (
              <p className="mt-2 max-h-36 overflow-y-auto whitespace-pre-line text-xs leading-relaxed text-white/90 sm:text-sm">
                {currentSlide.notes}
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Navegação inferior dos slides */}
      <div className="border-t border-white/10 bg-[#111827] px-4 py-3 safe-bottom">
        <div className="mx-auto flex max-w-2xl items-center justify-between gap-3">
          <button
            type="button"
            id="btn-rehearsal-prev"
            disabled={slideIdx === 0}
            onClick={() => setSlideIdx((i) => Math.max(0, i - 1))}
            className="flex min-h-[46px] items-center gap-1.5 rounded-2xl bg-white/10 px-4 text-sm font-bold text-white transition hover:bg-white/20 disabled:opacity-35"
          >
            <ChevronLeft className="h-4 w-4" />
            <span>Anterior</span>
          </button>

          <span className="text-xs font-bold text-white/80">
            Slide {slideIdx + 1} de {slides.length}
          </span>

          <button
            type="button"
            id="btn-rehearsal-next"
            disabled={slideIdx >= slides.length - 1}
            onClick={() =>
              setSlideIdx((i) => Math.min(slides.length - 1, i + 1))
            }
            className="flex min-h-[46px] items-center gap-1.5 rounded-2xl bg-[#EC4899] px-4 text-sm font-bold text-white transition hover:bg-[#DB2777] disabled:opacity-35"
          >
            <span>Próximo</span>
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
