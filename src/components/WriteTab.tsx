import {
  ArrowDown,
  ArrowUp,
  AtSign,
  Award,
  BarChart3,
  BookMarked,
  Camera,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  FileText,
  FlaskConical,
  History,
  Lightbulb,
  Mic,
  Paperclip,
  PenTool,
  Plus,
  Quote,
  Search,
  Sparkles,
  Square,
  Star,
  Table2,
  Target,
  Trash2,
  Undo2,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import type {
  AbstractData,
  AnnexItem,
  DocVersionSnapshot,
  ReferenceItem,
  Section,
  SectionBlock,
  Subsection,
  WritingGoal,
} from '../types/document';
import {
  countWordsAndPages,
  formatAbntReference,
  sortReferencesAlphabetically,
} from '../utils/abntLinter';
import { compressImageFile } from '../utils/imageCompressor';
import {
  createId,
  loadFavoriteReferences,
  removeFavoriteReference,
  saveFavoriteReference,
} from '../utils/storage';
import {
  AnnexModal,
  ChartModal,
  CiteAuthorModal,
  FigureModal,
  FindReplaceModal,
  QuoteModal,
  ReferenceModal,
  TableModal,
} from './BlockModals';

interface WriteTabProps {
  abstract: AbstractData;
  sections: Section[];
  references: ReferenceItem[];
  annexes: AnnexItem[];
  goal: WritingGoal;
  expandedSectionId: string | null;
  onToggleSection: (id: string) => void;
  onChangeAbstract: (patch: Partial<AbstractData>) => void;
  onChangeSections: (sections: Section[]) => void;
  onAddReference: (ref: ReferenceItem) => void;
  onDeleteReference: (id: string) => void;
  onRestoreReferences: (refs: ReferenceItem[]) => void;
  onChangeAnnexes: (annexes: AnnexItem[]) => void;
  onChangeGoal: (goal: WritingGoal) => void;
  versionHistory?: DocVersionSnapshot[];
  onSaveSnapshot?: (label: string) => void;
  onRestoreSnapshot?: (snapshotId: string) => void;
}

type ModalTarget =
  | {
      kind: 'figure';
      sectionId: string;
      subsectionId?: string;
      initialDataUrl?: string;
      initialSizeKb?: number;
    }
  | { kind: 'table'; sectionId: string; subsectionId?: string }
  | { kind: 'chart'; sectionId: string; subsectionId?: string }
  | { kind: 'quote'; sectionId: string; subsectionId?: string }
  | { kind: 'cite'; sectionId: string; subsectionId?: string }
  | { kind: 'reference' }
  | { kind: 'findReplace' }
  | { kind: 'annex' }
  | null;

const SECTION_STARTERS: Record<string, string[]> = {
  sec_intro: [
    'O presente trabalho tem como objetivo analisar ',
    'Este relatório apresenta os resultados da aula prática sobre ',
    'A compreensão deste tema é fundamental para ',
  ],
  sec_metodologia: [
    'Para a realização desta atividade, foram utilizados ',
    'O procedimento experimental foi dividido em etapas: ',
    'Os dados foram coletados por meio de ',
  ],
  sec_resultados: [
    'Durante a observação, verificou-se que ',
    'Os resultados obtidos demonstram que ',
    'Conforme apresentado na Tabela 1, ',
  ],
  sec_conclusao: [
    'Com base nos resultados obtidos, conclui-se que ',
    'Os objetivos propostos foram alcançados ao demonstrar que ',
    'Em síntese, a prática permitiu compreender ',
  ],
};

const DEFAULT_STARTERS = [
  'Nesse contexto, observa-se que ',
  'De acordo com a análise realizada, ',
  'Portanto, destaca-se que ',
];

const SECTION_PLACEHOLDERS: Record<string, string> = {
  sec_intro:
    'Apresente o tema do trabalho, o contexto e o objetivo principal. Você também pode colar prints direto aqui...',
  sec_metodologia:
    'Explique como o estudo, experimento ou pesquisa foi realizado (materiais, etapas, medidas como 10 mL ou 25 °C)...',
  sec_resultados:
    'Descreva o que foi observado e analise os resultados. Cole prints direto no texto ou use os botões abaixo...',
  sec_conclusao:
    'Resuma as principais descobertas do trabalho e responda ao objetivo apresentado na Introdução...',
};

type UndoEntry =
  | { label: string; kind: 'sections'; snapshot: Section[] }
  | { label: string; kind: 'references'; snapshot: ReferenceItem[] };

export function WriteTab({
  abstract,
  sections,
  references,
  annexes,
  goal,
  expandedSectionId,
  onToggleSection,
  onChangeAbstract,
  onChangeSections,
  onAddReference,
  onDeleteReference,
  onRestoreReferences,
  onChangeAnnexes,
  onChangeGoal,
  versionHistory = [],
  onSaveSnapshot,
  onRestoreSnapshot,
}: WriteTabProps) {
  const [modalTarget, setModalTarget] = useState<ModalTarget>(null);
  const [showRefsCard, setShowRefsCard] = useState(false);
  const [showAnnexesCard, setShowAnnexesCard] = useState(annexes.length > 0);
  const [showGoalEditor, setShowGoalEditor] = useState(goal.type !== 'none');
  const [showHistoryPanel, setShowHistoryPanel] = useState(false);
  const [showAbstractCard, setShowAbstractCard] = useState(abstract.enabled);
  const [openStartersId, setOpenStartersId] = useState<string | null>(null);
  const [favoriteRefs, setFavoriteRefs] = useState<ReferenceItem[]>(() =>
    loadFavoriteReferences(),
  );
  const [undoEntry, setUndoEntry] = useState<UndoEntry | null>(null);
  const undoTimerRef = useRef<number | null>(null);
  const [listeningTarget, setListeningTarget] = useState<string | null>(null);
  const [voiceNotice, setVoiceNotice] = useState<string | null>(null);
  const recognitionRef = useRef<{ stop: () => void } | null>(null);

  const totalStats = useMemo(() => {
    const texts = [
      abstract.enabled ? abstract.text : '',
      ...sections.flatMap((s) => [
        s.content,
        ...s.subsections.map((sub) => sub.content),
      ]),
    ];
    return { ...countWordsAndPages(texts), texts };
  }, [abstract, sections]);

  function handleReplaceAll(findText: string, replaceText: string) {
    if (!findText) return;
    const escaped = findText.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(escaped, 'g');
    onSaveSnapshot?.(`Antes de trocar "${findText}" por "${replaceText}"`);
    pushUndo({
      label: `Substituição "${findText}" → "${replaceText}"`,
      kind: 'sections',
      snapshot: sections,
    });
    if (abstract.enabled && abstract.text) {
      onChangeAbstract({ text: abstract.text.replace(regex, replaceText) });
    }
    onChangeSections(
      sections.map((sec) => ({
        ...sec,
        content: sec.content.replace(regex, replaceText),
        subsections: sec.subsections.map((sub) => ({
          ...sub,
          content: sub.content.replace(regex, replaceText),
        })),
      })),
    );
    setModalTarget(null);
  }

  function stopVoiceDictation() {
    try {
      recognitionRef.current?.stop();
    } catch {
      // ignore
    }
    recognitionRef.current = null;
    setListeningTarget(null);
  }

  function toggleVoiceDictation(sectionId: string, subsectionId?: string) {
    const targetKey = subsectionId
      ? `${sectionId}:${subsectionId}`
      : sectionId;

    if (listeningTarget === targetKey) {
      stopVoiceDictation();
      return;
    }

    stopVoiceDictation();
    setVoiceNotice(null);

    const win = window as unknown as {
      SpeechRecognition?: new () => {
        lang: string;
        continuous: boolean;
        interimResults: boolean;
        onresult: ((e: {
          resultIndex: number;
          results: ArrayLike<{
            isFinal: boolean;
            0: { transcript: string };
          }>;
        }) => void) | null;
        onerror: ((e: { error: string }) => void) | null;
        onend: (() => void) | null;
        start: () => void;
        stop: () => void;
      };
      webkitSpeechRecognition?: new () => {
        lang: string;
        continuous: boolean;
        interimResults: boolean;
        onresult: ((e: {
          resultIndex: number;
          results: ArrayLike<{
            isFinal: boolean;
            0: { transcript: string };
          }>;
        }) => void) | null;
        onerror: ((e: { error: string }) => void) | null;
        onend: (() => void) | null;
        start: () => void;
        stop: () => void;
      };
    };

    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SpeechRec) {
      setVoiceNotice(
        'Ditado direto não suportado neste navegador — use o microfone do teclado do celular.',
      );
      return;
    }

    try {
      const rec = new SpeechRec();
      rec.lang = 'pt-BR';
      rec.continuous = true;
      rec.interimResults = false;

      rec.onresult = (event) => {
        let spoken = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const res = event.results[i];
          if (res.isFinal) {
            spoken += `${res[0].transcript} `;
          }
        }
        const trimmed = spoken.trim();
        if (trimmed) {
          handleInsertText(sectionId, trimmed, subsectionId);
        }
      };

      rec.onerror = (event) => {
        if (event.error === 'not-allowed') {
          setVoiceNotice(
            'Permita o acesso ao microfone no navegador para ditar por voz.',
          );
        } else if (event.error !== 'aborted') {
          setVoiceNotice('Não foi possível ouvir agora. Tente novamente.');
        }
        setListeningTarget(null);
      };

      rec.onend = () => {
        setListeningTarget((curr) => (curr === targetKey ? null : curr));
      };

      recognitionRef.current = rec;
      setListeningTarget(targetKey);
      rec.start();
    } catch {
      setVoiceNotice('Não foi possível iniciar o microfone neste aparelho.');
      setListeningTarget(null);
    }
  }

  useEffect(() => {
    return () => {
      if (undoTimerRef.current !== null) {
        window.clearTimeout(undoTimerRef.current);
      }
      try {
        recognitionRef.current?.stop();
      } catch {
        // ignore
      }
    };
  }, []);

  function pushUndo(entry: UndoEntry) {
    setUndoEntry(entry);
    if (undoTimerRef.current !== null) {
      window.clearTimeout(undoTimerRef.current);
    }
    undoTimerRef.current = window.setTimeout(() => {
      setUndoEntry(null);
    }, 6000);
  }

  function handleUndo() {
    if (!undoEntry) return;
    if (undoEntry.kind === 'sections') {
      onChangeSections(undoEntry.snapshot);
    } else {
      onRestoreReferences(undoEntry.snapshot);
    }
    setUndoEntry(null);
  }

  function handleInsertText(
    sectionId: string,
    snippet: string,
    subsectionId?: string,
  ) {
    updateSection(sectionId, (sec) => {
      const append = (current: string) => {
        if (!current.trim()) return snippet;
        const needsSpace = !/[\s\n]$/.test(current);
        return `${current}${needsSpace ? ' ' : ''}${snippet}`;
      };
      if (!subsectionId) {
        return { ...sec, content: append(sec.content) };
      }
      return {
        ...sec,
        subsections: sec.subsections.map((sub) =>
          sub.id === subsectionId
            ? { ...sub, content: append(sub.content) }
            : sub,
        ),
      };
    });
  }

  // Calcula a numeração global de Figuras e Tabelas na ordem do documento
  const blockNumbers = useMemo(() => {
    const map = new Map<string, number>();
    let figCount = 0;
    let tblCount = 0;

    for (const sec of sections) {
      for (const b of sec.blocks) {
        if (b.type === 'figure') {
          figCount += 1;
          map.set(b.id, figCount);
        } else if (b.type === 'table') {
          tblCount += 1;
          map.set(b.id, tblCount);
        }
      }
      for (const sub of sec.subsections) {
        for (const b of sub.blocks) {
          if (b.type === 'figure') {
            figCount += 1;
            map.set(b.id, figCount);
          } else if (b.type === 'table') {
            tblCount += 1;
            map.set(b.id, tblCount);
          }
        }
      }
    }

    return { map, nextFigure: figCount + 1, nextTable: tblCount + 1 };
  }, [sections]);

  const sortedReferences = useMemo(
    () => sortReferencesAlphabetically(references),
    [references],
  );

  function updateSection(sectionId: string, updater: (s: Section) => Section) {
    onChangeSections(
      sections.map((s) => (s.id === sectionId ? updater(s) : s)),
    );
  }

  function handleMoveSection(index: number, direction: -1 | 1) {
    const target = index + direction;
    if (target < 0 || target >= sections.length) return;
    const next = [...sections];
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);
    onChangeSections(next);
  }

  function handleMoveSubsection(
    sectionId: string,
    subIndex: number,
    direction: -1 | 1,
  ) {
    updateSection(sectionId, (sec) => {
      const target = subIndex + direction;
      if (target < 0 || target >= sec.subsections.length) return sec;
      const nextSubs = [...sec.subsections];
      const [moved] = nextSubs.splice(subIndex, 1);
      nextSubs.splice(target, 0, moved);
      return { ...sec, subsections: nextSubs };
    });
  }

  async function handlePasteImage(
    e: React.ClipboardEvent<HTMLTextAreaElement>,
    sectionId: string,
    subsectionId?: string,
  ) {
    const items = e.clipboardData?.items;
    if (!items) return;

    for (const item of Array.from(items)) {
      if (item.type.startsWith('image/')) {
        const file = item.getAsFile();
        if (!file) continue;
        e.preventDefault();
        try {
          const compressed = await compressImageFile(file, 1000, 0.8);
          setModalTarget({
            kind: 'figure',
            sectionId,
            subsectionId,
            initialDataUrl: compressed.dataUrl,
            initialSizeKb: compressed.sizeKb,
          });
        } catch {
          // Ignorar falha de leitura da imagem colada
        }
        break;
      }
    }
  }

  function handleAddBlock(
    sectionId: string,
    block: SectionBlock,
    subsectionId?: string,
  ) {
    updateSection(sectionId, (sec) => {
      if (!subsectionId) {
        return { ...sec, blocks: [...sec.blocks, block] };
      }
      return {
        ...sec,
        subsections: sec.subsections.map((sub) =>
          sub.id === subsectionId
            ? { ...sub, blocks: [...sub.blocks, block] }
            : sub,
        ),
      };
    });
    setModalTarget(null);
  }

  function handleRemoveBlock(
    sectionId: string,
    blockId: string,
    subsectionId?: string,
  ) {
    pushUndo({ label: 'Anexo removido', kind: 'sections', snapshot: sections });
    updateSection(sectionId, (sec) => {
      if (!subsectionId) {
        return { ...sec, blocks: sec.blocks.filter((b) => b.id !== blockId) };
      }
      return {
        ...sec,
        subsections: sec.subsections.map((sub) =>
          sub.id === subsectionId
            ? { ...sub, blocks: sub.blocks.filter((b) => b.id !== blockId) }
            : sub,
        ),
      };
    });
  }

  function handleAddSubsection(sectionId: string) {
    const newSub: Subsection = {
      id: createId('sub'),
      title: '',
      content: '',
      blocks: [],
    };
    updateSection(sectionId, (sec) => ({
      ...sec,
      subsections: [...sec.subsections, newSub],
    }));
  }

  function handleRemoveSubsection(sectionId: string, subsectionId: string) {
    pushUndo({
      label: 'Subseção removida',
      kind: 'sections',
      snapshot: sections,
    });
    updateSection(sectionId, (sec) => ({
      ...sec,
      subsections: sec.subsections.filter((sub) => sub.id !== subsectionId),
    }));
  }

  function handleAddSection() {
    const newSec: Section = {
      id: createId('sec'),
      title: '',
      content: '',
      blocks: [],
      subsections: [],
      isDefault: false,
    };
    onChangeSections([...sections, newSec]);
    onToggleSection(newSec.id);
  }

  function handleRemoveSection(sectionId: string) {
    pushUndo({ label: 'Seção removida', kind: 'sections', snapshot: sections });
    onChangeSections(sections.filter((s) => s.id !== sectionId));
  }

  function renderBlocksList(
    sectionId: string,
    blocks: SectionBlock[],
    subsectionId?: string,
  ) {
    if (blocks.length === 0) return null;

    return (
      <div className="space-y-2.5 pt-1">
        {blocks.map((block) => {
          if (block.type === 'figure') {
            const num = blockNumbers.map.get(block.id) ?? 1;
            return (
              <div
                key={block.id}
                className="flex items-start gap-3 rounded-2xl border border-[#FCE7F3] bg-[#FFF9FB] p-3"
              >
                <img
                  src={block.dataUrl}
                  alt={block.caption}
                  className="h-16 w-16 shrink-0 rounded-xl border border-[#FCE7F3] object-cover"
                />
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-bold text-[#BE185D]">
                    Figura {num}
                  </p>
                  <p className="truncate text-sm font-medium text-[#1F2937]">
                    {block.caption}
                  </p>
                  <p className="truncate text-xs text-[#6B7280]">
                    Fonte: {block.source}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    handleRemoveBlock(sectionId, block.id, subsectionId)
                  }
                  aria-label={`Remover Figura ${num}`}
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-[#9CA3AF] transition hover:bg-red-50 hover:text-red-600"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            );
          }

          if (block.type === 'table') {
            const num = blockNumbers.map.get(block.id) ?? 1;
            return (
              <div
                key={block.id}
                className="flex items-start justify-between gap-3 rounded-2xl border border-[#FCE7F3] bg-[#FFF9FB] p-3"
              >
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-bold text-[#BE185D]">
                    Tabela {num} ({block.rows.length} linhas ×{' '}
                    {block.rows[0]?.length ?? 0} colunas)
                  </p>
                  <p className="truncate text-sm font-medium text-[#1F2937]">
                    {block.title}
                  </p>
                  <p className="truncate text-xs text-[#6B7280]">
                    Fonte: {block.source}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    handleRemoveBlock(sectionId, block.id, subsectionId)
                  }
                  aria-label={`Remover Tabela ${num}`}
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-[#9CA3AF] transition hover:bg-red-50 hover:text-red-600"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            );
          }

          return (
            <div
              key={block.id}
              className="flex items-start justify-between gap-3 rounded-2xl border border-[#FCE7F3] bg-[#FFF9FB] p-3"
            >
              <div className="min-w-0 flex-1 border-l-3 border-[#F472B6] pl-3">
                <p className="text-xs font-bold text-[#BE185D]">
                  Citação Longa (recuo 4 cm)
                </p>
                <p className="line-clamp-2 text-xs leading-relaxed text-[#374151]">
                  {block.text}
                </p>
                {block.citation && (
                  <p className="mt-0.5 text-[11px] font-medium text-[#6B7280]">
                    {block.citation}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() =>
                  handleRemoveBlock(sectionId, block.id, subsectionId)
                }
                aria-label="Remover citação longa"
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-[#9CA3AF] transition hover:bg-red-50 hover:text-red-600"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          );
        })}
      </div>
    );
  }

  function renderQuickButtons(sectionId: string, subsectionId?: string) {
    return (
      <div className="grid grid-cols-2 gap-2 pt-1">
        <button
          type="button"
          onClick={() =>
            setModalTarget({ kind: 'figure', sectionId, subsectionId })
          }
          className="btn-soft flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold sm:text-sm"
        >
          <Camera className="h-4 w-4 shrink-0" />
          <span>+ Foto / Print</span>
        </button>

        <button
          type="button"
          onClick={() =>
            setModalTarget({ kind: 'table', sectionId, subsectionId })
          }
          className="btn-soft flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold sm:text-sm"
        >
          <Table2 className="h-4 w-4 shrink-0" />
          <span>+ Tabela</span>
        </button>

        <button
          type="button"
          onClick={() =>
            setModalTarget({ kind: 'quote', sectionId, subsectionId })
          }
          className="btn-soft flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold sm:text-sm"
        >
          <Quote className="h-4 w-4 shrink-0" />
          <span>+ Citação Longa</span>
        </button>

        <button
          type="button"
          onClick={() =>
            setModalTarget({ kind: 'cite', sectionId, subsectionId })
          }
          className="btn-soft flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold sm:text-sm"
        >
          <AtSign className="h-4 w-4 shrink-0" />
          <span>+ Citar Autor</span>
        </button>

        <button
          type="button"
          onClick={() =>
            setModalTarget({ kind: 'chart', sectionId, subsectionId })
          }
          className="btn-soft flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold sm:text-sm"
        >
          <BarChart3 className="h-4 w-4 shrink-0" />
          <span>+ Gráfico</span>
        </button>

        <button
          type="button"
          onClick={() => setModalTarget({ kind: 'reference' })}
          className="btn-soft flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold sm:text-sm"
        >
          <BookMarked className="h-4 w-4 shrink-0" />
          <span>+ Referência</span>
        </button>
      </div>
    );
  }

  return (
    <section className="space-y-3.5" aria-label="Seções do Trabalho">
      <div className="flex items-center gap-2 rounded-2xl border border-[var(--accent-border)] bg-[var(--accent-soft)]/80 px-4 py-3 text-xs text-[var(--accent-deep)]">
        <Sparkles className="h-4 w-4 shrink-0 text-[var(--accent)]" />
        <p>
          Escreva, cole anotações ou cole prints direto no texto. Espaços,
          pontuação e unidades (como <strong>10 mL</strong> e{' '}
          <strong>25 °C</strong>) são ajustados automaticamente.
        </p>
      </div>

      {/* Barra rápida: Buscar/Trocar e Meta do professor */}
      <div className="card-surface rounded-3xl p-3.5">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            id="btn-open-find-replace"
            onClick={() => setModalTarget({ kind: 'findReplace' })}
            className="btn-soft flex flex-1 items-center justify-center gap-1.5 rounded-2xl px-3 py-2 text-xs font-bold"
          >
            <Search className="h-3.5 w-3.5 shrink-0" />
            <span>Buscar / Trocar</span>
          </button>

          <button
            type="button"
            id="btn-toggle-goal"
            onClick={() => setShowGoalEditor((v) => !v)}
            className="btn-soft flex flex-1 items-center justify-center gap-1.5 rounded-2xl px-3 py-2 text-xs font-bold"
          >
            <Target className="h-3.5 w-3.5 shrink-0" />
            <span>
              {goal.type !== 'none' && goal.value > 0
                ? `Meta: ${goal.value} ${goal.type === 'pages' ? 'pág.' : 'pal.'}`
                : 'Meta do professor'}
            </span>
          </button>

          {versionHistory.length > 0 && (
            <button
              type="button"
              id="btn-toggle-history"
              onClick={() => setShowHistoryPanel((v) => !v)}
              className="btn-soft flex items-center justify-center gap-1.5 rounded-2xl px-3 py-2 text-xs font-bold"
            >
              <History className="h-3.5 w-3.5 shrink-0" />
              <span>Voltar ({versionHistory.length})</span>
            </button>
          )}
        </div>

        {showHistoryPanel && versionHistory.length > 0 && (
          <div className="mt-3 space-y-2 border-t border-[var(--accent-border)] pt-3">
            <p className="text-[11px] font-bold uppercase tracking-wide text-[#6B7280]">
              Histórico de Versões (Voltar no tempo)
            </p>
            <div className="space-y-1.5">
              {versionHistory.map((snap) => {
                const time = new Date(snap.createdAt).toLocaleTimeString(
                  'pt-BR',
                  { hour: '2-digit', minute: '2-digit' },
                );
                return (
                  <div
                    key={snap.id}
                    className="flex items-center justify-between gap-2 rounded-2xl border border-[var(--accent-border)] bg-[var(--canvas-bg)] px-3 py-2 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-[#1F2937]">
                        {snap.label}
                      </p>
                      <p className="text-[10px] text-[#6B7280]">
                        Salvo às {time}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        onRestoreSnapshot?.(snap.id);
                        setShowHistoryPanel(false);
                      }}
                      className="btn-soft !min-h-[34px] shrink-0 rounded-xl px-2.5 py-1 text-[11px] font-bold"
                    >
                      Restaurar
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {showGoalEditor && (
          <div className="mt-3 space-y-2 border-t border-[var(--accent-border)] pt-3">
            <div className="flex items-center gap-2">
              <select
                aria-label="Tipo de meta"
                value={goal.type}
                onChange={(e) => {
                  const nextType = e.target.value as WritingGoal['type'];
                  onChangeGoal({
                    type: nextType,
                    value:
                      nextType === 'pages'
                        ? goal.value || 3
                        : nextType === 'words'
                          ? goal.value || 1000
                          : 0,
                  });
                }}
                className="input-abnt !min-h-[40px] !w-auto !py-1.5 text-xs font-semibold"
              >
                <option value="none">Sem meta</option>
                <option value="pages">Páginas</option>
                <option value="words">Palavras</option>
              </select>

              {goal.type !== 'none' && (
                <input
                  id="input-goal-value"
                  type="number"
                  min={1}
                  max={20000}
                  value={goal.value || ''}
                  onChange={(e) =>
                    onChangeGoal({
                      type: goal.type,
                      value: Math.max(0, Number(e.target.value) || 0),
                    })
                  }
                  className="input-abnt !min-h-[40px] !py-1.5 text-center text-xs font-bold"
                  placeholder={goal.type === 'pages' ? 'Ex: 5' : 'Ex: 1500'}
                />
              )}
            </div>

            {goal.type !== 'none' && goal.value > 0 && (
              <div>
                {(() => {
                  const current =
                    goal.type === 'pages'
                      ? totalStats.estimatedPages
                      : totalStats.words;
                  const pct = Math.min(
                    100,
                    Math.round((current / goal.value) * 100),
                  );
                  const remaining = Math.max(
                    0,
                    Math.round((goal.value - current) * 10) / 10,
                  );
                  return (
                    <>
                      <div className="mb-1 flex items-center justify-between text-[11px] font-semibold text-[#6B7280]">
                        <span>
                          {remaining === 0
                            ? 'Meta atingida! 🎉'
                            : `Faltam ${String(remaining).replace('.', ',')} ${goal.type === 'pages' ? 'pág.' : 'palavras'}`}
                        </span>
                        <span className="text-[var(--accent-mid)]">
                          {String(current).replace('.', ',')} / {goal.value} (
                          {pct}%)
                        </span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--accent-soft)]">
                        <div
                          className="h-full rounded-full bg-[var(--accent)] transition-all duration-300"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </>
                  );
                })()}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Cartão opcional de Resumo e Palavras-chave */}
      <article className="card-surface overflow-hidden rounded-3xl">
        <div className="flex items-center justify-between gap-2 px-4 py-3">
          <button
            type="button"
            id="accordion-resumo"
            aria-expanded={showAbstractCard}
            onClick={() => setShowAbstractCard((v) => !v)}
            className="flex min-h-[44px] min-w-0 flex-1 items-center gap-3 text-left"
          >
            <span
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl ${
                abstract.enabled
                  ? 'bg-[var(--accent)] text-white'
                  : 'bg-[var(--accent-soft)] text-[var(--accent-mid)]'
              }`}
            >
              <FileText className="h-4 w-4" />
            </span>
            <div className="min-w-0 flex-1">
              <h2 className="text-sm font-bold text-[#1F2937]">
                Resumo e Palavras-chave{' '}
                <span className="font-normal text-[#6B7280]">(opcional)</span>
              </h2>
              <p className="text-xs text-[#6B7280]">
                {abstract.enabled
                  ? 'Ativado antes do Sumário'
                  : 'Toque para incluir se o trabalho pedir'}
              </p>
            </div>
          </button>

          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[var(--accent-soft)] px-2.5 py-1.5 text-xs font-bold text-[var(--accent-mid)]">
            <input
              id="toggle-abstract"
              type="checkbox"
              checked={abstract.enabled}
              onChange={(e) => {
                const enabled = e.target.checked;
                onChangeAbstract({ enabled });
                if (enabled) setShowAbstractCard(true);
              }}
              className="h-4 w-4 accent-[var(--accent)]"
            />
            <span>Incluir</span>
          </label>
        </div>

        {showAbstractCard && (
          <div className="space-y-3 border-t border-[var(--accent-border)] px-4 pb-4 pt-3">
            <div>
              <label
                htmlFor="textarea-abstract"
                className="mb-1 block text-xs font-semibold text-[#6B7280]"
              >
                Texto do Resumo (parágrafo único, espaçamento simples no PDF)
              </label>
              <textarea
                id="textarea-abstract"
                rows={4}
                className="input-abnt resize-y"
                placeholder="Apresente em poucas linhas o objetivo, metodologia, resultados e conclusão..."
                value={abstract.text}
                onChange={(e) =>
                  onChangeAbstract({ text: e.target.value, enabled: true })
                }
              />
            </div>
            <div>
              <label
                htmlFor="input-abstract-keywords"
                className="mb-1 block text-xs font-semibold text-[#6B7280]"
              >
                Palavras-chave
              </label>
              <input
                id="input-abstract-keywords"
                type="text"
                className="input-abnt"
                placeholder="Ex: Microscopia. Biologia celular. Relatório."
                value={abstract.keywords}
                onChange={(e) =>
                  onChangeAbstract({ keywords: e.target.value, enabled: true })
                }
              />
            </div>
          </div>
        )}
      </article>

      {sections.map((section, index) => {
        const secNum = index + 1;
        const isExpanded = expandedSectionId === section.id;
        const hasContent =
          section.content.trim().length > 0 ||
          section.blocks.length > 0 ||
          section.subsections.some(
            (sub) => sub.content.trim().length > 0 || sub.blocks.length > 0,
          );
        const totalBlocks =
          section.blocks.length +
          section.subsections.reduce((acc, sub) => acc + sub.blocks.length, 0);

        const { words, estimatedPages } = countWordsAndPages([
          section.content,
          ...section.subsections.map((sub) => sub.content),
        ]);

        return (
          <article
            key={section.id}
            className="card-surface overflow-hidden rounded-3xl transition-all"
          >
            <div className="flex items-center justify-between gap-1 px-3.5 py-2.5">
              <button
                type="button"
                id={`accordion-${section.id}`}
                aria-expanded={isExpanded}
                onClick={() => onToggleSection(section.id)}
                className="flex min-h-[52px] min-w-0 flex-1 items-center gap-2.5 text-left"
              >
                <span
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl text-sm font-bold ${
                    hasContent
                      ? 'bg-[var(--accent)] text-white shadow-sm'
                      : 'bg-[var(--accent-soft)] text-[var(--accent-mid)]'
                  }`}
                >
                  {section.id === 'sec_intro' ? (
                    <PenTool className="h-4 w-4" />
                  ) : section.id === 'sec_metodologia' ? (
                    <FlaskConical className="h-4 w-4" />
                  ) : section.id === 'sec_resultados' ? (
                    <BarChart3 className="h-4 w-4" />
                  ) : section.id === 'sec_conclusao' ? (
                    <Award className="h-4 w-4" />
                  ) : (
                    secNum
                  )}
                </span>
                <div className="min-w-0 flex-1">
                  <h2 className="line-clamp-2 text-[15px] font-bold leading-snug text-[#1F2937]">
                    {secNum}. {section.title || `Seção ${secNum}`}
                  </h2>
                  <p className="text-xs text-[#6B7280]">
                    {hasContent ? (
                      <span className="inline-flex items-center gap-1 font-medium text-emerald-600">
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                        <span>
                          {words > 0
                            ? `${words} ${words === 1 ? 'palavra' : 'palavras'}`
                            : 'Preenchida'}
                          {totalBlocks > 0
                            ? ` • ${totalBlocks} ${totalBlocks === 1 ? 'anexo' : 'anexos'}`
                            : ''}
                        </span>
                      </span>
                    ) : (
                      'Toque para escrever'
                    )}
                  </p>
                </div>
              </button>

              {/* Setas de reordenação + expandir */}
              <div className="flex shrink-0 items-center gap-0.5">
                <button
                  type="button"
                  onClick={() => handleMoveSection(index, -1)}
                  disabled={index === 0}
                  aria-label={`Mover seção ${secNum} para cima`}
                  className="flex h-10 w-8 items-center justify-center rounded-xl text-[#9CA3AF] transition hover:bg-[var(--accent-soft)] hover:text-[var(--accent-mid)] disabled:opacity-25"
                >
                  <ArrowUp className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => handleMoveSection(index, 1)}
                  disabled={index === sections.length - 1}
                  aria-label={`Mover seção ${secNum} para baixo`}
                  className="flex h-10 w-8 items-center justify-center rounded-xl text-[#9CA3AF] transition hover:bg-[var(--accent-soft)] hover:text-[var(--accent-mid)] disabled:opacity-25"
                >
                  <ArrowDown className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onToggleSection(section.id)}
                  aria-label={isExpanded ? 'Recolher seção' : 'Expandir seção'}
                  className="flex h-10 w-8 items-center justify-center rounded-xl bg-[var(--canvas-bg)] text-[var(--accent-mid)]"
                >
                  {isExpanded ? (
                    <ChevronUp className="h-5 w-5" />
                  ) : (
                    <ChevronDown className="h-5 w-5" />
                  )}
                </button>
              </div>
            </div>

            {isExpanded && (
              <div className="animate-accordion-open space-y-4 border-t border-[#FCE7F3] px-4 pb-5 pt-4">
                {!section.isDefault && (
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      className="input-abnt"
                      placeholder={`Título da seção ${secNum} (ex: Revisão Bibliográfica)`}
                      value={section.title}
                      onChange={(e) =>
                        updateSection(section.id, (s) => ({
                          ...s,
                          title: e.target.value,
                        }))
                      }
                    />
                    <button
                      type="button"
                      onClick={() => handleRemoveSection(section.id)}
                      aria-label={`Excluir seção ${secNum}`}
                      className="flex h-[46px] w-[46px] shrink-0 items-center justify-center rounded-2xl border border-red-100 bg-red-50 text-red-600 transition hover:bg-red-100"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                )}

                <div>
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                    <label
                      htmlFor={`textarea-${section.id}`}
                      className="text-xs font-semibold text-[#6B7280]"
                    >
                      Texto da seção
                    </label>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        id={`btn-dictate-${section.id}`}
                        onClick={() => toggleVoiceDictation(section.id)}
                        className={`inline-flex min-h-[34px] items-center gap-1 rounded-full px-3 py-1 text-xs font-bold transition ${
                          listeningTarget === section.id
                            ? 'animate-pulse bg-red-500 text-white shadow-sm'
                            : 'bg-[#FDF2F8] text-[#BE185D] hover:bg-[#FCE7F3]'
                        }`}
                      >
                        {listeningTarget === section.id ? (
                          <>
                            <Square className="h-3 w-3 fill-white" />
                            <span>Ouvindo... Parar</span>
                          </>
                        ) : (
                          <>
                            <Mic className="h-3.5 w-3.5" />
                            <span>Ditar</span>
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setOpenStartersId((curr) =>
                            curr === section.id ? null : section.id,
                          )
                        }
                        className="inline-flex min-h-[34px] items-center gap-1 rounded-full bg-[#FDF2F8] px-3 py-1 text-xs font-bold text-[#BE185D] transition hover:bg-[#FCE7F3]"
                      >
                        <Lightbulb className="h-3.5 w-3.5" />
                        <span>Ideias</span>
                      </button>
                    </div>
                  </div>

                  {voiceNotice && (
                    <p className="mb-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-1.5 text-[11px] font-medium text-amber-800">
                      {voiceNotice}
                    </p>
                  )}

                  {openStartersId === section.id && (
                    <div className="mb-2.5 flex flex-wrap gap-1.5 rounded-2xl border border-[#FCE7F3] bg-[#FFF9FB] p-2.5">
                      {(SECTION_STARTERS[section.id] ?? DEFAULT_STARTERS).map(
                        (phrase, pIdx) => (
                          <button
                            key={pIdx}
                            type="button"
                            onClick={() => {
                              handleInsertText(section.id, phrase);
                              setOpenStartersId(null);
                            }}
                            className="rounded-xl border border-[#FBCFE8] bg-white px-2.5 py-1.5 text-left text-xs font-medium text-[#1F2937] transition hover:bg-[#FDF2F8]"
                          >
                            + {phrase}...
                          </button>
                        ),
                      )}
                    </div>
                  )}

                  <textarea
                    id={`textarea-${section.id}`}
                    rows={6}
                    className="input-abnt min-h-[145px] resize-y"
                    placeholder={
                      SECTION_PLACEHOLDERS[section.id] ??
                      'Escreva ou cole o texto desta seção aqui...'
                    }
                    value={section.content}
                    onPaste={(e) => handlePasteImage(e, section.id)}
                    onChange={(e) =>
                      updateSection(section.id, (s) => ({
                        ...s,
                        content: e.target.value,
                      }))
                    }
                  />
                  <div className="mt-1.5 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 px-1 text-[11px] text-[#6B7280]">
                    <span className="inline-flex items-center gap-1">
                      <Mic className="h-3 w-3 text-[#EC4899]" />
                      Dite pelo microfone do teclado ou cole prints
                    </span>
                    <span className="font-semibold text-[#BE185D]">
                      {words} {words === 1 ? 'palavra' : 'palavras'} • ~
                      {estimatedPages.toFixed(1).replace('.', ',')} pág.
                    </span>
                  </div>
                </div>

                {renderQuickButtons(section.id)}
                {renderBlocksList(section.id, section.blocks)}

                {/* Subseções (ex: 1.1, 1.2) */}
                {section.subsections.length > 0 && (
                  <div className="space-y-3 pt-2">
                    {section.subsections.map((sub, subIdx) => {
                      const subNum = `${secNum}.${subIdx + 1}`;
                      return (
                        <div
                          key={sub.id}
                          className="space-y-3 rounded-2xl border border-[#FBCFE8] bg-[#FFF9FB] p-3.5"
                        >
                          <div className="flex items-center gap-1.5">
                            <span className="shrink-0 rounded-lg bg-[#FCE7F3] px-2 py-1 text-xs font-bold text-[#BE185D]">
                              {subNum}
                            </span>
                            <input
                              type="text"
                              className="input-abnt !min-h-[42px] !py-1.5"
                              placeholder={`Título da subseção ${subNum}`}
                              value={sub.title}
                              onChange={(e) =>
                                updateSection(section.id, (s) => ({
                                  ...s,
                                  subsections: s.subsections.map((item) =>
                                    item.id === sub.id
                                      ? { ...item, title: e.target.value }
                                      : item,
                                  ),
                                }))
                              }
                            />
                            <button
                              type="button"
                              onClick={() =>
                                handleMoveSubsection(section.id, subIdx, -1)
                              }
                              disabled={subIdx === 0}
                              aria-label={`Mover subseção ${subNum} para cima`}
                              className="flex h-10 w-8 shrink-0 items-center justify-center rounded-xl text-[#9CA3AF] hover:bg-[#FCE7F3] hover:text-[#BE185D] disabled:opacity-25"
                            >
                              <ArrowUp className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                handleMoveSubsection(section.id, subIdx, 1)
                              }
                              disabled={
                                subIdx === section.subsections.length - 1
                              }
                              aria-label={`Mover subseção ${subNum} para baixo`}
                              className="flex h-10 w-8 shrink-0 items-center justify-center rounded-xl text-[#9CA3AF] hover:bg-[#FCE7F3] hover:text-[#BE185D] disabled:opacity-25"
                            >
                              <ArrowDown className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                handleRemoveSubsection(section.id, sub.id)
                              }
                              aria-label={`Remover subseção ${subNum}`}
                              className="flex h-10 w-9 shrink-0 items-center justify-center rounded-xl text-[#9CA3AF] hover:bg-red-50 hover:text-red-600"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>

                          <textarea
                            rows={4}
                            className="input-abnt min-h-[100px] resize-y !bg-white"
                            placeholder={`Escreva o conteúdo de ${subNum}...`}
                            value={sub.content}
                            onPaste={(e) =>
                              handlePasteImage(e, section.id, sub.id)
                            }
                            onChange={(e) =>
                              updateSection(section.id, (s) => ({
                                ...s,
                                subsections: s.subsections.map((item) =>
                                  item.id === sub.id
                                    ? { ...item, content: e.target.value }
                                    : item,
                                ),
                              }))
                            }
                          />

                          {renderQuickButtons(section.id, sub.id)}
                          {renderBlocksList(section.id, sub.blocks, sub.id)}
                        </div>
                      );
                    })}
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => handleAddSubsection(section.id)}
                  className="flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-[#F9A8D4] bg-white px-3 py-2 text-sm font-semibold text-[#BE185D] transition hover:bg-[#FDF2F8]"
                >
                  <Plus className="h-4 w-4" />
                  <span>
                    Adicionar subseção ({secNum}.{section.subsections.length + 1})
                  </span>
                </button>
              </div>
            )}
          </article>
        );
      })}

      {/* Botão para adicionar nova seção */}
      <button
        type="button"
        id="btn-add-section"
        onClick={handleAddSection}
        className="flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-[#F9A8D4] bg-white px-4 py-3 text-sm font-bold text-[#BE185D] transition hover:bg-[#FDF2F8] active:scale-[0.99]"
      >
        <Plus className="h-5 w-5" />
        <span>Adicionar nova seção ({sections.length + 1}. ...)</span>
      </button>

      {/* Cartão retrátil de Referências Bibliográficas */}
      <article className="card-surface overflow-hidden rounded-3xl">
        <button
          type="button"
          onClick={() => setShowRefsCard((v) => !v)}
          className="flex min-h-[60px] w-full items-center justify-between gap-3 px-4 py-3.5 text-left transition hover:bg-[#FFF9FB]"
        >
          <div className="flex items-center gap-3">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#FDF2F8] text-[#EC4899]">
              <BookMarked className="h-4 w-4" />
            </span>
            <div>
              <h2 className="text-base font-bold text-[#1F2937]">
                Referências ({references.length})
              </h2>
              <p className="text-xs text-[#6B7280]">
                Organizadas em ordem alfabética automaticamente
              </p>
            </div>
          </div>
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#FFF9FB] text-[#BE185D]">
            {showRefsCard ? (
              <ChevronUp className="h-5 w-5" />
            ) : (
              <ChevronDown className="h-5 w-5" />
            )}
          </div>
        </button>

        {showRefsCard && (
          <div className="space-y-3 border-t border-[#FCE7F3] px-4 pb-4 pt-3">
            {sortedReferences.length === 0 ? (
              <p className="rounded-2xl bg-[#FFF9FB] p-3 text-center text-sm text-[#6B7280]">
                Nenhuma referência adicionada ainda.
              </p>
            ) : (
              <ul className="space-y-2">
                {sortedReferences.map((ref) => {
                  const formatted = formatAbntReference(ref);
                  const favMatch = favoriteRefs.find(
                    (f) =>
                      f.author.trim().toLowerCase() ===
                        ref.author.trim().toLowerCase() &&
                      f.title.trim().toLowerCase() ===
                        ref.title.trim().toLowerCase(),
                  );
                  return (
                    <li
                      key={ref.id}
                      className="flex items-start justify-between gap-2 rounded-2xl border border-[#FCE7F3] bg-[#FFF9FB] p-3 text-xs leading-relaxed text-[#374151]"
                    >
                      <p className="min-w-0 flex-1 break-words">
                        {formatted.author}.{' '}
                        <strong className="text-[#1F2937]">
                          {formatted.title}
                        </strong>
                        {formatted.rest}
                      </p>
                      <div className="flex shrink-0 items-center gap-0.5">
                        <button
                          type="button"
                          onClick={() => {
                            if (favMatch) {
                              setFavoriteRefs(
                                removeFavoriteReference(favMatch.id),
                              );
                            } else {
                              setFavoriteRefs(saveFavoriteReference(ref));
                            }
                          }}
                          aria-label={
                            favMatch
                              ? 'Remover das favoritas'
                              : 'Salvar nas favoritas'
                          }
                          title={
                            favMatch
                              ? 'Salva nas favoritas'
                              : 'Salvar nas favoritas'
                          }
                          className="flex h-10 w-9 items-center justify-center rounded-xl text-[#EC4899] hover:bg-[#FDF2F8]"
                        >
                          <Star
                            className={`h-4 w-4 ${
                              favMatch ? 'fill-[#EC4899]' : ''
                            }`}
                          />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            pushUndo({
                              label: 'Referência removida',
                              kind: 'references',
                              snapshot: references,
                            });
                            onDeleteReference(ref.id);
                          }}
                          aria-label="Remover referência"
                          className="flex h-10 w-9 items-center justify-center rounded-xl text-[#9CA3AF] hover:bg-red-50 hover:text-red-600"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}

            <button
              type="button"
              onClick={() => setModalTarget({ kind: 'reference' })}
              className="btn-soft flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold"
            >
              <Plus className="h-4 w-4" />
              <span>Adicionar Referência Bibliográfica</span>
            </button>
          </div>
        )}
      </article>

      {/* Cartão retrátil de Anexos (ANEXO A, B...) */}
      <article className="card-surface overflow-hidden rounded-3xl">
        <button
          type="button"
          id="accordion-annexes"
          onClick={() => setShowAnnexesCard((v) => !v)}
          className="flex min-h-[60px] w-full items-center justify-between gap-3 px-4 py-3.5 text-left transition hover:bg-[#FFF9FB]"
        >
          <div className="flex items-center gap-3">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent)]">
              <Paperclip className="h-4 w-4" />
            </span>
            <div>
              <h2 className="text-base font-bold text-[#1F2937]">
                Anexos ({annexes.length})
              </h2>
              <p className="text-xs text-[#6B7280]">
                Fichas de laboratório ou fotos extras após as Referências
              </p>
            </div>
          </div>
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--canvas-bg)] text-[var(--accent-mid)]">
            {showAnnexesCard ? (
              <ChevronUp className="h-5 w-5" />
            ) : (
              <ChevronDown className="h-5 w-5" />
            )}
          </div>
        </button>

        {showAnnexesCard && (
          <div className="space-y-3 border-t border-[var(--accent-border)] px-4 pb-4 pt-3">
            {annexes.length === 0 ? (
              <p className="rounded-2xl bg-[var(--canvas-bg)] p-3 text-center text-sm text-[#6B7280]">
                Nenhum anexo adicionado ainda.
              </p>
            ) : (
              <ul className="space-y-2">
                {annexes.map((annex, idx) => {
                  const letter = String.fromCharCode(65 + idx);
                  return (
                    <li
                      key={annex.id}
                      className="flex items-center gap-3 rounded-2xl border border-[var(--accent-border)] bg-[var(--canvas-bg)] p-3"
                    >
                      <img
                        src={annex.dataUrl}
                        alt={annex.title}
                        className="h-14 w-14 shrink-0 rounded-xl border border-[var(--accent-border)] object-cover"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-bold text-[var(--accent-mid)]">
                          ANEXO {letter}
                        </p>
                        <p className="truncate text-sm font-medium text-[#1F2937]">
                          {annex.title}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          onChangeAnnexes(
                            annexes.filter((a) => a.id !== annex.id),
                          )
                        }
                        aria-label={`Remover ANEXO ${letter}`}
                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-[#9CA3AF] hover:bg-red-50 hover:text-red-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}

            <button
              type="button"
              id="btn-add-annex"
              onClick={() => setModalTarget({ kind: 'annex' })}
              className="btn-soft flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold"
            >
              <Plus className="h-4 w-4" />
              <span>
                Adicionar ANEXO {String.fromCharCode(65 + annexes.length)}
              </span>
            </button>
          </div>
        )}
      </article>

      {/* Modais */}
      {modalTarget?.kind === 'figure' && (
        <FigureModal
          nextNumber={blockNumbers.nextFigure}
          initialDataUrl={modalTarget.initialDataUrl}
          initialSizeKb={modalTarget.initialSizeKb}
          onClose={() => setModalTarget(null)}
          onSave={(block) =>
            handleAddBlock(
              modalTarget.sectionId,
              block,
              modalTarget.subsectionId,
            )
          }
        />
      )}

      {modalTarget?.kind === 'table' && (
        <TableModal
          nextNumber={blockNumbers.nextTable}
          onClose={() => setModalTarget(null)}
          onSave={(block) =>
            handleAddBlock(
              modalTarget.sectionId,
              block,
              modalTarget.subsectionId,
            )
          }
        />
      )}

      {modalTarget?.kind === 'chart' && (
        <ChartModal
          nextNumber={blockNumbers.nextFigure}
          onClose={() => setModalTarget(null)}
          onSave={(block) =>
            handleAddBlock(
              modalTarget.sectionId,
              block,
              modalTarget.subsectionId,
            )
          }
        />
      )}

      {modalTarget?.kind === 'quote' && (
        <QuoteModal
          onClose={() => setModalTarget(null)}
          onSave={(block) =>
            handleAddBlock(
              modalTarget.sectionId,
              block,
              modalTarget.subsectionId,
            )
          }
        />
      )}

      {modalTarget?.kind === 'cite' && (
        <CiteAuthorModal
          onClose={() => setModalTarget(null)}
          onInsert={(citationText) => {
            handleInsertText(
              modalTarget.sectionId,
              citationText,
              modalTarget.subsectionId,
            );
            setModalTarget(null);
          }}
        />
      )}

      {modalTarget?.kind === 'reference' && (
        <ReferenceModal
          onClose={() => setModalTarget(null)}
          onSave={(ref) => {
            onAddReference(ref);
            setFavoriteRefs(loadFavoriteReferences());
            setModalTarget(null);
          }}
        />
      )}

      {modalTarget?.kind === 'findReplace' && (
        <FindReplaceModal
          allTexts={totalStats.texts}
          onClose={() => setModalTarget(null)}
          onReplaceAll={handleReplaceAll}
        />
      )}

      {modalTarget?.kind === 'annex' && (
        <AnnexModal
          letter={String.fromCharCode(65 + annexes.length)}
          onClose={() => setModalTarget(null)}
          onSave={(annex) => {
            onChangeAnnexes([...annexes, annex]);
            setModalTarget(null);
          }}
        />
      )}

      {undoEntry && (
        <div
          role="status"
          className="animate-celebrate fixed inset-x-4 bottom-24 z-50 mx-auto flex max-w-md items-center justify-between gap-3 rounded-2xl bg-[#1F2937] px-4 py-3 text-xs font-semibold text-white shadow-xl"
        >
          <span>{undoEntry.label}</span>
          <button
            type="button"
            id="btn-undo-delete"
            onClick={handleUndo}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-[var(--accent)] px-3 py-1.5 text-xs font-bold text-white transition active:scale-95"
          >
            <Undo2 className="h-3.5 w-3.5" />
            <span>Desfazer</span>
          </button>
        </div>
      )}
    </section>
  );
}
