import { Heart, Send, Sparkles, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

const CALLOUT_MESSAGES = [
  'Oi! Precisa de ajuda? Toque aqui 💬',
  'Quer ajuda pra escrever? ✨',
  'Posso revisar seu texto! 💖',
  'Dúvida na ABNT? Pergunte! 📚',
  'Tô aqui se precisar de ajuda 💕',
];

const QUICK_CHIPS = [
  { label: '✨ Melhorar texto', prompt: 'Como posso deixar minha introdução mais formal e acadêmica?' },
  { label: '📚 Citar na ABNT', prompt: 'Como faço uma citação direta e indireta nas normas ABNT?' },
  { label: '💡 Ideias pra começar', prompt: 'Me dê ideias de tópicos para escrever neste trabalho.' },
];

interface MascotWalkerProps {
  onOpenLully: (initialPrompt?: string) => void;
}

export function MascotWalker({ onOpenLully }: MascotWalkerProps) {
  const [posX, setPosX] = useState(14);
  const [facingRight, setFacingRight] = useState(true);
  const [isWalking, setIsWalking] = useState(true);
  const [jumpKey, setJumpKey] = useState(0);
  const [message, setMessage] = useState<string | null>(null);
  const [showQuickBox, setShowQuickBox] = useState(false);
  const [quickText, setQuickText] = useState('');
  const msgTimerRef = useRef<number | null>(null);
  const posRef = useRef(14);
  const quickBoxOpenRef = useRef(false);

  useEffect(() => {
    quickBoxOpenRef.current = showQuickBox;
  }, [showQuickBox]);

  // Mostra um chamado inicial simpático logo após abrir o app
  useEffect(() => {
    const initialTimer = window.setTimeout(() => {
      if (!quickBoxOpenRef.current) {
        setMessage(CALLOUT_MESSAGES[0]);
      }
    }, 1800);
    return () => window.clearTimeout(initialTimer);
  }, []);

  // Ciclo autônomo: caminha pela barra inferior -> descansa e chama -> caminha de novo
  useEffect(() => {
    let cancelled = false;
    let timerId: number;

    function scheduleNextMove(delayMs: number) {
      timerId = window.setTimeout(() => {
        if (cancelled) return;
        if (quickBoxOpenRef.current) {
          scheduleNextMove(2000);
          return;
        }

        const current = posRef.current;
        let next = 8 + Math.round(Math.random() * 70);
        if (Math.abs(next - current) < 18) {
          next = current > 45 ? 12 : 74;
        }
        setFacingRight(next >= current);
        setIsWalking(true);
        posRef.current = next;
        setPosX(next);

        window.setTimeout(() => {
          if (cancelled) return;
          setIsWalking(false);

          if (!quickBoxOpenRef.current && Math.random() < 0.65) {
            const pick =
              CALLOUT_MESSAGES[
                Math.floor(Math.random() * CALLOUT_MESSAGES.length)
              ];
            setMessage(pick);
            if (msgTimerRef.current !== null) {
              window.clearTimeout(msgTimerRef.current);
            }
            msgTimerRef.current = window.setTimeout(() => {
              setMessage(null);
            }, 4500);
          }

          scheduleNextMove(2800 + Math.random() * 2200);
        }, 3400);
      }, delayMs);
    }

    scheduleNextMove(1500);

    return () => {
      cancelled = true;
      window.clearTimeout(timerId);
      if (msgTimerRef.current !== null) {
        window.clearTimeout(msgTimerRef.current);
      }
    };
  }, []);

  function handleOpenQuickBox() {
    setJumpKey((k) => k + 1);
    setMessage(null);
    setShowQuickBox((prev) => !prev);
  }

  function handlePetLully() {
    setJumpKey((k) => k + 1);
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
    <div className="pointer-events-none fixed inset-x-0 bottom-[78px] z-30 mx-auto max-w-2xl">
      {/* Caixinha de texto rápida ao clicar no balão ou na Lully */}
      {showQuickBox && (
        <div className="pointer-events-auto mx-4 mb-2 animate-msg-in rounded-3xl border-2 border-[var(--accent-border-strong)] bg-white/95 p-4 shadow-[0_14px_34px_-8px_rgba(236,72,153,0.28)] backdrop-blur-md">
          <div className="mb-2.5 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <img
                src="/mascot.png"
                alt="Lully"
                className="h-8 w-8 animate-bunny-idle rounded-2xl bg-[var(--accent-soft)] p-0.5 object-contain"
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
                onClick={handlePetLully}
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

          {/* Atalhos fofinhos de 1 toque */}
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

      {/* Trilha da Lully andando */}
      <div className="relative h-16 w-full">
        <div
          style={{
            left: `${posX}%`,
            transition: 'left 3.4s linear',
          }}
          className="absolute bottom-0 flex flex-col items-center"
        >
          {/* Balãozinho clicável flutuante chamando o usuário */}
          {message && !showQuickBox && (
            <button
              type="button"
              id="btn-lully-bubble"
              onClick={handleOpenQuickBox}
              className="pointer-events-auto animate-bubble-float relative mb-1.5 whitespace-nowrap rounded-2xl border border-[var(--accent-border-strong)] bg-white/95 px-3 py-1.5 text-[11px] font-bold text-[var(--accent-deep)] shadow-[0_6px_16px_-4px_rgba(236,72,153,0.28)] transition hover:scale-105 active:scale-95"
            >
              {message}
              <span
                aria-hidden="true"
                className="absolute -bottom-1.5 left-1/2 h-2.5 w-2.5 -translate-x-1/2 rotate-45 border-b border-r border-[var(--accent-border-strong)] bg-white"
              />
            </button>
          )}

          {/* Explosão de coraçõezinhos ao tocar / fazer carinho */}
          {jumpKey > 0 && (
            <div
              key={jumpKey}
              aria-hidden="true"
              className="pointer-events-none absolute -top-3 flex items-center justify-center"
            >
              {[
                { symbol: '💖', x: '-22px', rot: '-18deg' },
                { symbol: '✨', x: '0px', rot: '0deg' },
                { symbol: '💕', x: '22px', rot: '18deg' },
              ].map((h, idx) => (
                <span
                  key={idx}
                  className="animate-confetti-rise absolute text-sm select-none"
                  style={
                    {
                      '--burst-x': h.x,
                      '--burst-rot': h.rot,
                      animationDelay: `${idx * 40}ms`,
                    } as React.CSSProperties
                  }
                >
                  {h.symbol}
                </span>
              ))}
            </div>
          )}

          {/* Coelhinha andando/pulando/abanando */}
          <button
            type="button"
            id="btn-open-lully"
            onClick={handleOpenQuickBox}
            aria-label="Abrir caixinha de ajuda da Lully"
            title="Conversar com a Lully"
            className="pointer-events-auto cursor-pointer select-none transition active:scale-90 focus:outline-none"
          >
            <div
              style={{
                transform: facingRight ? 'scaleX(1)' : 'scaleX(-1)',
                transition: 'transform 220ms ease',
              }}
            >
              <img
                src="/mascot.png"
                alt=""
                className={`h-14 w-14 object-contain drop-shadow-[0_4px_10px_rgba(236,72,153,0.32)] ${
                  jumpKey > 0 && !isWalking
                    ? 'animate-bunny-jump'
                    : isWalking
                      ? 'animate-bunny-hop'
                      : message
                        ? 'animate-bunny-wiggle'
                        : 'animate-bunny-idle'
                }`}
              />
            </div>
          </button>
        </div>
      </div>
    </div>
  );
}
