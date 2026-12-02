import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Maximize2, Minimize2, Music, Settings, Users, Volume2, VolumeX } from 'lucide-react';
import { LotteryCanvas, type LotteryCanvasHandle } from './components/LotteryCanvas';
import { ControlDock } from './components/ControlDock';
import { WinnerOverlay } from './components/WinnerOverlay';
import { ConfigModal } from './components/ConfigModal';
import { IdleOverviewPanel } from './components/IdleOverviewPanel';
import {
  DEFAULT_PARTICIPANTS,
  DEFAULT_PRIZES,
  FESTIVE_THEMES,
} from './three/festiveThemes';
import { soundEngine } from './audio/soundEngine';
import type {
  DrawMode,
  DrawPhase,
  DrawRecord,
  FestiveThemeId,
  LotterySettings,
  Participant,
  PrizeItem,
} from './types/lottery';

const STORAGE_KEY = 'festive_3d_lottery_v4';

interface PersistedState {
  themeId: FestiveThemeId;
  drawMode: DrawMode;
  prizes: PrizeItem[];
  participants: Participant[];
  history: DrawRecord[];
  settings: LotterySettings;
}

function loadInitialState(): PersistedState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PersistedState>;
      return {
        themeId: parsed.themeId && FESTIVE_THEMES[parsed.themeId] ? parsed.themeId : 'lunar',
        drawMode:
          parsed.drawMode === 'sphere' || parsed.drawMode === 'wheel' || parsed.drawMode === 'blindbox'
            ? parsed.drawMode
            : 'sphere',
        prizes: Array.isArray(parsed.prizes) && parsed.prizes.length > 0 ? parsed.prizes : DEFAULT_PRIZES,
        participants: Array.isArray(parsed.participants) ? parsed.participants : DEFAULT_PARTICIPANTS,
        history: Array.isArray(parsed.history) ? parsed.history : [],
        settings: {
          noRepeatWinners: parsed.settings?.noRepeatWinners ?? true,
          ritualSpeed: parsed.settings?.ritualSpeed ?? 'normal',
          soundEnabled: parsed.settings?.soundEnabled ?? true,
          musicEnabled: parsed.settings?.musicEnabled ?? true,
          drawBatchSize: parsed.settings?.drawBatchSize ?? 1,
          brandName:
            typeof parsed.settings?.brandName === 'string'
              ? parsed.settings.brandName
              : 'TOOLHOOT',
          showIdlePrizesPanel: parsed.settings?.showIdlePrizesPanel ?? true,
          showIdleWinnersPanel: parsed.settings?.showIdleWinnersPanel ?? true,
          floatingElementsMode:
            parsed.settings?.floatingElementsMode === 'custom' ? 'custom' : 'auto',
          floatingElements: Array.isArray(parsed.settings?.floatingElements)
            ? parsed.settings.floatingElements
            : ['coins', 'envelopes'],
        },
      };
    }
  } catch {
    // Ignore storage read errors
  }
  return {
    themeId: 'lunar',
    drawMode: 'sphere',
    prizes: DEFAULT_PRIZES,
    participants: DEFAULT_PARTICIPANTS,
    history: [],
    settings: {
      noRepeatWinners: true,
      ritualSpeed: 'normal',
      soundEnabled: true,
      musicEnabled: true,
      drawBatchSize: 1,
      brandName: 'TOOLHOOT',
      showIdlePrizesPanel: true,
      showIdleWinnersPanel: true,
      floatingElementsMode: 'auto',
      floatingElements: ['coins', 'envelopes'],
    },
  };
}

