import { Compass, Heart, HelpCircle, Send, Sparkles, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { TabId } from '../types/document';

const TAB_CALLOUT_MESSAGES: Record<TabId, string[]> = {
  capa: [
    'Oi! Sou a Lully, criada pelo Welton 💖 Comece aqui!',
    'Fui feita pra deixar seus trabalhos fáceis ✨',
    'Dúvida de como usar? Toque em mim! 🎀',
  ],
  escrever: [
    '2️⃣ Toque numa seção pra escrever! 💕',
    'Cole fotos ou tabelas do Excel direto aqui ✨',
    'Eu ajusto espaços e medidas (mL, °C) na ABNT! 📚',
  ],
  pdf: [
    '3️⃣ Confira a prévia do PDF ou gere Slides! 🎀',
    'Dica: teste o modo Ensaiar Apresentação ⏱️',
    'Precisa de ajuda? Toque aqui! 💖',
  ],
};

const TAB_GUIDE_TIPS: Record<TabId, { title: string; items: string[] }> = {
  capa: {
    title: 'Como usar a aba Capa:',
    items: [
      'Escolha lá em cima: Relatório, Trabalho ou Resenha.',
      'Instituição, Curso, Autora e Cidade ficam salvos automaticamente.',
      'Você pode escolher a fonte ABNT (Arial ou Times New Roman).',
    ],
  },
  escrever: {
    title: 'Como usar a aba Escrever:',
    items: [
      'Toque em uma seção para abrir e digitar ou colar seu texto.',
      'Use + Foto, + Tabela (cole do Excel!), + Citação Longa e + Referência.',
      'Pontuação, espaços extras e medidas (10 mL, 25 °C) são ajustados sozinhos.',
    ],
  },
  pdf: {
    title: 'Como usar a aba Exportar:',
    items: [
      'Confira a Prévia Real do PDF (Capa, Sumário e numeração ABNT).',
      'Baixe o PDF ou envie direto pelo WhatsApp com Compartilhar.',
      'Gere Slides (.pptx) com suas falas nas anotações e ensaie com cronômetro!',
    ],
  },
};

const QUICK_CHIPS = [
  {
    label: '✨ Melhorar texto',
    prompt: 'Como posso deixar minha introdução mais formal e acadêmica?',
  },
  {
    label: '📚 Citar na ABNT',
    prompt: 'Como faço uma citação direta e indireta nas normas ABNT?',
  },
  {
    label: '💡 Ideias pra começar',
    prompt: 'Me dê ideias de tópicos para escrever neste trabalho.',
  },
];

interface MascotWalkerProps {
  activeTab: TabId;
  isGuideActive?: boolean;
  celebrationEvent?: { id: number; text: string } | null;
  onOpenLully: (initialPrompt?: string) => void;
  onStartGuide: () => void;
}

export function MascotWalker({
  activeTab,
  isGuideActive = false,
  celebrationEvent = null,
  onOpenLully,
  onStartGuide,
}: MascotWalkerProps) {
  const [jumpKey, setJumpKey] = useState(0);
  const [isJumping, setIsJumping] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [showQuickBox, setShowQuickBox] = useState(false);
  const [showTabTips, setShowTabTips] = useState(false);
  const [quickText, setQuickText] = useState('');
  const msgTimerRef = useRef<number | null>(null);
  const jumpTimerRef = useRef<number | null>(null);
  const quickBoxOpenRef = useRef(false);

  useEffect(() => {
    quickBoxOpenRef.current = showQuickBox;
  }, [showQuickBox]);

  // Comemoração especial da Lully quando a usuária bate a meta ou conclui as seções
  useEffect(() => {
    if (!celebrationEvent) return;
    setJumpKey((k) => k + 1);
    setIsJumping(true);
    if (jumpTimerRef.current !== null) {
      window.clearTimeout(jumpTimerRef.current);
    }
    jumpTimerRef.current = window.setTimeout(() => {
      setIsJumping(false);
    }, 850);

    setMessage(celebrationEvent.text);
    if (msgTimerRef.current !== null) {
      window.clearTimeout(msgTimerRef.current);
    }
    msgTimerRef.current = window.setTimeout(() => {
      setMessage(null);
    }, 6500);
  }, [celebrationEvent]);

  // Dica contextual sempre que mudar de aba e lembretes periódicos gentis
  useEffect(() => {
    const tabMessages = TAB_CALLOUT_MESSAGES[activeTab];

    const initialTimer = window.setTimeout(() => {
      if (!quickBoxOpenRef.current) {
        setMessage(tabMessages[0]);
        if (msgTimerRef.current !== null) {
          window.clearTimeout(msgTimerRef.current);
        }
        msgTimerRef.current = window.setTimeout(() => {
          setMessage(null);
        }, 4800);
      }
    }, 900);

    const intervalId = window.setInterval(() => {
      if (quickBoxOpenRef.current) return;
      if (Math.random() < 0.68) {
        const pick =
          tabMessages[Math.floor(Math.random() * tabMessages.length)];
        setMessage(pick);
        if (msgTimerRef.current !== null) {
          window.clearTimeout(msgTimerRef.current);
        }
        msgTimerRef.current = window.setTimeout(() => {
          setMessage(null);
        }, 4800);
      }
    }, 11500);

    return () => {
      window.clearTimeout(initialTimer);
      window.clearInterval(intervalId);
      if (msgTimerRef.current !== null) {
        window.clearTimeout(msgTimerRef.current);
      }
      if (jumpTimerRef.current !== null) {
        window.clearTimeout(jumpTimerRef.current);
      }
    };
  }, [activeTab]);

  function triggerHappyJump() {
    setJumpKey((k) => k + 1);
    setIsJumping(true);
    if (jumpTimerRef.current !== null) {
      window.clearTimeout(jumpTimerRef.current);
    }
    jumpTimerRef.current = window.setTimeout(() => {
      setIsJumping(false);
    }, 680);
  }

  function handleOpenQuickBox() {
    triggerHappyJump();
    setMessage(null);
    setShowQuickBox((prev) => !prev);
  }

  function handleQuickSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = quickText.trim();
    if (!trimmed) return;
    setQuickText('');
    setShowQuickBox(false);
    onOpenLully(trimmed);
  }

  const currentTabGuide = TAB_GUIDE_TIPS[activeTab];

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-[84px] z-30 mx-auto flex max-w-2xl flex-col items-end px-3">
      {/* Caixinha de texto rápida ao clicar no balão ou na Lully */}
      {showQuickBox && (
        <div className="pointer-events-auto mb-2.5 w-full animate-msg-in rounded-3xl border-2 border-[var(--accent-border-strong)] bg-white/95 p-4 shadow-[0_16px_38px_-8px_rgba(236,72,153,0.3)] backdrop-blur-md">
          <div className="mb-2.5 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <img
                src="/mascot.png"
                alt="Lully"
                className="h-8 w-8 animate-bunny-alive rounded-2xl bg-[var(--accent-soft)] p-0.5 object-contain"
              />
              <div>
                <p className="text-xs font-extrabold text-[var(--accent-deep)]">
                  Oi! Eu sou a Lully, criada pelo Welton 💖
                </p>
                <p className="text-[10px] text-[#6B7280]">
                  Sua guia pra deixar tudo na ABNT sem estresse
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={triggerHappyJump}
                title="Fazer carinho na Lully"
                aria-label="Fazer carinho na Lully"
                className="flex h-8 w-8 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent)] transition hover:scale-110 active:scale-90"
              >
                <Heart className="h-4 w-4 fill-[var(--accent)]" />
              </button>
              <button
                type="button"
                onClick={() => setShowQuickBox(false)}
                aria-label="Fechar caixinha da Lully"
                className="flex h-8 w-8 items-center justify-center rounded-xl text-[#6B7280] hover:bg-[var(--accent-soft)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Botões de Guia do App (100% offline) */}
          <div className="mb-2.5 grid grid-cols-2 gap-1.5">
            <button
              type="button"
              id="btn-lully-start-tour"
              onClick={() => {
                setShowQuickBox(false);
                onStartGuide();
              }}
              className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-2xl border border-[var(--accent)] bg-[var(--accent)] px-3 py-1.5 text-[11px] font-bold text-white shadow-xs transition hover:brightness-105 active:scale-95"
            >
              <Compass className="h-3.5 w-3.5" />
              <span>Tour com lanterna</span>
            </button>

            <button
              type="button"
              id="btn-lully-tab-tips"
              onClick={() => setShowTabTips((prev) => !prev)}
              className={`inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-2xl border px-3 py-1.5 text-[11px] font-bold transition active:scale-95 ${
                showTabTips
                  ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-deep)]'
                  : 'border-[var(--accent-border-strong)] bg-white text-[var(--accent-mid)] hover:bg-[var(--accent-soft)]'
              }`}
            >
              <HelpCircle className="h-3.5 w-3.5" />
              <span>Dicas desta aba</span>
            </button>
          </div>

          {showTabTips && (
            <div className="mb-3 animate-msg-in rounded-2xl border border-[var(--accent-border)] bg-[var(--canvas-bg)] p-3">
              <p className="mb-1.5 text-[11px] font-extrabold text-[var(--accent-deep)]">
                {currentTabGuide.title}
              </p>
              <ul className="space-y-1 text-[11px] leading-snug text-[#4B5563]">
                {currentTabGuide.items.map((item) => (
                  <li key={item} className="flex items-start gap-1.5">
                    <span className="text-[var(--accent)]">•</span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="mb-2.5 flex flex-wrap gap-1.5">
            {QUICK_CHIPS.map((chip) => (
              <button
                key={chip.label}
                type="button"
                onClick={() => {
                  setShowQuickBox(false);
                  onOpenLully(chip.prompt);
                }}
                className="rounded-full border border-[var(--accent-border-strong)] bg-[var(--accent-soft)] px-2.5 py-1 text-[11px] font-bold text-[var(--accent-mid)] transition hover:scale-[1.03] active:scale-95"
              >
                {chip.label}
              </button>
            ))}
          </div>

          <form onSubmit={handleQuickSubmit} className="space-y-2.5">
            <textarea
              id="input-lully-quick-ask"
              rows={2}
              autoFocus
              className="input-abnt !min-h-[64px] resize-none !rounded-2xl !bg-[var(--canvas-bg)] !py-2 text-sm"
              placeholder="Pergunte algo ou peça ajuda com seu trabalho..."
              value={quickText}
              onChange={(e) => setQuickText(e.target.value)}
            />
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => {
                  setShowQuickBox(false);
                  onOpenLully();
                }}
                className="inline-flex min-h-[38px] items-center gap-1 rounded-xl px-2.5 text-xs font-bold text-[var(--accent-mid)] transition hover:bg-[var(--accent-soft)]"
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>Abrir chat completo</span>
              </button>

              <button
                type="submit"
                id="btn-lully-quick-send"
                disabled={!quickText.trim()}
                className="btn-primary !min-h-[38px] inline-flex items-center gap-1.5 rounded-xl px-4 py-1.5 text-xs font-bold"
              >
                <Send className="h-3.5 w-3.5" />
                <span>Perguntar</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Lully fixa no cantinho direito (sem atrapalhar textos e botões) */}
      <div className="animate-lully-enter relative flex flex-col items-end">
        {/* Balãozinho clicável flutuante */}
        {message && !showQuickBox && !isGuideActive && (
          <button
            type="button"
            id="btn-lully-bubble"
            onClick={handleOpenQuickBox}
            className="pointer-events-auto animate-bubble-float relative mb-2 mr-1 whitespace-nowrap rounded-2xl border border-[var(--accent-border-strong)] bg-white/95 px-3 py-1.5 text-[11px] font-bold text-[var(--accent-deep)] shadow-[0_6px_18px_-4px_rgba(236,72,153,0.3)] transition hover:scale-105 active:scale-95"
          >
            {message}
            <span
              aria-hidden="true"
              className="absolute -bottom-1.5 right-5 h-2.5 w-2.5 rotate-45 border-b border-r border-[var(--accent-border-strong)] bg-white"
            />
          </button>
        )}

        {/* Fonte de coraçõezinhos ao tocar / fazer carinho */}
        {jumpKey > 0 && (
          <div
            key={jumpKey}
            aria-hidden="true"
            className="pointer-events-none absolute -top-2 right-6 flex items-center justify-center"
          >
            {[
              { symbol: '💖', x: '-30px', rot: '-20deg' },
              { symbol: '✨', x: '-12px', rot: '-8deg' },
              { symbol: '🌸', x: '2px', rot: '6deg' },
              { symbol: '💕', x: '18px', rot: '18deg' },
              { symbol: '🎀', x: '30px', rot: '25deg' },
            ].map((h, idx) => (
              <span
                key={idx}
                className="animate-confetti-rise absolute text-sm select-none"
                style={
                  {
                    '--burst-x': h.x,
                    '--burst-rot': h.rot,
                    animationDelay: `${idx * 45}ms`,
                  } as React.CSSProperties
                }
              >
                {h.symbol}
              </span>
            ))}
          </div>
        )}

        {/* Botão da Lully no canto com aura pulsante e estrelinhas */}
        <button
          type="button"
          id="btn-open-lully"
          onClick={handleOpenQuickBox}
          aria-label="Abrir caixinha de ajuda da Lully"
          title="Conversar com a Lully"
          className="pointer-events-auto relative flex h-16 w-16 cursor-pointer items-center justify-center rounded-full select-none transition active:scale-90 focus:outline-none"
        >
          {/* Aura pastel pulsante */}
          <span
            aria-hidden="true"
            className="animate-aura-pulse absolute inset-1 rounded-full bg-[var(--accent-border-strong)] blur-xs"
          />
          <span
            aria-hidden="true"
            className="absolute inset-1.5 rounded-full border border-[var(--accent-border-strong)] bg-white/85 shadow-[0_6px_18px_-4px_rgba(236,72,153,0.3)] backdrop-blur-sm"
          />

          {/* Estrelinhas piscando ao redor */}
          <span
            aria-hidden="true"
            className="animate-twinkle absolute -left-0.5 top-1 text-[11px] text-[var(--accent)]"
          >
            ✦
          </span>
          <span
            aria-hidden="true"
            className="animate-twinkle absolute -right-0.5 bottom-2 text-[10px] text-[var(--accent-mid)]"
            style={{ animationDelay: '0.9s' }}
          >
            ✦
          </span>

          <img
            src="/mascot.png"
            alt=""
            className={`relative z-10 h-13 w-13 object-contain drop-shadow-[0_3px_6px_rgba(236,72,153,0.28)] ${
              isJumping
                ? 'animate-bunny-jump'
                : message || isGuideActive
                  ? 'animate-bunny-call'
                  : 'animate-bunny-alive'
            }`}
          />
        </button>
      </div>
    </div>
  );
}
