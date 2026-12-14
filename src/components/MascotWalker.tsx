import { Heart, Send, Sparkles, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

const CALLOUT_MESSAGES = [
  'Oi! Precisa de ajuda? Toque aqui 💬',
  'Quer ajuda pra escrever? ✨',
  'Posso revisar seu texto! 💖',
  'Dúvida na ABNT? Me chama! 📚',
  'Tô aqui se precisar de ajuda 💕',
];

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
  onOpenLully: (initialPrompt?: string) => void;
}

export function MascotWalker({ onOpenLully }: MascotWalkerProps) {
  const [jumpKey, setJumpKey] = useState(0);
  const [isJumping, setIsJumping] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [showQuickBox, setShowQuickBox] = useState(false);
  const [quickText, setQuickText] = useState('');
  const msgTimerRef = useRef<number | null>(null);
  const jumpTimerRef = useRef<number | null>(null);
  const quickBoxOpenRef = useRef(false);

  useEffect(() => {
    quickBoxOpenRef.current = showQuickBox;
  }, [showQuickBox]);

  // Chamado inicial e lembretes periódicos gentis no cantinho direito
  useEffect(() => {
    const initialTimer = window.setTimeout(() => {
      if (!quickBoxOpenRef.current) {
        setMessage(CALLOUT_MESSAGES[0]);
        msgTimerRef.current = window.setTimeout(() => {
          setMessage(null);
        }, 5000);
      }
    }, 1800);

    const intervalId = window.setInterval(() => {
      if (quickBoxOpenRef.current) return;
      if (Math.random() < 0.7) {
        const pick =
          CALLOUT_MESSAGES[Math.floor(Math.random() * CALLOUT_MESSAGES.length)];
        setMessage(pick);
        if (msgTimerRef.current !== null) {
          window.clearTimeout(msgTimerRef.current);
        }
        msgTimerRef.current = window.setTimeout(() => {
          setMessage(null);
        }, 4800);
      }
    }, 11000);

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
  }, []);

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
                  Oi! Como posso te ajudar? 💖
                </p>
                <p className="text-[10px] text-[#6B7280]">
                  Digite abaixo ou escolha uma opção rápida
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
              className="input-abnt !min-h-[68px] resize-none !rounded-2xl !bg-[var(--canvas-bg)] !py-2.5 text-sm"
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
      <div className="relative flex flex-col items-end">
        {/* Balãozinho clicável flutuante */}
        {message && !showQuickBox && (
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
                : message
                  ? 'animate-bunny-call'
                  : 'animate-bunny-alive'
            }`}
          />
        </button>
      </div>
    </div>
  );
}
