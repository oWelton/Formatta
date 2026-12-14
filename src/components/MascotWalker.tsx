import { Send, Sparkles, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

const CALLOUT_MESSAGES = [
  'Oi! Precisa de ajuda? Toque aqui 💬',
  'Quer ajuda pra escrever? ✨',
  'Posso revisar seu texto! 💖',
  'Dúvida na ABNT? Pergunte! 📚',
  'Tô aqui se precisar de ajuda 💕',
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
        // Pausa a caminhada enquanto o usuário está digitando na caixinha rápida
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
        <div className="pointer-events-auto mx-4 mb-2 animate-celebrate rounded-3xl border border-[var(--accent-border-strong)] bg-white/95 p-3.5 shadow-xl backdrop-blur-md">
          <div className="mb-2 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <img
                src="/mascot.png"
                alt="Lully"
                className="h-7 w-7 rounded-xl object-contain"
              />
              <span className="text-xs font-extrabold text-[var(--accent-deep)]">
                Oi! Como posso te ajudar? 💖
              </span>
            </div>
            <button
              type="button"
              onClick={() => setShowQuickBox(false)}
              aria-label="Fechar caixinha da Lully"
              className="flex h-8 w-8 items-center justify-center rounded-xl text-[#6B7280] hover:bg-[var(--accent-soft)]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <form onSubmit={handleQuickSubmit} className="space-y-2">
            <textarea
              id="input-lully-quick-ask"
              rows={2}
              autoFocus
              className="input-abnt !min-h-[64px] resize-none !py-2 text-sm"
              placeholder="Pergunte algo ou peça ajuda (ex: Melhore minha introdução...)"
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
                className="inline-flex min-h-[38px] items-center gap-1 rounded-xl px-2.5 text-xs font-bold text-[var(--accent-mid)] hover:bg-[var(--accent-soft)]"
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>Abrir chat completo</span>
              </button>

              <button
                type="submit"
                id="btn-lully-quick-send"
                disabled={!quickText.trim()}
                className="btn-primary !min-h-[38px] inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-bold"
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
          {/* Balãozinho clicável chamando o usuário */}
          {message && !showQuickBox && (
            <button
              type="button"
              id="btn-lully-bubble"
              onClick={handleOpenQuickBox}
              className="pointer-events-auto animate-celebrate relative mb-1.5 whitespace-nowrap rounded-2xl border border-[var(--accent-border-strong)] bg-white/95 px-3 py-1.5 text-[11px] font-bold text-[var(--accent-deep)] shadow-md transition hover:scale-105 active:scale-95"
            >
              {message}
              <span
                aria-hidden="true"
                className="absolute -bottom-1.5 left-1/2 h-2.5 w-2.5 -translate-x-1/2 rotate-45 border-b border-r border-[var(--accent-border-strong)] bg-white"
              />
            </button>
          )}

          {/* Coraçãozinho ao tocar */}
          {jumpKey > 0 && (
            <span
              key={jumpKey}
              className="animate-confetti-rise pointer-events-none absolute -top-2 text-base select-none"
            >
              💖
            </span>
          )}

          {/* Coelhinha andando/pulando */}
          <button
            type="button"
            id="btn-open-lully"
            onClick={handleOpenQuickBox}
            aria-label="Abrir caixinha de ajuda da Lully"
            title="Conversar com a Lully"
            className="pointer-events-auto cursor-pointer select-none focus:outline-none"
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
                className={`h-14 w-14 object-contain drop-shadow-[0_4px_8px_rgba(236,72,153,0.28)] ${
                  jumpKey > 0 && !isWalking
                    ? 'animate-bunny-jump'
                    : isWalking
                      ? 'animate-bunny-hop'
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
