import { useState } from 'react';
import { Download, Plus, RotateCcw, Trash2, Users, X } from 'lucide-react';
import type {
  DrawRecord,
  FloatingElementType,
  LotterySettings,
  Participant,
  PrizeItem,
  PrizeTier,
  RitualSpeed,
} from '../types/lottery';
import type { FestiveThemeConfig } from '../three/festiveThemes';

const FLOATING_ELEMENT_OPTIONS: {
  id: FloatingElementType;
  label: string;
  color: string;
}[] = [
  { id: 'coins', label: '金币', color: '#FBBF24' },
  { id: 'envelopes', label: '红包', color: '#EF4444' },
  { id: 'fish', label: '小鱼', color: '#38BDF8' },
  { id: 'butterflies', label: '蝴蝶', color: '#C084FC' },
  { id: 'meteors', label: '流星', color: '#E0F2FE' },
  { id: 'stars', label: '星星', color: '#FDE047' },
];

interface ConfigModalProps {
  open: boolean;
  initialTab: 'prizes' | 'participants' | 'history';
  onClose: () => void;
  theme: FestiveThemeConfig;
  prizes: PrizeItem[];
  onUpdatePrizes: (prizes: PrizeItem[]) => void;
  onResetPrizes: () => void;
  participants: Participant[];
  onUpdateParticipants: (participants: Participant[]) => void;
  history: DrawRecord[];
  onClearHistory: () => void;
  settings: LotterySettings;
  onUpdateSettings: (settings: LotterySettings) => void;
}

const TIER_OPTIONS: { value: PrizeTier; label: string; color: string }[] = [
  { value: 'grand', label: '特等奖', color: '#FBBF24' },
  { value: 'first', label: '一等奖', color: '#F43F5E' },
  { value: 'second', label: '二等奖', color: '#38BDF8' },
  { value: 'lucky', label: '幸运奖', color: '#34D399' },
];

