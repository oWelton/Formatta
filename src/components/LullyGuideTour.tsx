import {
  ArrowLeft,
  ArrowRight,
  Check,
  Flashlight,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import type { TabId } from '../types/document';

interface LullyGuideTourProps {
  onNavigateTab: (tab: TabId) => void;
  onClose: () => void;
}

interface GuideStep {
  id: string;
  badge: string;
  title: string;
  tab?: TabId;
  selector?: string;
  speech: string;
}

const GUIDE_STEPS: GuideStep[] = [
  {
    id: 'welcome',
    badge: '1 de 7',
    title: 'Oi! Eu sou a Lully 💖',
    speech:
      'Fui criada pelo Welton pra facilitar sua vida acadêmica! Vou acender minha lanterna e te mostrar onde fica cada coisa aqui no Formatta.',
  },
  {
    id: 'documents',
    badge: '2 de 7 • Cabeçalho',
    title: 'Seus Trabalhos Salvos 📂',
    tab: 'capa',
    selector: '#btn-open-documents',
    speech:
      'Aqui em "Trabalhos" você cria novos relatórios, alterna entre matérias, duplica um trabalho antigo ou salva um backup!',
  },
  {
    id: 'template',
    badge: '3 de 7 • Capa',
    title: 'Tipo de Trabalho ✨',
    tab: 'capa',
    selector: '#template-relatorio',
    speech:
      'Escolha aqui se é Relatório, Trabalho Acadêmico ou Resenha. O texto da Folha de Rosto se adapta sozinho!',
  },
  {
    id: 'cover-fields',
    badge: '4 de 7 • Capa',
    title: 'Seus Dados Salvos 📝',
    tab: 'capa',
    selector: '#input-institution',
    speech:
      'Preencha Instituição, Curso, Autora e Cidade uma vez só — eu salvo tudo automaticamente pros seus próximos trabalhos!',
  },
  {
    id: 'write-section',
    badge: '5 de 7 • Escrever',
    title: 'Seções, Fotos e Tabelas 💕',
    tab: 'escrever',
    selector: '#accordion-sec_intro',
    speech:
      'Toque numa seção pra escrever. Lá dentro tem + Foto, + Tabela (cole do Excel!) e eu corrijo espaços e medidas (10 mL, 25 °C) sozinha!',
  },
  {
    id: 'export-pdf',
    badge: '6 de 7 • Exportar',
    title: 'Baixar PDF na ABNT 📄',
    tab: 'pdf',
    selector: '#btn-download-pdf',
    speech:
      'Aqui você confere a prévia real com Capa, Sumário e numeração automática, baixa o PDF ABNT ou envia direto pro WhatsApp!',
  },
  {
    id: 'export-slides',
    badge: '7 de 7 • Slides',
    title: 'Slides + Ensaio com Cronômetro 🎀',
    tab: 'pdf',
    selector: '#btn-download-pptx',
    speech:
      'E aqui você transforma seu trabalho em Slides (.pptx) com suas falas nas anotações e ainda pode treinar no modo Ensaiar Apresentação!',
  },
];

interface SpotlightRect {
  top: number;
  left: number;
  width: number;
  height: number;
}

export function LullyGuideTour({
  onNavigateTab,
  onClose,
}: LullyGuideTourProps) {
  const [stepIndex, setStepIndex] = useState(0);
  const [rect, setRect] = useState<SpotlightRect | null>(null);
  const [viewport, setViewport] = useState(() => ({
    w: typeof window !== 'undefined' ? window.innerWidth : 390,
    h: typeof window !== 'undefined' ? window.innerHeight : 844,
  }));

  const current = GUIDE_STEPS[stepIndex];
  const isFirst = stepIndex === 0;
  const isLast = stepIndex === GUIDE_STEPS.length - 1;

  const measureTarget = useCallback(() => {
    setViewport({ w: window.innerWidth, h: window.innerHeight });
    if (!current.selector) {
      setRect(null);
      return;
    }
    const el = document.querySelector(current.selector);
    if (!el) {
      setRect(null);
      return;
    }
    const r = el.getBoundingClientRect();
    if (
      (r.width === 0 && r.height === 0) ||
      r.bottom < 0 ||
      r.top > window.innerHeight
    ) {
      setRect(null);
      return;
    }
    const pad = 6;
    const clampedTop = Math.max(6, r.top - pad);
    const clampedLeft = Math.max(6, r.left - pad);
    const maxW = Math.max(40, window.innerWidth - clampedLeft - 6);
    setRect({
      top: clampedTop,
      left: clampedLeft,
      width: Math.min(r.width + pad * 2, maxW),
      height: r.height + pad * 2,
    });
  }, [current.selector]);

  // Trava o scroll manual do fundo no celular enquanto o tour com lanterna está aberto
  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, []);

  useEffect(() => {
    if (current.tab) {
      onNavigateTab(current.tab);
    }

    const scrollAndMeasure = () => {
      if (current.selector) {
        const el = document.querySelector(current.selector);
        if (el) {
          const prevOverflow = document.body.style.overflow;
          document.body.style.overflow = '';
          el.scrollIntoView({ behavior: 'auto', block: 'center' });
          document.body.style.overflow = prevOverflow;
        }
      }
      window.requestAnimationFrame(measureTarget);
    };

    const t1 = window.setTimeout(scrollAndMeasure, 120);
    const t2 = window.setTimeout(scrollAndMeasure, 380);

    window.addEventListener('resize', measureTarget);

    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.removeEventListener('resize', measureTarget);
    };
  }, [current.tab, current.selector, onNavigateTab, measureTarget]);

  function goToStep(nextIndex: number) {
    const clamped = Math.max(0, Math.min(GUIDE_STEPS.length - 1, nextIndex));
    setStepIndex(clamped);
  }

  // Decide se a Lully + balão ficam acima ou abaixo do holofote da lanterna
  const isTargetInTopHalf = rect
    ? rect.top + rect.height / 2 < viewport.h * 0.5
    : false;

  const cardStyle: React.CSSProperties = rect
    ? isTargetInTopHalf
      ? {
          top: `${Math.min(
            Math.max(82, rect.top + rect.height + 14),
            Math.max(82, viewport.h - 255),
          )}px`,
        }
      : {
          bottom: `${Math.min(
            Math.max(88, viewport.h - rect.top + 14),
            Math.max(88, viewport.h - 255),
          )}px`,
        }
    : {
        top: '50%',
        transform: 'translateY(-50%)',
      };

  return createPortal(
    <div
      className="fixed inset-0 z-50 touch-none overflow-hidden"
      role="dialog"
      aria-modal="true"
      aria-label="Tour guiado com lanterna da Lully"
    >
      {/* Fundo escuro + foco da lanterna ao redor do elemento iluminado */}
      {rect ? (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed rounded-2xl border-2 border-pink-300 transition-all duration-300 ease-out"
          style={{
            top: `${rect.top}px`,
            left: `${rect.left}px`,
            width: `${rect.width}px`,
            height: `${rect.height}px`,
            boxShadow:
              '0 0 0 9999px rgba(17, 24, 39, 0.76), 0 0 34px 8px rgba(244, 114, 182, 0.55)',
          }}
        />
      ) : (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 bg-[#111827]/76 transition-opacity duration-300"
        />
      )}

      {/* Clique fora fecha? Mantemos clique no X ou Pular para evitar fechar sem querer */}
      <div
        className="pointer-events-none fixed inset-x-0 z-10 mx-auto flex max-w-lg justify-center px-3 transition-all duration-300"
        style={cardStyle}
      >
        <div
          key={current.id}
          className="pointer-events-auto animate-guide-pop flex w-full items-end gap-2.5"
        >
          {/* Lully com lanterninha ao lado da explicação */}
          <div className="relative shrink-0 pb-1">
            <div
              aria-hidden="true"
              className="animate-aura-pulse absolute inset-0 rounded-full bg-pink-300/60 blur-md"
            />
            <img
              src="/mascot.png"
              alt="Lully"
              className="relative h-16 w-16 animate-bunny-call rounded-full border-2 border-pink-200 bg-white/95 p-1 object-contain shadow-lg"
            />
            <span
              aria-hidden="true"
              className="absolute -right-1 -top-1 flex h-7 w-7 items-center justify-center rounded-full border border-pink-200 bg-amber-100 text-amber-600 shadow-sm"
            >
              <Flashlight className="h-3.5 w-3.5" />
            </span>
          </div>

          {/* Balão de fala explicando a função iluminada */}
          <div className="relative min-w-0 flex-1 rounded-3xl rounded-bl-md border-2 border-[var(--accent-border-strong)] bg-white p-4 shadow-[0_18px_45px_-8px_rgba(236,72,153,0.45)]">
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1 rounded-full bg-[var(--accent-soft)] px-2.5 py-0.5 text-[11px] font-extrabold text-[var(--accent-deep)]">
                🔦 {current.badge}
              </span>
              <button
                type="button"
                onClick={onClose}
                aria-label="Fechar guia da Lully"
                className="flex h-7 w-7 items-center justify-center rounded-xl text-[#6B7280] transition hover:bg-[var(--accent-soft)] hover:text-[var(--accent-deep)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <h2 className="text-sm font-extrabold text-[#1F2937]">
              {current.title}
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-[#4B5563]">
              {current.speech}
            </p>

            {/* Pontinhos dos passos + Pular */}
            <div className="my-2.5 flex items-center justify-between gap-2">
              <div className="flex items-center gap-1">
                {GUIDE_STEPS.map((s, idx) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => goToStep(idx)}
                    aria-label={`Ir para passo ${idx + 1}`}
                    className={`h-2 rounded-full transition-all duration-300 ${
                      idx === stepIndex
                        ? 'w-5 bg-[var(--accent)]'
                        : 'w-2 bg-[var(--accent-border-strong)] hover:bg-[var(--accent)]/60'
                    }`}
                  />
                ))}
              </div>

              <button
                type="button"
                onClick={onClose}
                className="text-[11px] font-bold text-[#6B7280] hover:text-[var(--accent-mid)]"
              >
                Pular
              </button>
            </div>

            {/* Navegação */}
            <div className="flex items-center gap-2">
              {!isFirst && (
                <button
                  type="button"
                  onClick={() => goToStep(stepIndex - 1)}
                  className="btn-soft inline-flex min-h-[38px] items-center justify-center gap-1 rounded-2xl px-3 py-1.5 text-xs font-bold"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  <span>Voltar</span>
                </button>
              )}

              {isLast ? (
                <button
                  type="button"
                  id="btn-finish-lully-guide"
                  onClick={() => {
                    onNavigateTab('capa');
                    onClose();
                  }}
                  className="btn-primary inline-flex min-h-[38px] flex-1 items-center justify-center gap-1.5 rounded-2xl px-3 py-1.5 text-xs font-bold"
                >
                  <Check className="h-3.5 w-3.5" />
                  <span>Entendi, começar!</span>
                </button>
              ) : (
                <button
                  type="button"
                  id="btn-next-lully-guide"
                  onClick={() => goToStep(stepIndex + 1)}
                  className="btn-primary inline-flex min-h-[38px] flex-1 items-center justify-center gap-1.5 rounded-2xl px-3 py-1.5 text-xs font-bold"
                >
                  <span>{isFirst ? 'Acender lanterna' : 'Próximo'}</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
