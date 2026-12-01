import { useRef } from 'react';
import { Crown, PartyPopper, RotateCcw, Sparkles, X } from 'lucide-react';
import type { DrawPhase, DrawRecord, Participant, PrizeItem } from '../types/lottery';
import type { FestiveThemeConfig } from '../three/festiveThemes';

interface WinnerOverlayProps {
  phase: DrawPhase;
  chargeProgress: number;
  remainingSeconds: number;
  rollingCandidate: Participant | null;
  activePrize: PrizeItem | null;
  latestWinners: DrawRecord[];
  theme: FestiveThemeConfig;
  onDismiss: () => void;
  onDrawAgain: () => void;
  onLaunchFirework: () => void;
  canDrawMore: boolean;
}

export function WinnerOverlay({
  phase,
  chargeProgress,
  remainingSeconds,
  rollingCandidate,
  activePrize,
  latestWinners,
  theme,
  onDismiss,
  onDrawAgain,
  onLaunchFirework,
  canDrawMore,
}: WinnerOverlayProps) {
  const tiltRef = useRef<HTMLDivElement>(null);
  const glareRef = useRef<HTMLDivElement>(null);

  if (phase === 'idle') return null;

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const card = tiltRef.current;
    if (!card) return;
    const rect = card.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    const rx = (0.5 - py) * 10;
    const ry = (px - 0.5) * 12;

    card.style.transform = `perspective(1100px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg) translateZ(0)`;
    if (glareRef.current) {
      glareRef.current.style.opacity = '1';
      glareRef.current.style.background = `radial-gradient(circle 280px at ${(px * 100).toFixed(1)}% ${(py * 100).toFixed(1)}%, rgba(255, 240, 190, 0.22), rgba(251, 191, 36, 0.08) 42%, transparent 72%)`;
    }
  };

  const handleMouseLeave = () => {
    const card = tiltRef.current;
    if (card) {
      card.style.transform = 'perspective(1100px) rotateX(0deg) rotateY(0deg) translateZ(0)';
    }
    if (glareRef.current) {
      glareRef.current.style.opacity = '0';
    }
  };

  // During 10s+ 蓄力 -> 极速抽取 -> 鸿运锁定 (stays cleanly at top so 3D sphere & names remain unobstructed)
  if (phase === 'charging' || phase === 'drawing' || phase === 'climax') {
    const pct = Math.round(chargeProgress * 100);
    const stageLabel =
      phase === 'charging'
        ? '星坛蓄力'
        : chargeProgress > 0.84
        ? '鸿运锁定'
        : '极速抽取';

    return (
      <div className="pointer-events-none fixed inset-x-0 top-14 z-20 flex flex-col items-center px-4">
        <div
          className="relative overflow-hidden p-[1px] rounded-2xl shadow-2xl"
          style={{ boxShadow: `0 12px 36px rgba(0,0,0,0.55), 0 0 24px ${theme.uiAccentSoft}` }}
        >
          <div
            className="animate-conic-spin pointer-events-none absolute top-1/2 left-1/2 w-[220%] h-[220%]"
            style={{
              background: `conic-gradient(from 0deg, transparent 0deg 220deg, ${theme.metalPrimaryHex} 280deg, ${theme.coreInnerHex} 320deg, transparent 360deg)`,
            }}
          />
          <div
            className="relative px-7 py-3.5 rounded-[15px] text-center"
            style={{ backgroundColor: 'rgba(18, 3, 7, 0.92)' }}
          >
            <div className="flex items-center justify-center gap-2.5 text-xs text-white/80 tracking-wide">
              <span style={{ color: theme.uiTextAccent }} className="font-semibold">
                {stageLabel}
              </span>
              <span aria-hidden="true">·</span>
              <span>{activePrize?.tierLabel}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-nums">{remainingSeconds.toFixed(1)}s</span>
            </div>

            <div className="mt-1.5 font-display text-2xl sm:text-3xl font-bold tracking-tight text-white min-w-[240px]">
              {rollingCandidate ? (
                <span>
                  {rollingCandidate.name}
                  <span className="ml-2.5 text-base font-mono-nums font-medium text-amber-200/80">
                    {rollingCandidate.code}
                  </span>
                </span>
              ) : (
                '瑞气聚能中…'
              )}
            </div>

            <div className="mt-2.5 h-1 w-60 sm:w-72 mx-auto rounded-full bg-white/12 overflow-hidden">
              <div
                className="h-full transition-all duration-75"
                style={{
                  width: `${pct}%`,
                  background: `linear-gradient(90deg, ${theme.uiAccent}, ${theme.metalPrimaryHex}, ${theme.coreInnerHex})`,
                }}
              />
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Revealed Winner Showcase: Vertically & Horizontally Centered Kinetic Holographic Card
  if (phase === 'revealed' && latestWinners.length > 0) {
    const first = latestWinners[0];
    const isBatch = latestWinners.length > 1;

    return (
      <div className="pointer-events-none fixed inset-0 z-20 flex items-center justify-center px-4 pb-12">
        <div
          ref={tiltRef}
          onMouseMove={handleMouseMove}
          onMouseLeave={handleMouseLeave}
          className="pointer-events-auto animate-winner-enter relative w-full max-w-[560px] transition-transform duration-200 ease-out"
          style={{ transformStyle: 'preserve-3d' }}
        >
          {/* Ambient Multi-Layer Outer Aura Glow */}
          <div
            className="pointer-events-none absolute -inset-3 rounded-[32px] opacity-55 blur-2xl"
            style={{
              background: `radial-gradient(circle at 50% 35%, ${theme.metalPrimaryHex}55, ${theme.uiAccent}35 55%, transparent 78%)`,
            }}
          />

          {/* Kinetic Rotating Electric Gold-Crimson Border Shell */}
          <div className="relative overflow-hidden rounded-[26px] p-[1.5px] shadow-[0_28px_80px_rgba(0,0,0,0.78)]">
            <div
              className="animate-conic-spin pointer-events-none absolute top-1/2 left-1/2 w-[220%] h-[220%]"
              style={{
                background: `conic-gradient(from 0deg, transparent 0deg 170deg, ${theme.uiAccent} 230deg, ${theme.metalPrimaryHex} 290deg, ${theme.coreInnerHex} 325deg, transparent 360deg)`,
              }}
            />

            {/* Inner Luxury Dark Obsidian-Crimson Surface */}
            <div
              className="relative overflow-hidden rounded-[24.5px]"
              style={{
                background:
                  'linear-gradient(180deg, #1A040A 0%, #110206 52%, #0C0205 100%)',
              }}
            >
              {/* Pointer-tracking Holo Glare Spotlight */}
              <div
                ref={glareRef}
                className="pointer-events-none absolute inset-0 z-20 opacity-0 transition-opacity duration-300"
              />

              {/* Top React-Bits-Pro Inspired Kinetic Dot-Matrix Hero Banner */}
              <div
                className="relative h-28 sm:h-32 overflow-hidden border-b border-white/10 flex flex-col items-center justify-center px-6"
                style={{
                  background: `radial-gradient(ellipse 85% 95% at 50% 15%, ${theme.skyAuraHex}85, #140308 78%)`,
                }}
              >
                {/* Animated Halftone Dot-Matrix Texture */}
                <div
                  className="animate-matrix-drift pointer-events-none absolute inset-0 opacity-45"
                  style={{
                    backgroundImage: `radial-gradient(${theme.metalPrimaryHex}55 1px, transparent 1px), radial-gradient(${theme.uiAccent}45 1px, transparent 1px)`,
                    backgroundSize: '18px 18px, 26px 26px',
                    backgroundPosition: '0 0, 9px 9px',
                  }}
                />

                {/* Sweeping Diagonal Holographic Sheen */}
                <div
                  className="animate-glare-sweep pointer-events-none absolute inset-y-0 w-1/3 opacity-35"
                  style={{
                    background:
                      'linear-gradient(90deg, transparent 0%, rgba(255, 244, 200, 0.45) 50%, transparent 100%)',
                  }}
                />

                {/* Subtle Radial Frame Rings inside Banner */}
                <div
                  className="pointer-events-none absolute w-64 h-64 rounded-full border border-amber-300/12"
                  style={{ boxShadow: `inset 0 0 32px ${theme.metalPrimaryHex}18` }}
                />

                {/* Close Button */}
                <button
                  onClick={onDismiss}
                  aria-label="关闭中奖展示"
                  className="absolute right-3.5 top-3.5 z-30 p-2 rounded-full border border-white/10 bg-black/35 text-white/65 hover:text-white hover:bg-white/12 transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>

                {/* Metallic Pro-Style Emblem Pill */}
                <div
                  className="relative z-10 inline-flex items-center gap-2 px-4 py-1.5 rounded-full border shadow-lg"
                  style={{
                    background:
                      'linear-gradient(180deg, rgba(44, 9, 16, 0.94) 0%, rgba(20, 4, 8, 0.96) 100%)',
                    borderColor: theme.uiBorderAccent,
                    boxShadow: `0 0 24px ${theme.metalPrimaryHex}38, inset 0 1px 0 rgba(255,255,255,0.2)`,
                  }}
                >
                  <Crown className="w-4 h-4" style={{ color: theme.metalPrimaryHex }} />
                  <span className="font-display text-xs sm:text-sm font-bold tracking-wider text-white">
                    {first.tierLabel}
                  </span>
                  <span
                    className="px-2 py-0.5 rounded-full text-[10px] font-bold tracking-widest uppercase"
                    style={{
                      background: `linear-gradient(135deg, ${theme.coreInnerHex}, ${theme.metalPrimaryHex})`,
                      color: '#260308',
                    }}
                  >
                    HONOR
                  </span>
                </div>

                <p className="relative z-10 mt-2 text-xs text-amber-100/75 tracking-widest">
                  {theme.greeting}
                </p>
              </div>

              {/* Card Main Content Area */}
              <div className="relative z-10 px-6 sm:px-8 pt-6 pb-7 text-center">
                <div className="text-xs font-medium tracking-wider uppercase text-white/55">
                  {first.prizeName}
                </div>

                {!isBatch ? (
                  <div className="mt-3">
                    {/* Foil Metallic Winner Name */}
                    <div
                      className="relative inline-block font-display text-5xl sm:text-6xl font-black tracking-tight bg-clip-text text-transparent select-text"
                      style={{
                        backgroundImage: `linear-gradient(180deg, #FFFFFF 0%, ${theme.coreInnerHex} 52%, ${theme.metalPrimaryHex} 100%)`,
                        filter: `drop-shadow(0 6px 24px ${theme.metalPrimaryHex}45)`,
                      }}
                    >
                      {first.winner.name}
                    </div>

                    {/* Ticket / Identity Spec Strip (Inspired by React Bits Pro Code Card) */}
                    <div
                      className="mt-5 mx-auto max-w-md rounded-xl border border-white/10 px-4 py-3 flex items-center justify-between gap-3 text-xs sm:text-sm"
                      style={{
                        background:
                          'linear-gradient(180deg, rgba(255,255,255,0.04) 0%, rgba(255,255,255,0.015) 100%)',
                      }}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="text-white/45 shrink-0">幸运编号</span>
                        <span
                          className="font-mono-nums font-bold tracking-wider"
                          style={{ color: theme.uiTextAccent }}
                        >
                          {first.winner.code}
                        </span>
                      </div>

                      {first.winner.department && (
                        <>
                          <span className="h-3.5 w-px bg-white/12 shrink-0" aria-hidden="true" />
                          <div className="flex items-center gap-2 min-w-0 truncate">
                            <span className="text-white/45 shrink-0">所属部门</span>
                            <span className="text-white/90 font-medium truncate">
                              {first.winner.department}
                            </span>
                          </div>
                        </>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="mt-4 grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                    {latestWinners.map((rec, idx) => (
                      <div
                        key={rec.id}
                        className="relative overflow-hidden rounded-xl border border-amber-300/25 px-3 py-3 text-center transition-transform duration-200 hover:-translate-y-0.5"
                        style={{
                          background:
                            'linear-gradient(180deg, rgba(255,255,255,0.06) 0%, rgba(255,255,255,0.02) 100%)',
                          animationDelay: `${idx * 60}ms`,
                        }}
                      >
                        <div
                          className="absolute inset-x-0 top-0 h-[1.5px]"
                          style={{
                            background: `linear-gradient(90deg, transparent, ${theme.metalPrimaryHex}, transparent)`,
                          }}
                        />
                        <div className="font-display text-base font-bold text-white truncate">
                          {rec.winner.name}
                        </div>
                        <div
                          className="font-mono-nums text-xs mt-1 font-semibold"
                          style={{ color: theme.uiTextAccent }}
                        >
                          {rec.winner.code}
                        </div>
                        {rec.winner.department && (
                          <div className="text-[10px] text-white/50 truncate mt-0.5">
                            {rec.winner.department}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}

                {/* Kinetic Action Buttons */}
                <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                  <button
                    onClick={onLaunchFirework}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-medium border border-white/15 bg-white/[0.06] text-white hover:bg-white/[0.12] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <PartyPopper className="w-4 h-4" style={{ color: theme.uiTextAccent }} />
                    <span>再放一发礼花</span>
                  </button>

                  {canDrawMore && (
                    <button
                      onClick={onDrawAgain}
                      className="relative overflow-hidden inline-flex items-center gap-2 px-6 py-2.5 rounded-xl text-xs sm:text-sm font-bold whitespace-nowrap shrink-0 cursor-pointer transition-transform active:scale-95"
                      style={{
                        background: `linear-gradient(135deg, ${theme.coreInnerHex} 0%, ${theme.metalPrimaryHex} 55%, ${theme.metalSecondaryHex} 100%)`,
                        color: '#2A0408',
                        boxShadow: `0 6px 24px ${theme.metalPrimaryHex}55`,
                      }}
                    >
                      <span
                        className="animate-glare-sweep pointer-events-none absolute inset-y-0 w-1/2 opacity-50"
                        style={{
                          background:
                            'linear-gradient(90deg, transparent, rgba(255,255,255,0.7), transparent)',
                        }}
                      />
                      <Sparkles className="relative z-10 w-4 h-4" />
                      <span className="relative z-10">继续抽奖</span>
                    </button>
                  )}

                  <button
                    onClick={onDismiss}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-medium border border-white/12 bg-transparent text-white/75 hover:text-white hover:bg-white/[0.06] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>返回舞台</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return null;
}
