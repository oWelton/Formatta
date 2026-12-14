import type { CSSProperties } from 'react';

interface FloatingParticle {
  id: number;
  symbol: '♥' | '✦' | '✿' | '♡';
  left: string;
  size: string;
  duration: string;
  delay: string;
  sway: string;
  opacity: number;
}

const PARTICLES: FloatingParticle[] = [
  { id: 1, symbol: '♥', left: '5%', size: '18px', duration: '12s', delay: '-1s', sway: '22px', opacity: 0.48 },
  { id: 2, symbol: '✦', left: '14%', size: '15px', duration: '15s', delay: '-6s', sway: '-18px', opacity: 0.42 },
  { id: 3, symbol: '♥', left: '24%', size: '24px', duration: '17s', delay: '-4s', sway: '24px', opacity: 0.36 },
  { id: 4, symbol: '✿', left: '34%', size: '20px', duration: '14s', delay: '-9s', sway: '-20px', opacity: 0.4 },
  { id: 5, symbol: '♡', left: '45%', size: '20px', duration: '13s', delay: '-2s', sway: '16px', opacity: 0.45 },
  { id: 6, symbol: '✦', left: '56%', size: '16px', duration: '16s', delay: '-11s', sway: '-18px', opacity: 0.4 },
  { id: 7, symbol: '♥', left: '66%', size: '22px', duration: '14s', delay: '-5s', sway: '22px', opacity: 0.38 },
  { id: 8, symbol: '✿', left: '76%', size: '18px', duration: '16s', delay: '-8s', sway: '-16px', opacity: 0.42 },
  { id: 9, symbol: '♥', left: '86%', size: '20px', duration: '12s', delay: '-0.5s', sway: '15px', opacity: 0.48 },
  { id: 10, symbol: '♡', left: '93%', size: '17px', duration: '15s', delay: '-7s', sway: '-14px', opacity: 0.42 },
  { id: 11, symbol: '♥', left: '20%', size: '15px', duration: '11s', delay: '-7.5s', sway: '14px', opacity: 0.44 },
  { id: 12, symbol: '✦', left: '70%', size: '14px', duration: '13s', delay: '-3.5s', sway: '-16px', opacity: 0.4 },
];

export function CuteBackground() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
    >
      {/* Orbes pastel visíveis que respiram e se movem no fundo */}
      <div
        className="animate-orb absolute -left-20 -top-16 h-80 w-80 rounded-full opacity-30 blur-3xl"
        style={{ backgroundColor: 'var(--accent)' }}
      />
      <div
        className="animate-orb absolute -right-20 top-1/3 h-80 w-80 rounded-full opacity-25 blur-3xl"
        style={{
          backgroundColor: 'var(--accent)',
          animationDelay: '-4s',
        }}
      />
      <div
        className="animate-orb absolute -bottom-20 left-1/4 h-72 w-72 rounded-full opacity-35 blur-3xl"
        style={{
          backgroundColor: 'var(--accent-border-strong)',
          animationDelay: '-8s',
        }}
      />

      {/* Coraçõezinhos, estrelinhas e florzinhas subindo */}
      {PARTICLES.map((p) => (
        <span
          key={p.id}
          className="animate-float-heart absolute top-0 select-none drop-shadow-[0_2px_6px_rgba(236,72,153,0.22)]"
          style={
            {
              left: p.left,
              fontSize: p.size,
              color: 'var(--accent)',
              '--float-duration': p.duration,
              '--float-delay': p.delay,
              '--sway': p.sway,
              '--particle-opacity': p.opacity,
            } as CSSProperties
          }
        >
          {p.symbol}
        </span>
      ))}
    </div>
  );
}
