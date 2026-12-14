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
  tips: string[];
}

const GUIDE_STEPS: GuideStep[] = [
  {
    id: 'welcome',
    badge: 'Passo 1 de 4',
    title: 'Oi! Eu sou a Lully 💖',
    icon: Sparkles,
    speech:
      'Fui criada com muito carinho pelo Welton para ser a sua guia e ajudante aqui no Formatta! Meu intuito é tirar todo o peso das normas ABNT das suas costas.',
    tips: [
      'O Welton me criou para transformar relatórios, trabalhos e slides em algo rápido, fofo e sem estresse — direto pelo celular.',
      'Eu cuido da formatação ABNT (margens, capa, sumário, referências e medidas) para você focar só no conteúdo.',
      'Sempre que quiser aprender uma tela ou pedir ajuda no texto, é só tocar em mim aqui no cantinho direito!',
    ],
  },
  {
    id: 'capa',
    badge: 'Passo 2 de 4 • Aba Capa',
    title: '1. Monte a Capa e Folha de Rosto',
    tab: 'capa',
    tabLabel: 'Capa',
    icon: BookOpen,
    speech:
      'Aqui na aba Capa você escolhe o tipo de trabalho e preenche seus dados uma única vez ✨',
    tips: [
      'Escolha lá em cima: Relatório de Aula Prática, Trabalho Acadêmico ou Resenha.',
      'Instituição, Curso, Autora e Cidade ficam salvos para os próximos trabalhos.',
      'Se for em grupo, adicione os nomes das colegas em ordem alfabética.',
    ],
  },
  {
    id: 'escrever',
    badge: 'Passo 3 de 4 • Aba Escrever',
    title: '2. Escreva ou cole fotos e tabelas',
    tab: 'escrever',
    tabLabel: 'Escrever',
    icon: PenLine,
    speech:
      'Toque em cada seção para abrir e escrever. Pode colar anotações normais que eu ajusto tudo! 💕',
    tips: [
      'Use + Foto (ou cole direto da área de transferência) para inserir figuras numeradas.',
      'Use + Tabela para colar dados direto do Excel/CSV no padrão ABNT/IBGE.',
      'Espaços duplos, vírgulas e medidas (como 10 mL e 25 °C) são corrigidos sozinhos!',
    ],
  },
  {
    id: 'pdf',
    badge: 'Passo 4 de 4 • Aba Exportar',
    title: '3. Confira, baixe ou apresente! 🎀',
    tab: 'pdf',
    tabLabel: 'Exportar',
    icon: FileCheck2,
    speech:
      'Hora de brilhar! Veja a prévia real das páginas antes de salvar ou gerar seus slides 🌸',
    tips: [
      'Confira Capa, Folha de Rosto, Sumário e numeração ABNT na prévia.',
      'Baixe o PDF ABNT ou envie direto pro WhatsApp com 1 toque.',
      'Gere Slides (.pptx) com suas falas nas anotações e treine no modo Ensaiar Apresentação!',
    ],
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
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#1F2937]/45 p-3 pb-5 backdrop-blur-[2px] sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Guia da Lully — Como usar o Formatta"
    >
      <div className="w-full max-w-md animate-msg-in rounded-3xl border-2 border-[var(--accent-border-strong)] bg-white p-5 shadow-[0_20px_50px_-10px_rgba(236,72,153,0.38)]">
        {/* Topo com badge e botão fechar */}
        <div className="mb-3 flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--accent-soft)] px-3 py-1 text-xs font-extrabold text-[var(--accent-deep)]">
            <Icon className="h-3.5 w-3.5 text-[var(--accent)]" />
            {current.badge}
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar guia da Lully"
            className="flex h-9 w-9 items-center justify-center rounded-xl text-[#6B7280] transition hover:bg-[var(--accent-soft)] hover:text-[var(--accent-deep)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Cabeçalho com Lully animada e balão */}
        <div className="flex items-start gap-3">
          <div className="relative shrink-0">
            <div
              aria-hidden="true"
              className="animate-aura-pulse absolute inset-0 rounded-full bg-pink-200/70 blur-md"
            />
            <img
              src="/mascot.png"
              alt="Lully"
              className="relative h-16 w-16 animate-bunny-alive rounded-2xl bg-[var(--accent-soft)] p-1 object-contain"
            />
          </div>

          <div className="min-w-0 flex-1">
            <h2 className="text-base font-extrabold leading-snug text-[#1F2937]">
              {current.title}
            </h2>
            <p className="mt-1 rounded-2xl rounded-tl-sm border border-[var(--accent-border)] bg-[var(--canvas-bg)] px-3 py-2 text-xs font-medium leading-relaxed text-[#4B5563]">
              {current.speech}
            </p>
          </div>
        </div>

        {/* Lista de dicas práticas do passo */}
        <ul className="mt-4 space-y-2">
          {current.tips.map((tip) => (
            <li
              key={tip}
              className="flex items-start gap-2 rounded-2xl border border-[var(--accent-border)] bg-white px-3 py-2 text-xs leading-relaxed text-[#374151]"
            >
              <span
                aria-hidden="true"
                className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[var(--accent-soft)] text-[10px] font-bold text-[var(--accent)]"
              >
                ✦
              </span>
              <span>{tip}</span>
            </li>
          ))}
        </ul>

        {/* Indicadores clicáveis dos passos */}
        <div className="my-4 flex items-center justify-center gap-2">
          {GUIDE_STEPS.map((s, idx) => (
            <button
              key={s.id}
              type="button"
              onClick={() => goToStep(idx)}
              aria-label={`Ir para ${s.badge}`}
              className={`h-2.5 rounded-full transition-all duration-300 ${
                idx === stepIndex
                  ? 'w-8 bg-[var(--accent)]'
                  : 'w-2.5 bg-[var(--accent-border-strong)] hover:bg-[var(--accent)]/50'
              }`}
            />
          ))}
        </div>

        {/* Navegação entre passos */}
        <div className="flex items-center gap-2">
          {isFirst ? (
            <button
              type="button"
              onClick={onClose}
              className="btn-soft min-h-[44px] flex-1 rounded-2xl px-4 py-2.5 text-sm font-bold"
            >
              Pular guia
            </button>
          ) : (
            <button
              type="button"
              onClick={() => goToStep(stepIndex - 1)}
              className="btn-soft inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-2xl px-4 py-2.5 text-sm font-bold"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Anterior</span>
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
              className="btn-primary inline-flex min-h-[44px] flex-[1.4] items-center justify-center gap-1.5 rounded-2xl px-4 py-2.5 text-sm font-bold"
            >
              <Check className="h-4 w-4" />
              <span>Entendi, começar!</span>
            </button>
          ) : (
            <button
              type="button"
              id="btn-next-lully-guide"
              onClick={() => goToStep(stepIndex + 1)}
              className="btn-primary inline-flex min-h-[44px] flex-[1.4] items-center justify-center gap-1.5 rounded-2xl px-4 py-2.5 text-sm font-bold"
            >
              <span>
                {GUIDE_STEPS[stepIndex + 1]?.tabLabel
                  ? `Ver aba ${GUIDE_STEPS[stepIndex + 1].tabLabel}`
                  : 'Próximo passo'}
              </span>
              <ArrowRight className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
