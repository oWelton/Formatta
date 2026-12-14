import {
  ArrowRight,
  BookmarkCheck,
  ChevronDown,
  ChevronUp,
  RotateCcw,
  Trash2,
  UserPlus,
} from 'lucide-react';
import { useState } from 'react';
import type { CoverData, FontChoice, WorkTemplate } from '../types/document';
import type { ThemeChoice } from '../utils/storage';
import { getDefaultWorkNature } from '../utils/storage';

interface CoverTabProps {
  cover: CoverData;
  font: FontChoice;
  theme: ThemeChoice;
  progressPercent: number;
  onChange: (patch: Partial<CoverData>) => void;
  onSelectTemplate: (template: WorkTemplate) => void;
  onChangeFont: (font: FontChoice) => void;
  onChangeTheme: (theme: ThemeChoice) => void;
  onNextTab: () => void;
}

const THEME_DOTS: Array<{ id: ThemeChoice; label: string; color: string }> = [
  { id: 'cotton', label: 'Rosa Algodão-Doce', color: '#EC4899' },
  { id: 'pastel', label: 'Rosa Pastel', color: '#F472B6' },
  { id: 'lilac', label: 'Lilás Rosado', color: '#C084FC' },
];

const TEMPLATE_OPTIONS: Array<{
  id: WorkTemplate;
  label: string;
  hint: string;
}> = [
  {
    id: 'relatorio',
    label: 'Relatório de Aula Prática',
    hint: 'Estrutura para experimentos, laboratório e observações.',
  },
  {
    id: 'trabalho',
    label: 'Trabalho Acadêmico',
    hint: 'Modelo padrão com Introdução, Metodologia, Resultados e Conclusão.',
  },
  {
    id: 'resenha',
    label: 'Resenha / Fichamento',
    hint: 'Seções focadas em síntese da obra e análise crítica.',
  },
];