export function ConfigModal({
  open,
  initialTab,
  onClose,
  theme,
  prizes,
  onUpdatePrizes,
  onResetPrizes,
  participants,
  onUpdateParticipants,
  history,
  onClearHistory,
  settings,
  onUpdateSettings,
}: ConfigModalProps) {
  const [tab, setTab] = useState<'prizes' | 'participants' | 'history'>(initialTab);

  // Sync tab when opened with a different initialTab
  const [lastInitTab, setLastInitTab] = useState(initialTab);
  if (initialTab !== lastInitTab) {
    setLastInitTab(initialTab);
    setTab(initialTab);
  }

  // New Prize Form
  const [newPrizeName, setNewPrizeName] = useState('');
  const [newPrizeTier, setNewPrizeTier] = useState<PrizeTier>('lucky');
  const [newPrizeCount, setNewPrizeCount] = useState(3);

  // Batch Participant Import
  const [batchInput, setBatchInput] = useState('');
  const [rangeStart, setRangeStart] = useState(1);
  const [rangeEnd, setRangeEnd] = useState(50);

  if (!open) return null;

  const handleAddPrize = () => {
    const trimmed = newPrizeName.trim();
    if (!trimmed) return;
    const tierMeta = TIER_OPTIONS.find((t) => t.value === newPrizeTier)!;
    const count = Math.max(1, Math.min(999, newPrizeCount));
    const item: PrizeItem = {
      id: `prize-${Date.now()}`,
      name: trimmed,
      tierLabel: tierMeta.label,
      tier: newPrizeTier,
      totalCount: count,
      remainingCount: count,
      accentHex: tierMeta.color,
      blessing: theme.greeting,
    };
    onUpdatePrizes([...prizes, item]);
    setNewPrizeName('');
  };

  const handleBatchImport = () => {
    const lines = batchInput
      .split(/[\n,，;；]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (lines.length === 0) return;

    const existingCount = participants.length;
    const added: Participant[] = lines.map((line, idx) => {
      const parts = line.split(/\s+/);
      const name = parts[0];
      const dept = parts.slice(1).join(' ') || undefined;
      const num = String(existingCount + idx + 1).padStart(3, '0');
      return {
        id: `p-${Date.now()}-${idx}`,
        name,
        code: `N${num}`,
        department: dept,
      };
    });
    onUpdateParticipants([...participants, ...added]);
    setBatchInput('');
  };

  const handleGenerateNumbers = () => {
    const start = Math.max(1, Math.min(9999, rangeStart));
    const end = Math.max(start, Math.min(start + 499, rangeEnd));
    const generated: Participant[] = [];
    for (let n = start; n <= end; n++) {
      const code = String(n).padStart(3, '0');
      generated.push({
        id: `num-${code}-${Date.now()}`,
        name: `幸运号 #${code}`,
        code,
        department: '号码池',
      });
    }
    onUpdateParticipants(generated);
  };

  const handleExportCsv = () => {
    if (history.length === 0) return;
    const header = '时间,奖项等级,奖品名称,中奖人,编号,部门\n';
    const rows = history
      .map((r) => {
        const timeStr = new Date(r.timestamp).toLocaleString('zh-CN');
        return `"${timeStr}","${r.tierLabel}","${r.prizeName}","${r.winner.name}","${r.winner.code}","${r.winner.department ?? ''}"`;
      })
      .join('\n');
    const blob = new Blob(['\ufeff' + header + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `星愿盛典_抽奖记录_${Date.now()}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70">
      <div
        className="w-full max-w-3xl max-h-[85vh] flex flex-col rounded-2xl border border-white/15 shadow-2xl overflow-hidden"
        style={{ backgroundColor: theme.uiPanelBg }}
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between gap-4 px-6 py-4 border-b border-white/10">
          <div className="flex items-center gap-2">
            <button
              onClick={() => setTab('prizes')}
              className={`px-3.5 py-1.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                tab === 'prizes' ? 'bg-white/14 text-white' : 'text-white/60 hover:text-white'
              }`}
            >
              奖池配置 ({prizes.length})
            </button>
            <button
              onClick={() => setTab('participants')}
              className={`px-3.5 py-1.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                tab === 'participants' ? 'bg-white/14 text-white' : 'text-white/60 hover:text-white'
              }`}
            >
              参与名单 ({participants.length})
            </button>
            <button
              onClick={() => setTab('history')}
              className={`px-3.5 py-1.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                tab === 'history' ? 'bg-white/14 text-white' : 'text-white/60 hover:text-white'
              }`}
            >
              规则设置与记录 ({history.length})
            </button>
          </div>

          <button
            onClick={onClose}
            aria-label="关闭弹窗"
            className="p-2 rounded-lg text-white/60 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto custom-scrollbar p-6 space-y-6">
          {tab === 'prizes' && (
            <>
              <div className="flex items-center justify-between gap-4">
                <p className="text-sm text-white/70">
                  配置每个奖项的名称、等级与数量，抽奖后将自动扣减剩余名额。
                </p>
                <button
                  onClick={onResetPrizes}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-white/15 text-xs font-medium text-white/80 hover:text-white hover:bg-white/8 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>重置剩余名额</span>
                </button>
              </div>

              <div className="space-y-2.5">
                {prizes.map((p) => (
                  <div
                    key={p.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/4 px-4 py-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className="w-2.5 h-2.5 rounded-sm shrink-0"
                        style={{ backgroundColor: p.accentHex }}
                      />
                      <span className="text-xs font-semibold text-white/80 shrink-0">
                        {p.tierLabel}
                      </span>
                      <span className="text-sm font-medium text-white truncate">{p.name}</span>
                    </div>

                    <div className="flex items-center gap-3">
                      <div className="flex items-center gap-1.5 text-xs text-white/70">
                        <span>剩余/总数</span>
                        <input
                          type="number"
                          min={0}
                          max={999}
                          value={p.remainingCount}
                          onChange={(e) => {
                            const val = Math.max(0, Number(e.target.value) || 0);
                            onUpdatePrizes(
                              prizes.map((item) =>
                                item.id === p.id
                                  ? {
                                      ...item,
                                      remainingCount: val,
                                      totalCount: Math.max(item.totalCount, val),
                                    }
                                  : item
                              )
                            );
                          }}
                          className="w-14 px-2 py-1 rounded-md bg-black/40 border border-white/15 text-center font-mono-nums text-white"
                        />
                        <span className="font-mono-nums text-white/50">/ {p.totalCount}</span>
                      </div>

                      {prizes.length > 1 && (
                        <button
                          onClick={() =>
                            onUpdatePrizes(prizes.filter((item) => item.id !== p.id))
                          }
                          aria-label="删除奖项"
                          className="p-1.5 rounded-md text-white/45 hover:text-rose-400 hover:bg-white/8 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              {/* Add Prize Form */}
              <div className="rounded-xl border border-white/10 bg-white/4 p-4 space-y-3">
                <div className="text-xs font-semibold text-white/80">添加新奖项</div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <select
                    value={newPrizeTier}
                    onChange={(e) => setNewPrizeTier(e.target.value as PrizeTier)}
                    className="px-3 py-2 rounded-lg bg-black/50 border border-white/15 text-sm text-white"
                  >
                    {TIER_OPTIONS.map((t) => (
                      <option key={t.value} value={t.value}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    value={newPrizeName}
                    onChange={(e) => setNewPrizeName(e.target.value)}
                    placeholder="输入奖品名称，例如：定制机械键盘"
                    className="flex-1 min-w-[200px] px-3 py-2 rounded-lg bg-black/50 border border-white/15 text-sm text-white placeholder:text-white/35"
                  />
                  <input
                    type="number"
                    min={1}
                    max={999}
                    value={newPrizeCount}
                    onChange={(e) => setNewPrizeCount(Number(e.target.value) || 1)}
                    className="w-20 px-3 py-2 rounded-lg bg-black/50 border border-white/15 text-sm font-mono-nums text-white text-center"
                  />
                  <button
                    onClick={handleAddPrize}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-semibold text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    style={{ backgroundColor: theme.uiAccent }}
                  >
                    <Plus className="w-4 h-4" />
                    <span>添加</span>
                  </button>
                </div>
              </div>
            </>
          )}

          {tab === 'participants' && (
            <>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Batch Text Import */}
                <div className="rounded-xl border border-white/10 bg-white/4 p-4 space-y-3">
                  <div className="text-xs font-semibold text-white/80">
                    批量导入名单（每行或逗号分隔，支持“姓名 部门”）
                  </div>
                  <textarea
                    rows={4}
                    value={batchInput}
                    onChange={(e) => setBatchInput(e.target.value)}
                    placeholder={'张三 设计部\n李四 研发部\n王五'}
                    className="w-full px-3 py-2 rounded-lg bg-black/50 border border-white/15 text-sm text-white placeholder:text-white/35 resize-none"
                  />
                  <button
                    onClick={handleBatchImport}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold text-white transition-colors cursor-pointer"
                    style={{ backgroundColor: theme.uiAccent }}
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>追加到当前名单</span>
                  </button>
                </div>

                {/* Number Range Generator */}
                <div className="rounded-xl border border-white/10 bg-white/4 p-4 space-y-3">
                  <div className="text-xs font-semibold text-white/80">
                    快速生成号码池（将替换当前名单）
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      min={1}
                      max={9999}
                      value={rangeStart}
                      onChange={(e) => setRangeStart(Number(e.target.value) || 1)}
                      className="w-24 px-3 py-2 rounded-lg bg-black/50 border border-white/15 text-sm font-mono-nums text-white"
                    />
                    <span className="text-white/50">至</span>
                    <input
                      type="number"
                      min={1}
                      max={9999}
                      value={rangeEnd}
                      onChange={(e) => setRangeEnd(Number(e.target.value) || 50)}
                      className="w-24 px-3 py-2 rounded-lg bg-black/50 border border-white/15 text-sm font-mono-nums text-white"
                    />
                  </div>
                  <button
                    onClick={handleGenerateNumbers}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-white/15 bg-white/10 text-xs font-semibold text-white hover:bg-white/16 transition-colors cursor-pointer"
                  >
                    <Users className="w-3.5 h-3.5" />
                    <span>生成号码池</span>
                  </button>
                </div>
              </div>

              {/* Participant List */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs text-white/60">
                  <span>当前候选池共 {participants.length} 位</span>
                  {participants.length > 0 && (
                    <button
                      onClick={() => onUpdateParticipants([])}
                      className="text-rose-400 hover:text-rose-300 cursor-pointer"
                    >
                      清空名单
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2 max-h-60 overflow-y-auto custom-scrollbar pr-1">
                  {participants.map((p) => (
                    <div
                      key={p.id}
                      className="flex items-center justify-between gap-2 rounded-lg border border-white/10 bg-white/4 px-3 py-2 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="font-medium text-white truncate">{p.name}</div>
                        <div className="font-mono-nums text-[11px] text-white/50 truncate">
                          {p.code}
                          {p.department ? ` · ${p.department}` : ''}
                        </div>
                      </div>
                      <button
                        onClick={() =>
                          onUpdateParticipants(participants.filter((item) => item.id !== p.id))
                        }
                        aria-label={`移除 ${p.name}`}
                        className="text-white/35 hover:text-rose-400 cursor-pointer shrink-0"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}

          {tab === 'history' && (
            <>
              {/* Rules & Ritual Settings */}
              <div className="rounded-xl border border-white/10 bg-white/4 p-4 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <div className="text-sm font-medium text-white">能量圆中心品牌名</div>
                    <div className="text-xs text-white/55 mt-0.5">
                      默认显示 TOOLHOOT，点击开始抽奖时自动隐藏（留空则不显示）
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      maxLength={24}
                      value={settings.brandName}
                      onChange={(e) =>
                        onUpdateSettings({
                          ...settings,
                          brandName: e.target.value,
                        })
                      }
                      placeholder="TOOLHOOT"
                      className="w-40 px-3 py-1.5 rounded-lg bg-black/45 border border-white/15 text-sm font-semibold tracking-wider text-white placeholder:text-white/35"
                    />
                    {settings.brandName !== 'TOOLHOOT' && (
                      <button
                        onClick={() =>
                          onUpdateSettings({
                            ...settings,
                            brandName: 'TOOLHOOT',
                          })
                        }
                        className="px-2.5 py-1.5 rounded-lg border border-white/15 bg-white/6 text-xs text-white/75 hover:text-white hover:bg-white/12 transition-colors cursor-pointer"
                      >
                        恢复默认
                      </button>
                    )}
                  </div>
                </div>

                {/* 3D 环绕漂浮元素自由组合 */}
                <div className="pt-3 border-t border-white/8 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="text-sm font-medium text-white">3D 环绕漂浮元素自由组合</div>
                      <div className="text-xs text-white/55 mt-0.5">
                        默认随主题切换（红=金币+红包 · 蓝=小鱼 · 紫=蝴蝶 · 黑=流星），也可任意多选混搭
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() =>
                          onUpdateSettings({
                            ...settings,
                            floatingElementsMode: 'auto',
                            floatingElements: theme.defaultFloatingElements,
                          })
                        }
                        className={`px-2.5 py-1 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                          settings.floatingElementsMode === 'auto'
                            ? 'text-white border-white/25'
                            : 'text-white/65 border-white/12 bg-white/5 hover:text-white'
                        }`}
                        style={
                          settings.floatingElementsMode === 'auto'
                            ? { backgroundColor: theme.uiAccentSoft, borderColor: theme.uiBorderAccent }
                            : undefined
                        }
                      >
                        跟随主题默认
                      </button>
                      <button
                        onClick={() =>
                          onUpdateSettings({
                            ...settings,
                            floatingElementsMode: 'custom',
                            floatingElements: FLOATING_ELEMENT_OPTIONS.map((o) => o.id),
                          })
                        }
                        className="px-2.5 py-1 rounded-lg text-xs font-medium border border-white/12 bg-white/5 text-white/70 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                      >
                        全部开启
                      </button>
                      <button
                        onClick={() =>
                          onUpdateSettings({
                            ...settings,
                            floatingElementsMode: 'custom',
                            floatingElements: [],
                          })
                        }
                        className="px-2.5 py-1 rounded-lg text-xs font-medium border border-white/12 bg-white/5 text-white/55 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                      >
                        全部隐藏
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {FLOATING_ELEMENT_OPTIONS.map((item) => {
                      const activeList =
                        settings.floatingElementsMode === 'auto'
                          ? theme.defaultFloatingElements
                          : settings.floatingElements;
                      const isActive = activeList.includes(item.id);
                      return (
                        <button
                          key={item.id}
                          onClick={() => {
                            const nextList = isActive
                              ? activeList.filter((el) => el !== item.id)
                              : [...activeList, item.id];
                            onUpdateSettings({
                              ...settings,
                              floatingElementsMode: 'custom',
                              floatingElements: nextList,
                            });
                          }}
                          className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                            isActive
                              ? 'text-white border-white/25'
                              : 'text-white/55 border-white/10 bg-white/4 hover:text-white hover:bg-white/8'
                          }`}
                          style={
                            isActive
                              ? { backgroundColor: theme.uiAccentSoft, borderColor: theme.uiBorderAccent }
                              : undefined
                          }
                        >
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: item.color, opacity: isActive ? 1 : 0.45 }}
                          />
                          <span>{item.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-4 pt-3 border-t border-white/8">
                  <div>
                    <div className="text-sm font-medium text-white">待机左上角奖项面板</div>
                    <div className="text-xs text-white/55 mt-0.5">
                      默认显示，未抽奖时在左上角展示各奖项及剩余名额（抽奖时自动隐藏）
                    </div>
                  </div>
                  <button
                    onClick={() =>
                      onUpdateSettings({
                        ...settings,
                        showIdlePrizesPanel: !settings.showIdlePrizesPanel,
                      })
                    }
                    className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                      settings.showIdlePrizesPanel
                        ? 'text-white border-white/25'
                        : 'text-white/60 border-white/12 bg-white/5'
                    }`}
                    style={
                      settings.showIdlePrizesPanel
                        ? { backgroundColor: theme.uiAccentSoft, borderColor: theme.uiBorderAccent }
                        : undefined
                    }
                  >
                    {settings.showIdlePrizesPanel ? '已显示' : '已隐藏'}
                  </button>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-4 pt-3 border-t border-white/8">
                  <div>
                    <div className="text-sm font-medium text-white">待机左上角中奖名单</div>
                    <div className="text-xs text-white/55 mt-0.5">
                      默认显示，未抽奖时在左上角展示实时中奖名单（抽奖时自动隐藏）
                    </div>
                  </div>
                  <button
                    onClick={() =>
                      onUpdateSettings({
                        ...settings,
                        showIdleWinnersPanel: !settings.showIdleWinnersPanel,
                      })
                    }
                    className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                      settings.showIdleWinnersPanel
                        ? 'text-white border-white/25'
                        : 'text-white/60 border-white/12 bg-white/5'
                    }`}
                    style={
                      settings.showIdleWinnersPanel
                        ? { backgroundColor: theme.uiAccentSoft, borderColor: theme.uiBorderAccent }
                        : undefined
                    }
                  >
                    {settings.showIdleWinnersPanel ? '已显示' : '已隐藏'}
                  </button>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-4 pt-3 border-t border-white/8">
                  <div>
                    <div className="text-sm font-medium text-white">禁止同一人重复中奖</div>
                    <div className="text-xs text-white/55 mt-0.5">
                      开启后，已中奖人员将自动移出后续抽奖候选池
                    </div>
                  </div>
                  <button
                    onClick={() =>
                      onUpdateSettings({
                        ...settings,
                        noRepeatWinners: !settings.noRepeatWinners,
                      })
                    }
                    className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                      settings.noRepeatWinners
                        ? 'text-white border-white/25'
                        : 'text-white/60 border-white/12 bg-white/5'
                    }`}
                    style={
                      settings.noRepeatWinners
                        ? { backgroundColor: theme.uiAccentSoft, borderColor: theme.uiBorderAccent }
                        : undefined
                    }
                  >
                    {settings.noRepeatWinners ? '已开启' : '已关闭'}
                  </button>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-4 pt-3 border-t border-white/8">
                  <div>
                    <div className="text-sm font-medium text-white">充能仪式时长</div>
                    <div className="text-xs text-white/55 mt-0.5">
                      控制星环加速聚能到礼花绽放的蓄力节奏
                    </div>
                  </div>
                  <div className="flex items-center gap-1 p-0.5 rounded-lg bg-white/8 border border-white/10">
                    {(
                      [
                        { id: 'quick', label: '极速 10s' },
                        { id: 'normal', label: '标准 12s' },
                        { id: 'dramatic', label: '盛典 15s' },
                      ] as { id: RitualSpeed; label: string }[]
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        onClick={() => onUpdateSettings({ ...settings, ritualSpeed: opt.id })}
                        className={`px-3 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                          settings.ritualSpeed === opt.id
                            ? 'bg-white/18 text-white'
                            : 'text-white/60 hover:text-white'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* History Table */}
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div className="text-sm font-medium text-white">
                    已抽出 {history.length} 条中奖记录
                  </div>
                  <div className="flex items-center gap-2">
                    {history.length > 0 && (
                      <>
                        <button
                          onClick={handleExportCsv}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-white/15 bg-white/6 text-xs font-medium text-white hover:bg-white/12 transition-colors cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>导出 CSV</span>
                        </button>
                        <button
                          onClick={onClearHistory}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-rose-500/30 bg-rose-500/10 text-xs font-medium text-rose-300 hover:bg-rose-500/20 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>清空记录</span>
                        </button>
                      </>
                    )}
                  </div>
                </div>

                {history.length === 0 ? (
                  <div className="rounded-xl border border-white/10 bg-white/3 py-10 text-center text-sm text-white/50">
                    尚未进行抽奖，点击底部“开启抽奖”开启盛典时刻。
                  </div>
                ) : (
                  <div className="space-y-2 max-h-64 overflow-y-auto custom-scrollbar pr-1">
                    {history.map((rec) => (
                      <div
                        key={rec.id}
                        className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/4 px-4 py-2.5 text-sm"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="font-semibold shrink-0" style={{ color: theme.uiTextAccent }}>
                            {rec.tierLabel}
                          </span>
                          <span className="text-white/70 truncate">{rec.prizeName}</span>
                        </div>
                        <div className="flex items-center gap-3 shrink-0">
                          <span className="font-semibold text-white">{rec.winner.name}</span>
                          <span className="font-mono-nums text-xs text-white/55">
                            {rec.winner.code}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
