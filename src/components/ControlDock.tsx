import { useEffect, useRef, useState } from 'react';
import { ChevronDown, History, Palette, Trophy } from 'lucide-react';
import { FESTIVE_THEMES } from '../three/festiveThemes';
import type {
  DrawMode,
  DrawPhase,
  FestiveThemeId,
  PrizeItem,
} from '../types/lottery';

interface ControlDockProps {
  drawMode: DrawMode;
  onSelectMode: (mode: DrawMode) => void;
  phase: DrawPhase;
  themeId: FestiveThemeId;
  onSelectTheme: (id: FestiveThemeId) => void;
  prizes: PrizeItem[];
  selectedPrizeId: string;
  onSelectPrize: (id: string) => void;
  batchSize: 1 | 5;
  onToggleBatchSize: (size: 1 | 5) => void;
  onStartDraw: () => void;
  onOpenModal: (tab: 'prizes' | 'participants' | 'history') => void;
  eligibleCount: number;
}

const MODE_OPTIONS: { id: DrawMode; label: string }[] = [
  { id: 'sphere', label: '星球点名' },
  { id: 'wheel', label: '命运转盘' },
  { id: 'blindbox', label: '惊喜盲盒' },
];

type PopoverMenu = 'prize' | 'theme' | null;

export function ControlDock({
  drawMode,
  onSelectMode,
  phase,
  themeId,
  onSelectTheme,
  prizes,
  selectedPrizeId,
  onSelectPrize,
  batchSize,
  onToggleBatchSize,
  onStartDraw,
  onOpenModal,
  eligibleCount,
}: ControlDockProps) {
  const [openMenu, setOpenMenu] = useState<PopoverMenu>(null);
  const dockRef = useRef<HTMLDivElement>(null);

  const theme = FESTIVE_THEMES[themeId];
  const activePrize = prizes.find((p) => p.id === selectedPrizeId) || prizes[0];
  const isDrawing = phase === 'charging' || phase === 'drawing' || phase === 'climax';
  const canDraw =
    !isDrawing &&
    Boolean(activePrize) &&
    activePrize.remainingCount > 0 &&
    eligibleCount > 0;

  useEffect(() => {
    const onPointerDown = (e: MouseEvent) => {
      if (dockRef.current && !dockRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
      }
    };
    window.addEventListener('mousedown', onPointerDown);
    return () => window.removeEventListener('mousedown', onPointerDown);
  }, []);

  const ctaLabel = isDrawing
    ? phase === 'charging'
      ? '星坛蓄力中…'
      : '鸿运抽取中…'
    : activePrize && activePrize.remainingCount <= 0
    ? '该奖已抽完'
    : eligibleCount <= 0
    ? '候选人为空'
    : '开始抽奖';

  return (
    <div
      ref={dockRef}
      className="pointer-events-none fixed bottom-4 inset-x-0 z-30 flex flex-col items-center px-4"
    >
      {/* Upward Popovers (Only shown when opened) */}
      {openMenu === 'prize' && (
        <div
          className="pointer-events-auto mb-3 w-full max-w-md rounded-2xl border border-white/15 p-3 shadow-2xl space-y-2"
          style={{ backgroundColor: theme.uiPanelBg }}
        >
          <div className="flex items-center justify-between px-1 pb-2 border-b border-white/10">
            <span className="text-xs font-medium text-white/75">选择抽取奖项与连抽模式</span>
            <div className="flex items-center gap-1 p-0.5 rounded-lg bg-white/8">
              <button
                onClick={() => onToggleBatchSize(1)}
                className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                  batchSize === 1 ? 'bg-white/20 text-white' : 'text-white/60 hover:text-white'
                }`}
              >
                单抽
              </button>
              <button
                onClick={() => onToggleBatchSize(5)}
                className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                  batchSize === 5 ? 'bg-white/20 text-white' : 'text-white/60 hover:text-white'
                }`}
              >
                五连抽
              </button>
            </div>
          </div>

          <div className="space-y-1 max-h-56 overflow-y-auto custom-scrollbar">
            {prizes.map((p) => {
              const selected = p.id === activePrize?.id;
              return (
                <button
                  key={p.id}
                  onClick={() => {
                    onSelectPrize(p.id);
                    setOpenMenu(null);
                  }}
                  className={`w-full flex items-center justify-between gap-3 px-3 py-2 rounded-lg text-xs transition-colors cursor-pointer ${
                    selected
                      ? 'bg-white/14 text-white'
                      : 'text-white/75 hover:bg-white/8 hover:text-white'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="w-2 h-2 rounded-sm shrink-0"
                      style={{ backgroundColor: p.accentHex }}
                    />
                    <span className="font-semibold shrink-0" style={{ color: theme.uiTextAccent }}>
                      {p.tierLabel}
                    </span>
                    <span className="truncate">{p.name}</span>
                  </div>
                  <span className="font-mono-nums text-white/60 shrink-0">
                    剩 {p.remainingCount}/{p.totalCount}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {openMenu === 'theme' && (
        <div
          className="pointer-events-auto mb-3 rounded-2xl border border-white/15 p-2 shadow-2xl flex flex-wrap items-center justify-center gap-1.5"
          style={{ backgroundColor: theme.uiPanelBg }}
        >
          {(Object.keys(FESTIVE_THEMES) as FestiveThemeId[]).map((id) => {
            const t = FESTIVE_THEMES[id];
            const active = id === themeId;
            return (
              <button
                key={id}
                onClick={() => {
                  onSelectTheme(id);
                  setOpenMenu(null);
                }}
                className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active ? 'bg-white/16 text-white' : 'text-white/70 hover:text-white hover:bg-white/8'
                }`}
              >
                <span
                  className="w-3 h-3 rounded-full border border-white/40 shrink-0"
                  style={{ backgroundColor: t.themeSwatchHex }}
                />
                <span>{t.name}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* Primary Centered Golden CTA Button (Hidden during Winner Reveal so modal stays clean) */}
      {phase !== 'revealed' && (
        <div className="pointer-events-auto flex flex-col items-center mb-3.5">
          <button
            onClick={() => {
              setOpenMenu(null);
              onStartDraw();
            }}
            disabled={!canDraw}
            className="px-11 py-3.5 rounded-full text-base font-bold tracking-wider transition-all duration-200 whitespace-nowrap cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed active:scale-95"
            style={{
              background: canDraw
                ? `linear-gradient(135deg, ${theme.coreInnerHex} 0%, ${theme.metalPrimaryHex} 55%, ${theme.metalSecondaryHex} 100%)`
                : 'rgba(255, 255, 255, 0.16)',
              color: canDraw ? theme.uiCtaText : '#FFFFFF',
              boxShadow: canDraw
                ? `0 0 32px ${theme.metalPrimaryHex}66, 0 8px 24px rgba(0, 0, 0, 0.45)`
                : 'none',
            }}
          >
            {ctaLabel}
          </button>

          <p className="mt-2 text-[11px] text-white/45 tracking-wide select-none whitespace-nowrap">
            空格 开始抽奖 · M 静音 · F 全屏 · R 复位视角
          </p>
        </div>
      )}

      {/* Sleek Bottom Mode & Action Navigation Bar */}
      <nav
        aria-label="抽奖模式与工具栏"
        className="pointer-events-auto inline-flex flex-wrap items-center justify-center gap-1 rounded-full border border-white/12 px-2 py-1.5 shadow-2xl max-w-full"
        style={{ backgroundColor: theme.uiPanelBg }}
      >
        {MODE_OPTIONS.map((mode) => {
          const active = drawMode === mode.id;
          return (
            <button
              key={mode.id}
              disabled={isDrawing}
              onClick={() => {
                setOpenMenu(null);
                onSelectMode(mode.id);
              }}
              className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 ${
                active
                  ? 'border'
                  : 'text-white/65 hover:text-white hover:bg-white/6 border border-transparent'
              }`}
              style={
                active
                  ? {
                      backgroundColor: theme.uiAccentSoft,
                      borderColor: theme.uiBorderAccent,
                      color: theme.uiTextAccent,
                    }
                  : undefined
              }
            >
              {mode.label}
            </button>
          );
        })}

        <span className="h-3.5 w-px bg-white/15 mx-1 hidden sm:inline-block" aria-hidden="true" />

        <button
          disabled={isDrawing}
          onClick={() => setOpenMenu(openMenu === 'prize' ? null : 'prize')}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium text-white/75 hover:text-white hover:bg-white/6 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
        >
          <Trophy className="w-3.5 h-3.5 shrink-0" style={{ color: theme.uiTextAccent }} />
          <span>{activePrize?.tierLabel ?? '奖项'}</span>
          <span className="font-mono-nums text-white/50">
            {activePrize?.remainingCount ?? 0}
          </span>
          {batchSize === 5 && (
            <span className="text-[11px]" style={{ color: theme.uiTextAccent }}>
              · 五连
            </span>
          )}
          <ChevronDown className="w-3 h-3 text-white/45" />
        </button>

        <button
          onClick={() => setOpenMenu(openMenu === 'theme' ? null : 'theme')}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium text-white/75 hover:text-white hover:bg-white/6 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <span
            className="w-2.5 h-2.5 rounded-full border border-white/45 shrink-0"
            style={{ backgroundColor: theme.themeSwatchHex }}
          />
          <Palette className="w-3.5 h-3.5 shrink-0 hidden sm:inline" style={{ color: theme.uiTextAccent }} />
          <span>{theme.name}</span>
        </button>

        <button
          onClick={() => {
            setOpenMenu(null);
            onOpenModal('history');
          }}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium text-white/75 hover:text-white hover:bg-white/6 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <History className="w-3.5 h-3.5 text-white/60" />
          <span>历史统计</span>
        </button>
      </nav>
    </div>
  );
}