export function CoverTab({
  cover,
  font,
  theme,
  progressPercent,
  onChange,
  onSelectTemplate,
  onChangeFont,
  onChangeTheme,
  onNextTab,
}: CoverTabProps) {
  const [showNatureField, setShowNatureField] = useState(true);
  const currentTemplate = cover.template ?? 'relatorio';
  const generatedDefaultNature = getDefaultWorkNature(
    currentTemplate,
    cover.course,
    cover.institution,
  );
  const isCustomNature =
    cover.workNature.trim() !== '' &&
    cover.workNature.trim() !== generatedDefaultNature.trim();

  const progressLabel =
    progressPercent >= 85
      ? 'Prontinho pra entregar 💖'
      : progressPercent >= 45
        ? 'Quase lá 🌸'
        : 'Bom começo ✨';

  return (
    <section className="space-y-4" aria-label="Dados da Capa">
      {/* Cartão acolhedor + Tema + Progresso */}
      <div className="card-surface rounded-3xl p-4">
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs font-bold text-[var(--accent-deep)]">
            ABNT sem estresse{' '}
            <span className="inline-block animate-heartbeat" aria-hidden="true">
              💖
            </span>
          </p>
          <div
            className="flex items-center gap-1.5"
            role="group"
            aria-label="Cor do aplicativo"
          >
            {THEME_DOTS.map((dot) => {
              const active = theme === dot.id;
              return (
                <button
                  key={dot.id}
                  type="button"
                  title={dot.label}
                  aria-label={`Tema ${dot.label}`}
                  onClick={() => onChangeTheme(dot.id)}
                  style={{ backgroundColor: dot.color }}
                  className={`h-6 w-6 rounded-full transition ${
                    active
                      ? 'scale-110 ring-2 ring-[#1F2937]/25 ring-offset-2'
                      : 'opacity-70 hover:opacity-100'
                  }`}
                />
              );
            })}
          </div>
        </div>

        <div className="mt-3">
          <div className="mb-1 flex items-center justify-between text-[11px] font-semibold text-[#6B7280]">
            <span>{progressLabel}</span>
            <span className="text-[var(--accent-mid)]">{progressPercent}%</span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--accent-soft)]">
            <div
              className="h-full rounded-full bg-[var(--accent)] transition-all duration-500"
              style={{ width: `${Math.max(8, progressPercent)}%` }}
            />
          </div>
        </div>
      </div>

      {/* Seletor de Modelo */}
      <div className="card-surface rounded-3xl p-4 sm:p-5">
        <div className="mb-3">
          <h2 className="text-base font-bold text-[#1F2937]">
            Tipo de Trabalho
          </h2>
          <p className="mt-0.5 text-xs text-[#6B7280]">
            Preenche automaticamente a nota da Folha de Rosto.
          </p>
        </div>

        <div
          role="radiogroup"
          aria-label="Modelo de trabalho acadêmico"
          className="grid grid-cols-3 gap-1.5 rounded-2xl bg-[var(--accent-soft)] p-1.5"
        >
          {TEMPLATE_OPTIONS.map((opt) => {
            const active = currentTemplate === opt.id;
            return (
              <button
                key={opt.id}
                id={`template-${opt.id}`}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => onSelectTemplate(opt.id)}
                className={`min-h-[46px] rounded-xl px-2 py-2 text-center text-xs font-bold leading-tight transition active:scale-95 ${
                  active
                    ? 'animate-pill-pop bg-[var(--accent)] text-white shadow-sm'
                    : 'text-[var(--accent-deep)] hover:bg-white/70'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>

        <p className="mt-2.5 text-xs text-[#6B7280]">
          {TEMPLATE_OPTIONS.find((t) => t.id === currentTemplate)?.hint}
        </p>

        {/* Seletor discreto de fonte oficial ABNT */}
        <div className="mt-3.5 flex items-center justify-between gap-3 border-t border-[var(--accent-border)] pt-3">
          <span className="text-xs font-semibold text-[#6B7280]">
            Fonte do PDF (ABNT)
          </span>
          <div className="inline-flex rounded-xl bg-[var(--accent-soft)] p-1">
            <button
              type="button"
              id="cover-font-sans"
              onClick={() => onChangeFont('sans')}
              className={`min-h-[36px] rounded-lg px-3 text-xs font-bold transition active:scale-95 ${
                font === 'sans'
                  ? 'animate-pill-pop bg-white text-[var(--accent-mid)] shadow-sm'
                  : 'text-[#6B7280] hover:text-[#1F2937]'
              }`}
            >
              Arial
            </button>
            <button
              type="button"
              id="cover-font-serif"
              onClick={() => onChangeFont('serif')}
              className={`min-h-[36px] rounded-lg px-3 font-serif text-xs font-bold transition active:scale-95 ${
                font === 'serif'
                  ? 'animate-pill-pop bg-white text-[var(--accent-mid)] shadow-sm'
                  : 'text-[#6B7280] hover:text-[#1F2937]'
              }`}
            >
              Times New Roman
            </button>
          </div>
        </div>
      </div>

      {/* Formulário da Capa */}
      <div className="card-surface rounded-3xl p-5">
        <div className="mb-4">
          <h2 className="text-lg font-bold text-[#1F2937]">
            Capa e Folha de Rosto
          </h2>
          <p className="mt-1 text-sm text-[#6B7280]">
            Instituição, curso, autora e cidade ficam salvos automaticamente
            para seus próximos trabalhos.
          </p>
        </div>

        <div className="space-y-4">
          <div>
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <label
                htmlFor="input-institution"
                className="text-sm font-semibold text-[#1F2937]"
              >
                Instituição
              </label>
              <span className="inline-flex items-center gap-1 rounded-full bg-[var(--accent-soft)] px-2 py-0.5 text-[11px] font-medium text-[var(--accent-mid)]">
                <BookmarkCheck className="h-3 w-3" />
                Reutilizável
              </span>
            </div>
            <input
              id="input-institution"
              type="text"
              className="input-abnt"
              placeholder="Ex: Universidade Federal de São Paulo"
              value={cover.institution}
              onChange={(e) => onChange({ institution: e.target.value })}
            />
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <label
                htmlFor="input-course"
                className="text-sm font-semibold text-[#1F2937]"
              >
                Curso / Disciplina
              </label>
              <span className="inline-flex items-center gap-1 rounded-full bg-[var(--accent-soft)] px-2 py-0.5 text-[11px] font-medium text-[var(--accent-mid)]">
                <BookmarkCheck className="h-3 w-3" />
                Reutilizável
              </span>
            </div>
            <input
              id="input-course"
              type="text"
              className="input-abnt"
              placeholder="Ex: Enfermagem — Anatomia Humana"
              value={cover.course}
              onChange={(e) => onChange({ course: e.target.value })}
            />
          </div>

          <div>
            <label
              htmlFor="input-title"
              className="mb-1.5 block text-sm font-semibold text-[#1F2937]"
            >
              Título do Trabalho
            </label>
            <input
              id="input-title"
              type="text"
              className="input-abnt"
              placeholder="Ex: Relatório de Aula Prática em Laboratório"
              value={cover.title}
              onChange={(e) => onChange({ title: e.target.value })}
            />
            {cover.title.trim().length > 0 && (
              <p className="mt-1 text-[11px] text-[#6B7280]">
                Não se preocupe: no PDF o título fica em maiúsculas e
                centralizado automaticamente.
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="input-subtitle"
              className="mb-1.5 block text-sm font-semibold text-[#1F2937]"
            >
              Subtítulo{' '}
              <span className="font-normal text-[#6B7280]">(opcional)</span>
            </label>
            <input
              id="input-subtitle"
              type="text"
              className="input-abnt"
              placeholder="Ex: Análise das amostras coletadas no semestre"
              value={cover.subtitle}
              onChange={(e) => onChange({ subtitle: e.target.value })}
            />
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <label
                htmlFor="input-author"
                className="text-sm font-semibold text-[#1F2937]"
              >
                {(cover.authors?.length ?? 1) > 1
                  ? 'Nomes das Autoras (Grupo)'
                  : 'Nome da Autora'}
              </label>
              <span className="inline-flex items-center gap-1 rounded-full bg-[var(--accent-soft)] px-2 py-0.5 text-[11px] font-medium text-[var(--accent-mid)]">
                <BookmarkCheck className="h-3 w-3" />
                Reutilizável
              </span>
            </div>

            <div className="space-y-2">
              {(cover.authors && cover.authors.length > 0
                ? cover.authors
                : [cover.author]
              ).map((authorName, idx, arr) => (
                <div key={idx} className="flex items-center gap-2">
                  <input
                    id={idx === 0 ? 'input-author' : `input-author-${idx}`}
                    type="text"
                    className="input-abnt"
                    placeholder={
                      idx === 0
                        ? 'Ex: Mariana Oliveira Santos'
                        : `Nome do(a) colega ${idx + 1}`
                    }
                    value={authorName}
                    onChange={(e) => {
                      const next = [...arr];
                      next[idx] = e.target.value;
                      onChange({
                        authors: next,
                        author: next[0] ?? '',
                      });
                    }}
                  />
                  {arr.length > 1 && (
                    <button
                      type="button"
                      onClick={() => {
                        const next = arr.filter((_, i) => i !== idx);
                        onChange({
                          authors: next,
                          author: next[0] ?? '',
                        });
                      }}
                      aria-label={`Remover autora ${idx + 1}`}
                      className="flex h-[46px] w-[46px] shrink-0 items-center justify-center rounded-2xl border border-red-100 bg-red-50 text-red-500 transition hover:bg-red-100"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              ))}

              <button
                type="button"
                id="btn-add-coauthor"
                onClick={() => {
                  const base =
                    cover.authors && cover.authors.length > 0
                      ? cover.authors
                      : [cover.author];
                  onChange({ authors: [...base, ''] });
                }}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#FDF2F8] px-3 py-1.5 text-xs font-bold text-[#BE185D] transition hover:bg-[#FCE7F3]"
              >
                <UserPlus className="h-3.5 w-3.5" />
                <span>+ Adicionar colega (trabalho em grupo)</span>
              </button>

              {(cover.authors?.filter((a) => a.trim()).length ?? 0) > 1 && (
                <p className="text-[11px] text-[#6B7280]">
                  Na Capa ABNT, os nomes são organizados em ordem alfabética
                  automaticamente.
                </p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div className="col-span-2">
              <label
                htmlFor="input-city"
                className="mb-1.5 block text-sm font-semibold text-[#1F2937]"
              >
                Cidade
              </label>
              <input
                id="input-city"
                type="text"
                className="input-abnt"
                placeholder="Ex: São Paulo"
                value={cover.city}
                onChange={(e) => onChange({ city: e.target.value })}
              />
            </div>

            <div>
              <label
                htmlFor="input-year"
                className="mb-1.5 block text-sm font-semibold text-[#1F2937]"
              >
                Ano
              </label>
              <input
                id="input-year"
                type="text"
                inputMode="numeric"
                maxLength={4}
                className="input-abnt text-center"
                placeholder="2026"
                value={cover.year}
                onChange={(e) => onChange({ year: e.target.value })}
              />
            </div>
          </div>

          <div className="pt-1">
            <button
              type="button"
              onClick={() => setShowNatureField((v) => !v)}
              className="flex min-h-[44px] w-full items-center justify-between rounded-2xl bg-[#FFF9FB] px-3.5 py-2 text-left text-sm font-medium text-[#BE185D] transition hover:bg-[#FDF2F8]"
            >
              <span>Nota da Folha de Rosto (editável)</span>
              {showNatureField ? (
                <ChevronUp className="h-4 w-4 shrink-0" />
              ) : (
                <ChevronDown className="h-4 w-4 shrink-0" />
              )}
            </button>

            {showNatureField && (
              <div className="mt-2.5 space-y-2">
                <textarea
                  id="input-work-nature"
                  rows={3}
                  className="input-abnt resize-y text-sm"
                  placeholder={generatedDefaultNature}
                  value={cover.workNature}
                  onChange={(e) => onChange({ workNature: e.target.value })}
                />
                {isCustomNature && (
                  <button
                    type="button"
                    onClick={() =>
                      onChange({ workNature: generatedDefaultNature })
                    }
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#BE185D] hover:underline"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>Restaurar texto padrão do modelo</span>
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      <button
        type="button"
        id="btn-go-to-write"
        onClick={onNextTab}
        className="btn-primary flex w-full items-center justify-center gap-2 rounded-2xl px-5 py-3.5 text-base font-bold"
      >
        <span>Continuar para Escrever</span>
        <ArrowRight className="h-5 w-5" />
      </button>
    </section>
  );
}
