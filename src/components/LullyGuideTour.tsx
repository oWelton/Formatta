import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  FileCheck2,
  PenLine,
  Sparkles,
  X,
} from 'lucide-react';
import { useState } from 'react';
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
  tabLabel?: string;
  icon: typeof Sparkles;
  speech: string;
}

const GUIDE_STEPS: GuideStep[] = [
  {
    id: 'welcome',
    badge: '1 de 4',
    title: 'Oi! Eu sou a Lully 💖',
    icon: Sparkles,
    speech:
      'Fui criada pelo Welton pra ser sua guia aqui no Formatta! Em 4 passinhos eu te mostro como fazer seu trabalho na ABNT sem estresse — tudo pelo celular.',
  },
  {
    id: 'capa',
    badge: '2 de 4 • Capa',
    title: '1. Preencha a Capa ✨',
    tab: 'capa',
    tabLabel: 'Capa',
    icon: BookOpen,
    speech:
      'Escolha o tipo de trabalho lá em cima e preencha seus dados. Instituição, Curso, Autora e Cidade ficam salvos pros próximos trabalhos!',
  },
  {
    id: 'escrever',
    badge: '3 de 4 • Escrever',
    title: '2. Escreva ou cole tudo 💕',
    tab: 'escrever',
    tabLabel: 'Escrever',
    icon: PenLine,
    speech:
      'Toque numa seção pra escrever. Pode usar + Foto, + Tabela (cole direto do Excel!) e eu ajusto vírgulas, espaços e medidas (10 mL, 25 °C) sozinha!',
  },
  {
    id: 'pdf',
    badge: '4 de 4 • Exportar',
    title: '3. Confira, baixe ou apresente 🎀',
    tab: 'pdf',
    tabLabel: 'Exportar',
    icon: FileCheck2,
    speech:
      'Veja a prévia real do PDF com Capa, Sumário e numeração ABNT, envie pro WhatsApp ou gere Slides (.pptx) com modo Ensaiar Apresentação!',
  },
];

export function LullyGuideTour({
  onNavigateTab,
  onClose,
}: LullyGuideTourProps) {
  const [stepIndex, setStepIndex] = useState(0);
  const current = GUIDE_STEPS[stepIndex];
  const Icon = current.icon;
  const isFirst = stepIndex === 0;
  const isLast = stepIndex === GUIDE_STEPS.length - 1;

  function goToStep(nextIndex: number) {
    const clamped = Math.max(0, Math.min(GUIDE_STEPS.length - 1, nextIndex));
    setStepIndex(clamped);
    const targetTab = GUIDE_STEPS[clamped].tab;
    if (targetTab) {
      onNavigateTab(targetTab);
    }
  }

  return (
    <div
      className="pointer-events-none fixed inset-x-0 bottom-[162px] z-30 mx-auto flex max-w-2xl justify-end px-3"
      role="region"
      aria-label="Guia passo a passo da Lully"
    >
      <div
        key={current.id}
        className="pointer-events-auto animate-guide-pop relative w-full max-w-[330px] rounded-3xl border-2 border-[var(--accent-border-strong)] bg-white/95 p-4 shadow-[0_16px_40px_-8px_rgba(236,72,153,0.34)] backdrop-blur-md"
      >
        {/* Rabicho apontando para a Lully no cantinho direito */}
        <span
          aria-hidden="true"
          className="absolute -bottom-2 right-7 h-3.5 w-3.5 rotate-45 border-b-2 border-r-2 border-[var(--accent-border-strong)] bg-white"
        />

        {/* Topo do balãozinho */}
        <div className="mb-2 flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1 rounded-full bg-[var(--accent-soft)] px-2.5 py-0.5 text-[11px] font-extrabold text-[var(--accent-deep)]">
            <Icon className="h-3 w-3 text-[var(--accent)]" />
            {current.badge}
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

        {/* Pontinhos dos passos */}
        <div className="my-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            {GUIDE_STEPS.map((s, idx) => (
              <button
                key={s.id}
                type="button"
                onClick={() => goToStep(idx)}
                aria-label={`Ir para passo ${idx + 1}`}
                className={`h-2 rounded-full transition-all duration-300 ${
                  idx === stepIndex
                    ? 'w-6 bg-[var(--accent)]'
                    : 'w-2 bg-[var(--accent-border-strong)] hover:bg-[var(--accent)]/50'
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

        {/* Botões compactos */}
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
              <span>
                {GUIDE_STEPS[stepIndex + 1]?.tabLabel
                  ? `Ver ${GUIDE_STEPS[stepIndex + 1].tabLabel}`
                  : 'Próximo'}
              </span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
