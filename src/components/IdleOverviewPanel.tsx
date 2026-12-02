import { Award, Crown, Trophy } from 'lucide-react';
import type { FestiveThemeConfig } from '../three/festiveThemes';
import type { DrawPhase, DrawRecord, PrizeItem } from '../types/lottery';

interface IdleOverviewPanelProps {
  phase: DrawPhase;
  theme: FestiveThemeConfig;
  prizes: PrizeItem[];
  selectedPrizeId: string;
  onSelectPrize: (id: string) => void;
  history: DrawRecord[];
  onOpenModal: (tab: 'prizes' | 'participants' | 'history') => void;
  showPrizes: boolean;
  showWinners: boolean;
}

export function IdleOverviewPanel({
  phase,
  theme,
  prizes,
  selectedPrizeId,
  onSelectPrize,
  history,
  onOpenModal,
  showPrizes,
  showWinners,
}: IdleOverviewPanelProps) {
  if (!showPrizes && !showWinners) {
    return null;
  }

  const visible = phase === 'idle';

  return (
    <aside
      aria-label="奖项与中奖名单概览"
      className={`fixed top-16 left-5 z-20 w-[236px] sm:w-[284px] max-h-[calc(100vh-200px)] flex flex-col gap-2.5 transition-all duration-300 ${
        visible
          ? 'opacity-100 translate-y-0 pointer-events-auto'
          : 'opacity-0 -translate-y-2 pointer-events-none'
      }`}
    >
      {/* 1. 奖项列表 (可点击切换当前抽取奖项) */}
      {showPrizes && (
        <section
          className="rounded-2xl border border-white/12 p-3 shadow-xl flex flex-col min-h-0"
          style={{ backgroundColor: theme.uiPanelBg }}
        >
          <div className="flex items-center justify-between gap-2 pb-2 mb-2 border-b border-white/10">
            <div className="flex items-center gap-1.5">
              <Trophy className="w-3.5 h-3.5 shrink-0" style={{ color: theme.uiTextAccent }} />
              <h2 className="font-display text-xs font-semibold text-white tracking-wide">
                奖项设置
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onOpenModal('prizes')}
              className="text-[11px] text-white/55 hover:text-white transition-colors cursor-pointer"
            >
              管理
            </button>
          </div>

          <div className="space-y-1 max-h-40 overflow-y-auto custom-scrollbar pr-0.5">
            {prizes.map((prize) => {
              const isSelected = prize.id === selectedPrizeId;
              const exhausted = prize.remainingCount <= 0;
              return (
                <button
                  key={prize.id}
                  type="button"
                  onClick={() => onSelectPrize(prize.id)}
                  className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg border text-left transition-colors cursor-pointer ${
                    isSelected
                      ? 'text-white'
                      : 'border-transparent text-white/75 hover:bg-white/6 hover:text-white'
                  } ${exhausted ? 'opacity-45' : ''}`}
                  style={
                    isSelected
                      ? {
                          backgroundColor: theme.uiAccentSoft,
                          borderColor: theme.uiBorderAccent,
                        }
                      : undefined
                  }
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="w-2 h-2 rounded-sm shrink-0"
                      style={{ backgroundColor: prize.accentHex }}
                    />
                    <span
                      className="text-xs font-semibold shrink-0"
                      style={{ color: isSelected ? theme.uiTextAccent : 'rgba(255,255,255,0.9)' }}
                    >
                      {prize.tierLabel}
                    </span>
                    <span className="text-[11px] text-white/65 truncate">{prize.name}</span>
                  </div>
                  <span className="font-mono-nums text-[11px] text-white/65 shrink-0">
                    {prize.remainingCount}/{prize.totalCount}
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* 2. 中奖名单 */}
      {showWinners && (
        <section
          className="rounded-2xl border border-white/12 p-3 shadow-xl flex flex-col min-h-0"
          style={{ backgroundColor: theme.uiPanelBg }}
        >
          <div className="flex items-center justify-between gap-2 pb-2 mb-2 border-b border-white/10">
            <div className="flex items-center gap-1.5">
              <Crown className="w-3.5 h-3.5 shrink-0" style={{ color: theme.uiTextAccent }} />
              <h2 className="font-display text-xs font-semibold text-white tracking-wide">
                中奖名单
              </h2>
              <span
                className="font-mono-nums text-[11px] px-1.5 py-0.2 rounded bg-white/8"
                style={{ color: theme.uiTextAccent }}
              >
                {history.length}
              </span>
            </div>
            {history.length > 0 && (
              <button
                type="button"
                onClick={() => onOpenModal('history')}
                className="text-[11px] text-white/55 hover:text-white transition-colors cursor-pointer"
              >
                详情
              </button>
            )}
          </div>

          {history.length === 0 ? (
            <div className="py-3 text-center text-[11px] text-white/45">
              暂无中奖名单，点击开始抽奖产生幸运得主
            </div>
          ) : (
            <div className="space-y-1.5 max-h-44 overflow-y-auto custom-scrollbar pr-0.5">
              {history.map((rec) => (
                <div
                  key={rec.id}
                  className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-white/5 border border-white/6 text-xs"
                >
                  <div className="flex items-center gap-1.5 min-w-0">
                    <Award
                      className="w-3 h-3 shrink-0"
                      style={{ color: theme.uiTextAccent }}
                    />
                    <span className="font-semibold text-white truncate">
                      {rec.winner.name}
                    </span>
                    {rec.winner.department && (
                      <span className="hidden sm:inline text-[10px] text-white/45 truncate">
                        {rec.winner.department}
                      </span>
                    )}
                  </div>
                  <span
                    className="text-[11px] font-medium shrink-0"
                    style={{ color: theme.uiTextAccent }}
                  >
                    {rec.tierLabel}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      )}
    </aside>
  );
}
