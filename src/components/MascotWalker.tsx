import { useEffect, useRef, useState } from 'react';

const CUTE_MESSAGES = [
  'Você consegue! 💖',
  'ABNT tá facinho ✨',
  'Bebe água 🌸',
  'Vai arrasar! 📚',
  'Tô torcendo por você 💕',
  'Falta pouco! 🎀',
];

export function MascotWalker() {
  const [posX, setPosX] = useState(14);
  const [facingRight, setFacingRight] = useState(true);
  const [isWalking, setIsWalking] = useState(true);
  const [jumpKey, setJumpKey] = useState(0);
  const [message, setMessage] = useState<string | null>(null);
  const msgTimerRef = useRef<number | null>(null);
  const posRef = useRef(14);

  // Ciclo autônomo: caminha pela barra inferior -> descansa -> caminha de novo
  useEffect(() => {
    let cancelled = false;
    let timerId: number;

    function scheduleNextMove(delayMs: number) {
      timerId = window.setTimeout(() => {
        if (cancelled) return;
        const current = posRef.current;
        // Escolhe um novo ponto entre 8% e 78% da largura
        let next = 8 + Math.round(Math.random() * 70);
        if (Math.abs(next - current) < 18) {
          next = current > 45 ? 12 : 74;
        }
        setFacingRight(next >= current);
        setIsWalking(true);
        posRef.current = next;
        setPosX(next);

        // Para de andar após o deslocamento (~3.4s) e descansa
        window.setTimeout(() => {
          if (cancelled) return;
          setIsWalking(false);

          // Ocasionalmente mostra um balãozinho fofo ao parar
          if (Math.random() < 0.35) {
            const pick =
              CUTE_MESSAGES[Math.floor(Math.random() * CUTE_MESSAGES.length)];
            setMessage(pick);
            if (msgTimerRef.current !== null) {
              window.clearTimeout(msgTimerRef.current);
            }
            msgTimerRef.current = window.setTimeout(() => {
              setMessage(null);
            }, 3200);
          }

          scheduleNextMove(2600 + Math.random() * 2200);
        }, 3400);
      }, delayMs);
    }

    scheduleNextMove(1200);

    return () => {
      cancelled = true;
      window.clearTimeout(timerId);
      if (msgTimerRef.current !== null) {
        window.clearTimeout(msgTimerRef.current);
      }
    };
  }, []);

  function handleTapMascot() {
    setJumpKey((k) => k + 1);
    const pick =
      CUTE_MESSAGES[Math.floor(Math.random() * CUTE_MESSAGES.length)];
    setMessage(pick);
    if (msgTimerRef.current !== null) {
      window.clearTimeout(msgTimerRef.current);
    }
    msgTimerRef.current = window.setTimeout(() => {
      setMessage(null);
    }, 3200);
  }

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-x-0 bottom-[78px] z-30 mx-auto max-w-2xl"
    >
      <div
        className="relative h-16 w-full"
      >
        <div
          style={{
            left: `${posX}%`,
            transition: 'left 3.4s linear',
          }}
          className="absolute bottom-0 flex flex-col items-center"
        >
          {/* Balãozinho fofo de fala */}
          {message && (
            <div className="animate-celebrate mb-1 whitespace-nowrap rounded-2xl border border-[var(--accent-border-strong)] bg-white/95 px-2.5 py-1 text-[11px] font-bold text-[var(--accent-deep)] shadow-md">
              {message}
            </div>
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
            tabIndex={-1}
            onClick={handleTapMascot}
            aria-label="Mascote Formatta"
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