export default function App() {
  const initial = useMemo(() => loadInitialState(), []);

  const [themeId, setThemeId] = useState<FestiveThemeId>(initial.themeId);
  const [drawMode, setDrawMode] = useState<DrawMode>(initial.drawMode);
  const [prizes, setPrizes] = useState<PrizeItem[]>(initial.prizes);
  const [participants, setParticipants] = useState<Participant[]>(initial.participants);
  const [history, setHistory] = useState<DrawRecord[]>(initial.history);
  const [settings, setSettings] = useState<LotterySettings>(initial.settings);

  const [selectedPrizeId, setSelectedPrizeId] = useState<string>(
    () => initial.prizes.find((p) => p.remainingCount > 0)?.id ?? initial.prizes[0]?.id ?? ''
  );

  const [phase, setPhase] = useState<DrawPhase>('idle');
  const [chargeProgress, setChargeProgress] = useState(0);
  const [remainingSeconds, setRemainingSeconds] = useState(12);
  const [rollingCandidate, setRollingCandidate] = useState<Participant | null>(null);
  const [latestWinners, setLatestWinners] = useState<DrawRecord[]>([]);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [modalTab, setModalTab] = useState<'prizes' | 'participants' | 'history'>('prizes');

  const canvasRef = useRef<LotteryCanvasHandle>(null);
  const ritualRafRef = useRef<number>(0);

  const theme = FESTIVE_THEMES[themeId];

  useEffect(() => {
    try {
      const payload: PersistedState = {
        themeId,
        drawMode,
        prizes,
        participants,
        history,
        settings,
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage write errors
    }
  }, [themeId, drawMode, prizes, participants, history, settings]);

  useEffect(() => {
    soundEngine.setEnabled(settings.soundEnabled);
  }, [settings.soundEnabled]);

  useEffect(() => {
    soundEngine.setBgmEnabled(settings.musicEnabled);
  }, [settings.musicEnabled]);

  useEffect(() => {
    soundEngine.setBgmScale(theme.audioScale);
  }, [theme.audioScale]);

  useEffect(() => {
    soundEngine.setBgmIntensity(phase);
  }, [phase]);

  // Unlock & start upbeat BGM cleanly on user's first pointer/key interaction
  useEffect(() => {
    const onFirstGesture = () => {
      soundEngine.unlockAndStartBgm();
    };
    window.addEventListener('pointerdown', onFirstGesture, { once: true });
    window.addEventListener('keydown', onFirstGesture, { once: true });
    return () => {
      window.removeEventListener('pointerdown', onFirstGesture);
      window.removeEventListener('keydown', onFirstGesture);
    };
  }, []);

  useEffect(() => {
    const onFullscreenChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', onFullscreenChange);
  }, []);

  const toggleFullscreen = useCallback(() => {
    soundEngine.playUiClick();
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {
        // Ignore fullscreen rejection in restricted iframes
      });
    } else {
      document.exitFullscreen?.().catch(() => {
        // Ignore exit rejection
      });
    }
  }, []);

  const eligibleParticipants = useMemo(() => {
    if (!settings.noRepeatWinners) return participants;
    const wonIds = new Set(history.map((h) => h.winner.id));
    return participants.filter((p) => !wonIds.has(p.id));
  }, [participants, history, settings.noRepeatWinners]);

  const activePrize = useMemo(
    () => prizes.find((p) => p.id === selectedPrizeId) || prizes[0] || null,
    [prizes, selectedPrizeId]
  );

  const totalRemainingPrizes = useMemo(
    () => prizes.reduce((sum, p) => sum + p.remainingCount, 0),
    [prizes]
  );

  const effectiveFloatingElements = useMemo(
    () =>
      settings.floatingElementsMode === 'auto'
        ? theme.defaultFloatingElements
        : settings.floatingElements,
    [settings.floatingElementsMode, settings.floatingElements, theme.defaultFloatingElements]
  );

  const startDraw = useCallback(() => {
    if (phase === 'charging' || phase === 'drawing' || phase === 'climax') return;
    if (!activePrize || activePrize.remainingCount <= 0 || eligibleParticipants.length === 0) return;

    cancelAnimationFrame(ritualRafRef.current);

    const drawCount = Math.min(
      settings.drawBatchSize,
      activePrize.remainingCount,
      eligibleParticipants.length
    );

    const pool = [...eligibleParticipants];
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    const chosen = pool.slice(0, drawCount);

    // Strictly >= 10 seconds ritual duration
    const durationMs =
      settings.ritualSpeed === 'quick' ? 10500 : settings.ritualSpeed === 'dramatic' ? 15000 : 12000;

    setPhase('charging');
    setChargeProgress(0);
    setRemainingSeconds(durationMs / 1000);
    setLatestWinners([]);

    soundEngine.playChargeSwell(durationMs / 1000, theme.audioScale);

    const startTime = performance.now();
    let lastTickTime = 0;
    let enteredDrawingPhase = false;

    const step = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / durationMs);
      setChargeProgress(progress);
      setRemainingSeconds(Math.max(0, (durationMs - elapsed) / 1000));

      // Stage 1 (0..35%): 星坛蓄力 -> Stage 2 (35..100%): 极速抽取 & 鸿运锁定
      if (progress >= 0.35 && !enteredDrawingPhase) {
        enteredDrawingPhase = true;
        setPhase('drawing');
      }

      // Tick cadence: accelerate 0..84%, suspense deceleration 84..100%
      let tickInterval = 180;
      if (progress < 0.35) {
        tickInterval = 190 - (progress / 0.35) * 90;
      } else if (progress < 0.84) {
        tickInterval = 95 - ((progress - 0.35) / 0.49) * 40;
      } else {
        const lockT = (progress - 0.84) / 0.16;
        tickInterval = 60 + lockT * lockT * 240;
      }

      if (now - lastTickTime >= tickInterval) {
        lastTickTime = now;
        const rand = eligibleParticipants[Math.floor(Math.random() * eligibleParticipants.length)];
        setRollingCandidate(rand);
        soundEngine.playSpinTick(progress);
      }

      if (progress < 1) {
        ritualRafRef.current = requestAnimationFrame(step);
      } else {
        setPhase('climax');
        canvasRef.current?.triggerClimax(activePrize.tier);
        soundEngine.playVictoryFanfare(theme.audioScale, activePrize.tier);

        const newRecords: DrawRecord[] = chosen.map((winner, idx) => ({
          id: `rec-${Date.now()}-${idx}`,
          timestamp: Date.now(),
          prizeId: activePrize.id,
          prizeName: activePrize.name,
          tierLabel: activePrize.tierLabel,
          tier: activePrize.tier,
          winner,
          themeId,
        }));

        setPrizes((prev) =>
          prev.map((p) =>
            p.id === activePrize.id
              ? { ...p, remainingCount: Math.max(0, p.remainingCount - chosen.length) }
              : p
          )
        );
        setHistory((prev) => [...newRecords, ...prev]);
        setLatestWinners(newRecords);

        setTimeout(() => {
          setPhase('revealed');
        }, 360);
      }
    };

    ritualRafRef.current = requestAnimationFrame(step);
  }, [phase, activePrize, eligibleParticipants, settings.drawBatchSize, settings.ritualSpeed, theme.audioScale, themeId]);

  useEffect(() => {
    return () => cancelAnimationFrame(ritualRafRef.current);
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')) {
        return;
      }

      if (e.code === 'Space') {
        if (!modalOpen && (phase === 'idle' || phase === 'revealed')) {
          e.preventDefault();
          startDraw();
        }
      } else if (e.key === 'm' || e.key === 'M') {
        if (!modalOpen) {
          soundEngine.playUiClick();
          setSettings((prev) => ({ ...prev, soundEnabled: !prev.soundEnabled }));
        }
      } else if (e.key === 'f' || e.key === 'F') {
        if (!modalOpen) {
          toggleFullscreen();
        }
      } else if (e.key === 'r' || e.key === 'R') {
        if (!modalOpen) {
          soundEngine.playUiClick();
          canvasRef.current?.resetCamera();
        }
      } else if (e.key === 'Escape') {
        if (modalOpen) {
          setModalOpen(false);
        } else if (phase === 'revealed') {
          setPhase('idle');
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [modalOpen, phase, startDraw, toggleFullscreen]);

  const handleSelectTheme = (id: FestiveThemeId) => {
    soundEngine.playUiClick();
    setThemeId(id);
  };

  const handleOpenModal = (tab: 'prizes' | 'participants' | 'history') => {
    soundEngine.playUiClick();
    setModalTab(tab);
    setModalOpen(true);
  };

  const handleResetPrizes = () => {
    soundEngine.playUiClick();
    setPrizes((prev) => prev.map((p) => ({ ...p, remainingCount: p.totalCount })));
  };

  const handleLaunchExtraFirework = () => {
    soundEngine.playFireworkBurst(0);
    canvasRef.current?.launchFirework();
  };

  const canDrawMore =
    Boolean(activePrize) && activePrize!.remainingCount > 0 && eligibleParticipants.length > 0;

  return (
    <main className="relative w-full h-full overflow-hidden">
      <LotteryCanvas
        ref={canvasRef}
        themeId={themeId}
        drawMode={drawMode}
        phase={phase}
        chargeProgress={chargeProgress}
        candidates={eligibleParticipants.length > 0 ? eligibleParticipants : participants}
        rollingCandidate={rollingCandidate}
        brandName={settings.brandName}
        floatingElements={effectiveFloatingElements}
      />

      {/* Minimal Top Bar matching clean spatial layout (Top-Left Info Pill + Top-Right 3 Circular Icon Buttons) */}
      <header className="pointer-events-none fixed top-0 inset-x-0 z-20 flex items-center justify-between gap-4 px-5 py-4">
        <button
          onClick={() => handleOpenModal('participants')}
          className="pointer-events-auto inline-flex items-center gap-2.5 px-3.5 py-1.5 rounded-full border border-white/15 text-xs text-white/85 hover:text-white transition-colors whitespace-nowrap cursor-pointer"
          style={{ backgroundColor: theme.uiPanelBg }}
        >
          <Users className="w-3.5 h-3.5 shrink-0" style={{ color: theme.uiTextAccent }} />
          <span className="font-display font-semibold text-white">星愿盛典</span>
          <span className="text-white/30" aria-hidden="true">|</span>
          <span>
            候选 <strong className="font-mono-nums text-white">{eligibleParticipants.length}</strong>
          </span>
          <span className="hidden sm:inline text-white/30" aria-hidden="true">·</span>
          <span className="hidden sm:inline">
            奖池 <strong className="font-mono-nums text-white">{totalRemainingPrizes}</strong>
          </span>
        </button>

        <div className="pointer-events-auto flex items-center gap-2">
          <button
            onClick={() => {
              soundEngine.playUiClick();
              setSettings((prev) => ({ ...prev, musicEnabled: !prev.musicEnabled }));
            }}
            aria-label={settings.musicEnabled ? '关闭动感音乐' : '开启动感音乐'}
            title={settings.musicEnabled ? '关闭动感音乐' : '开启动感音乐'}
            className="w-9 h-9 rounded-full border flex items-center justify-center transition-colors cursor-pointer"
            style={{
              backgroundColor: theme.uiPanelBg,
              borderColor:
                settings.musicEnabled && settings.soundEnabled
                  ? theme.uiBorderAccent
                  : 'rgba(255, 255, 255, 0.15)',
              color:
                settings.musicEnabled && settings.soundEnabled
                  ? theme.uiTextAccent
                  : 'rgba(255, 255, 255, 0.45)',
            }}
          >
            <Music className="w-4 h-4" />
          </button>

          <button
            onClick={() => {
              soundEngine.playUiClick();
              setSettings((prev) => ({ ...prev, soundEnabled: !prev.soundEnabled }));
            }}
            aria-label={settings.soundEnabled ? '静音 (M)' : '开启音效 (M)'}
            title={settings.soundEnabled ? '静音 (M)' : '开启音效 (M)'}
            className="w-9 h-9 rounded-full border border-white/15 flex items-center justify-center text-white/80 hover:text-white transition-colors cursor-pointer"
            style={{ backgroundColor: theme.uiPanelBg }}
          >
            {settings.soundEnabled ? (
              <Volume2 className="w-4 h-4" />
            ) : (
              <VolumeX className="w-4 h-4 text-white/50" />
            )}
          </button>

          <button
            onClick={toggleFullscreen}
            aria-label={isFullscreen ? '退出全屏 (F)' : '进入全屏 (F)'}
            title={isFullscreen ? '退出全屏 (F)' : '进入全屏 (F)'}
            className="w-9 h-9 rounded-full border border-white/15 flex items-center justify-center text-white/80 hover:text-white transition-colors cursor-pointer"
            style={{ backgroundColor: theme.uiPanelBg }}
          >
            {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>

          <button
            onClick={() => handleOpenModal('prizes')}
            aria-label="奖池与名单设置"
            title="奖池与名单设置"
            className="w-9 h-9 rounded-full border border-white/15 flex items-center justify-center text-white/80 hover:text-white transition-colors cursor-pointer"
            style={{ backgroundColor: theme.uiPanelBg }}
          >
            <Settings className="w-4 h-4" />
          </button>
        </div>
      </header>

      <IdleOverviewPanel
        phase={phase}
        theme={theme}
        prizes={prizes}
        selectedPrizeId={activePrize?.id ?? selectedPrizeId}
        onSelectPrize={(id) => {
          soundEngine.playUiClick();
          setSelectedPrizeId(id);
        }}
        history={history}
        onOpenModal={handleOpenModal}
        showPrizes={settings.showIdlePrizesPanel}
        showWinners={settings.showIdleWinnersPanel}
      />

      <WinnerOverlay
        phase={phase}
        chargeProgress={chargeProgress}
        remainingSeconds={remainingSeconds}
        rollingCandidate={rollingCandidate}
        activePrize={activePrize}
        latestWinners={latestWinners}
        theme={theme}
        onDismiss={() => {
          soundEngine.playUiClick();
          setPhase('idle');
        }}
        onDrawAgain={startDraw}
        onLaunchFirework={handleLaunchExtraFirework}
        canDrawMore={canDrawMore}
      />

      <ControlDock
        drawMode={drawMode}
        onSelectMode={(mode) => {
          soundEngine.playUiClick();
          setDrawMode(mode);
        }}
        phase={phase}
        themeId={themeId}
        onSelectTheme={handleSelectTheme}
        prizes={prizes}
        selectedPrizeId={selectedPrizeId}
        onSelectPrize={(id) => {
          soundEngine.playUiClick();
          setSelectedPrizeId(id);
        }}
        batchSize={settings.drawBatchSize}
        onToggleBatchSize={(size) => {
          soundEngine.playUiClick();
          setSettings((prev) => ({ ...prev, drawBatchSize: size }));
        }}
        onStartDraw={startDraw}
        onOpenModal={handleOpenModal}
        eligibleCount={eligibleParticipants.length}
      />

      <ConfigModal
        open={modalOpen}
        initialTab={modalTab}
        onClose={() => {
          soundEngine.playUiClick();
          setModalOpen(false);
        }}
        theme={theme}
        prizes={prizes}
        onUpdatePrizes={setPrizes}
        onResetPrizes={handleResetPrizes}
        participants={participants}
        onUpdateParticipants={setParticipants}
        history={history}
        onClearHistory={() => {
          soundEngine.playUiClick();
          setHistory([]);
        }}
        settings={settings}
        onUpdateSettings={setSettings}
      />
    </main>
  );
}
