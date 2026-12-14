import {
  ArrowRight,
  BookOpen,
  FileCheck2,
  PenLine,
  X,
} from 'lucide-react';
import { useRef, useState } from 'react';

interface OnboardingModalProps {
  onClose: () => void;
}

const SLIDES = [
  {
    step: '1 de 3',
    title: 'Preencha a Capa',
    description:
      'Escolha o tipo de trabalho, preencha seus dados e adicione colegas se for em grupo. Instituição, curso e nomes ficam salvos para os próximos trabalhos.',
    icon: BookOpen,
  },
  {
    step: '2 de 3',
    title: 'Escreva ou cole fotos e tabelas',
    description:
      'Use frases prontas para começar sem travar, cole prints direto no texto ou cole tabelas do Excel. O Formatta ajusta espaços, vírgulas e medidas (mL, °C) sozinho.',
    icon: PenLine,
  },
  {
    step: '3 de 3',
    title: 'Confira e baixe o PDF na ABNT',
    description:
      'Veja a prévia real de cada página com Capa, Folha de Rosto, Sumário e numeração automática, depois baixe ou envie direto para o WhatsApp.',
    icon: FileCheck2,
  },
];

export function OnboardingModal({ onClose }: OnboardingModalProps) {
  const [index, setIndex] = useState(0);
  const touchStartX = useRef<number | null>(null);

  const current = SLIDES[index];
  const Icon = current.icon;
  const isLast = index === SLIDES.length - 1;

  function handleTouchStart(e: React.TouchEvent<HTMLDivElement>) {
    touchStartX.current = e.touches[0]?.clientX ?? null;
  }

  function handleTouchEnd(e: React.TouchEvent<HTMLDivElement>) {
    if (touchStartX.current === null) return;
    const endX = e.changedTouches[0]?.clientX ?? touchStartX.current;
    const diff = touchStartX.current - endX;
    if (diff > 45 && index < SLIDES.length - 1) {
      setIndex((i) => i + 1);
    } else if (diff < -45 && index > 0) {
      setIndex((i) => i - 1);
    }
    touchStartX.current = null;
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1F2937]/50 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="Como usar o Formatta"
    >
      <div
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        className="w-full max-w-sm rounded-3xl border border-[#FCE7F3] bg-white p-6 shadow-2xl"
      >
        <div className="mb-4 flex items-center justify-between">
          <span className="rounded-full bg-[#FDF2F8] px-3 py-1 text-xs font-bold text-[#BE185D]">
            Passo {current.step}
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Pular introdução"
            className="flex h-10 w-10 items-center justify-center rounded-xl text-[#6B7280] hover:bg-[#FFF9FB]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="my-4 flex flex-col items-center text-center">
          <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-3xl bg-[#FDF2F8] text-[#EC4899]">
            <Icon className="h-8 w-8" />
          </div>
          <h2 className="text-xl font-bold text-[#1F2937]">{current.title}</h2>
          <p className="mt-2 text-sm leading-relaxed text-[#6B7280]">
            {current.description}
          </p>
        </div>

        {/* Indicadores */}
        <div className="my-5 flex items-center justify-center gap-2">
          {SLIDES.map((s, idx) => (
            <button
              key={s.step}
              type="button"
              onClick={() => setIndex(idx)}
              aria-label={`Ir para passo ${idx + 1}`}
              className={`h-2.5 rounded-full transition-all ${
                idx === index ? 'w-7 bg-[#EC4899]' : 'w-2.5 bg-[#FCE7F3]'
              }`}
            />
          ))}
        </div>

        <div className="flex items-center gap-2">
          {index > 0 ? (
            <button
              type="button"
              onClick={() => setIndex((i) => i - 1)}
              className="btn-soft flex-1 rounded-2xl px-4 py-3 text-sm font-bold"
            >
              Voltar
            </button>
          ) : (
            <button
              type="button"
              onClick={onClose}
              className="btn-soft flex-1 rounded-2xl px-4 py-3 text-sm font-bold"
            >
              Pular
            </button>
          )}

          <button
            type="button"
            id="btn-onboarding-next"
            onClick={() => {
              if (isLast) onClose();
              else setIndex((i) => i + 1);
            }}
            className="btn-primary flex flex-[1.5] items-center justify-center gap-1.5 rounded-2xl px-4 py-3 text-sm font-bold"
          >
            <span>{isLast ? 'Começar agora' : 'Próximo'}</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
