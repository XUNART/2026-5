import type { FestiveThemeId, FloatingElementType, Participant, PrizeItem } from '../types/lottery';

export interface FestiveThemeConfig {
  id: FestiveThemeId;
  name: string;
  subtitle: string;
  greeting: string;
  themeSwatchHex: string;
  defaultFloatingElements: FloatingElementType[];
  // Seamless Unified Cosmic Atmosphere
  skyTopHex: string;
  skyMidHex: string;
  skyAuraHex: string;
  backgroundHex: string;
  fogHex: string;
  fogDensity: number;
  floorHex: string;
  pedestalStoneHex: string;
  pillarLacquerHex: string;
  metalPrimaryHex: string;
  metalSecondaryHex: string;
  coreCrystalHex: string;
  coreInnerHex: string;
  lanternGlowHex: string;
  // Energy Crystal Orb Facet Palette
  crystalColors: [string, string, string, string];
  crystalDarkTintHex: string;
  obsidianFactor: number;
  // Lighting
  keyLightHex: string;
  keyIntensity: number;
  hemiSkyHex: string;
  hemiGroundHex: string;
  hemiIntensity: number;
  rimLightHex: string;
  rimIntensity: number;
  // Particle & Firework Palettes
  particlePalette: string[];
  confettiPalette: string[];
  fireworkPalette: string[];
  // UI Accent & Surface Tokens
  uiAccent: string;
  uiAccentHover: string;
  uiAccentSoft: string;
  uiTextAccent: string;
  uiBorderAccent: string;
  uiPanelBg: string;
  uiCardBg: string;
  uiCtaText: string;
  // Audio Harmonic Scale
  audioScale: 'pentatonic' | 'major9' | 'celesta' | 'lydian';
}

export const FESTIVE_THEMES: Record<FestiveThemeId, FestiveThemeConfig> = {
  lunar: {
    id: 'lunar',
    name: '炽焰红',
    subtitle: '朱红鎏金 · 鸿运盛典',
    greeting: '金玉满堂，鸿运当头',
    themeSwatchHex: '#EF4444',
    defaultFloatingElements: ['coins', 'envelopes'],
    skyTopHex: '#1F0207',
    skyMidHex: '#630816',
    skyAuraHex: '#DC2626',
    backgroundHex: '#260309',
    fogHex: '#260309',
    fogDensity: 0.015,
    floorHex: '#2B040A',
    pedestalStoneHex: '#4A0813',
    pillarLacquerHex: '#B91C1C',
    metalPrimaryHex: '#FBBF24',
    metalSecondaryHex: '#F97316',
    coreCrystalHex: '#FF2E54',
    coreInnerHex: '#FDE047',
    lanternGlowHex: '#FF453A',
    crystalColors: ['#FF244C', '#FB7185', '#F97316', '#FDE047'],
    crystalDarkTintHex: '#4A0610',
    obsidianFactor: 0.0,
    keyLightHex: '#FFEEDB',
    keyIntensity: 2.85,
    hemiSkyHex: '#FB7185',
    hemiGroundHex: '#450A0A',
    hemiIntensity: 1.2,
    rimLightHex: '#FBBF24',
    rimIntensity: 3.1,
    particlePalette: ['#FDE047', '#FBBF24', '#FF3B30', '#FB7185', '#FB923C', '#FFFBEB'],
    confettiPalette: ['#FBBF24', '#EF4444', '#FDE047', '#FB7185', '#F97316', '#FFFBEB'],
    fireworkPalette: ['#FDE047', '#FF2D20', '#FF9F0A', '#FBBF24', '#FF6482', '#FFFBEB'],
    uiAccent: '#DC2626',
    uiAccentHover: '#B91C1C',
    uiAccentSoft: 'rgba(220, 38, 38, 0.3)',
    uiTextAccent: '#FCD34D',
    uiBorderAccent: 'rgba(251, 191, 36, 0.45)',
    uiPanelBg: 'rgba(26, 4, 8, 0.88)',
    uiCardBg: 'linear-gradient(180deg, #1E040A 0%, #140206 52%, #0D0205 100%)',
    uiCtaText: '#2A0408',
    audioScale: 'pentatonic',
  },
  aurora: {
    id: 'aurora',
    name: '星海蓝',
    subtitle: '沧海星辉 · 极光澄境',
    greeting: '星海万里，扶摇直上',
    themeSwatchHex: '#3B82F6',
    defaultFloatingElements: ['fish'],
    skyTopHex: '#020A20',
    skyMidHex: '#0A255E',
    skyAuraHex: '#2563EB',
    backgroundHex: '#040F2C',
    fogHex: '#040F2C',
    fogDensity: 0.015,
    floorHex: '#061538',
    pedestalStoneHex: '#0C2559',
    pillarLacquerHex: '#1D4ED8',
    metalPrimaryHex: '#38BDF8',
    metalSecondaryHex: '#6366F1',
    coreCrystalHex: '#2563EB',
    coreInnerHex: '#E0F2FE',
    lanternGlowHex: '#22D3EE',
    crystalColors: ['#22D3EE', '#38BDF8', '#2563EB', '#A5F3FC'],
    crystalDarkTintHex: '#071B44',
    obsidianFactor: 0.0,
    keyLightHex: '#E0F2FE',
    keyIntensity: 2.8,
    hemiSkyHex: '#60A5FA',
    hemiGroundHex: '#09183B',
    hemiIntensity: 1.2,
    rimLightHex: '#22D3EE',
    rimIntensity: 3.1,
    particlePalette: ['#38BDF8', '#22D3EE', '#60A5FA', '#A5F3FC', '#818CF8', '#FFFFFF'],
    confettiPalette: ['#38BDF8', '#22D3EE', '#60A5FA', '#818CF8', '#E0F2FE', '#FFFFFF'],
    fireworkPalette: ['#38BDF8', '#22D3EE', '#3B82F6', '#A5F3FC', '#818CF8', '#FFFFFF'],
    uiAccent: '#2563EB',
    uiAccentHover: '#1D4ED8',
    uiAccentSoft: 'rgba(37, 99, 235, 0.32)',
    uiTextAccent: '#7DD3FC',
    uiBorderAccent: 'rgba(56, 189, 248, 0.45)',
    uiPanelBg: 'rgba(5, 14, 38, 0.88)',
    uiCardBg: 'linear-gradient(180deg, #061332 0%, #040C22 52%, #020716 100%)',
    uiCtaText: '#04142B',
    audioScale: 'celesta',
  },
  carnival: {
    id: 'carnival',
    name: '幻境紫',
    subtitle: '紫气东来 · 霓虹星璇',
    greeting: '紫气东来，吉星高照',
    themeSwatchHex: '#A855F7',
    defaultFloatingElements: ['butterflies'],
    skyTopHex: '#110326',
    skyMidHex: '#360B6E',
    skyAuraHex: '#9333EA',
    backgroundHex: '#180534',
    fogHex: '#180534',
    fogDensity: 0.015,
    floorHex: '#1D073D',
    pedestalStoneHex: '#350E69',
    pillarLacquerHex: '#7E22CE',
    metalPrimaryHex: '#D8B4FE',
    metalSecondaryHex: '#EC4899',
    coreCrystalHex: '#A855F7',
    coreInnerHex: '#FAE8FF',
    lanternGlowHex: '#C084FC',
    crystalColors: ['#C084FC', '#A855F7', '#EC4899', '#818CF8'],
    crystalDarkTintHex: '#210745',
    obsidianFactor: 0.0,
    keyLightHex: '#F5E8FF',
    keyIntensity: 2.8,
    hemiSkyHex: '#C084FC',
    hemiGroundHex: '#250747',
    hemiIntensity: 1.2,
    rimLightHex: '#F472B6',
    rimIntensity: 3.1,
    particlePalette: ['#C084FC', '#E879F9', '#A855F7', '#F472B6', '#818CF8', '#FAE8FF'],
    confettiPalette: ['#D8B4FE', '#E879F9', '#A855F7', '#F472B6', '#818CF8', '#FFFFFF'],
    fireworkPalette: ['#C084FC', '#E879F9', '#A855F7', '#F472B6', '#818CF8', '#FAE8FF'],
    uiAccent: '#9333EA',
    uiAccentHover: '#7E22CE',
    uiAccentSoft: 'rgba(147, 51, 234, 0.32)',
    uiTextAccent: '#E9D5FF',
    uiBorderAccent: 'rgba(192, 132, 252, 0.48)',
    uiPanelBg: 'rgba(18, 6, 36, 0.88)',
    uiCardBg: 'linear-gradient(180deg, #1B0736 0%, #110424 52%, #0A0216 100%)',
    uiCtaText: '#1E0536',
    audioScale: 'major9',
  },
  sakura: {
    id: 'sakura',
    name: '玄曜黑',
    subtitle: '黑曜鎏金 · 暗夜极尊',
    greeting: '玄曜生辉，荣耀加冕',
    themeSwatchHex: '#18181B',
    defaultFloatingElements: ['meteors'],
    skyTopHex: '#000000',
    skyMidHex: '#0A0B10',
    skyAuraHex: '#272833',
    backgroundHex: '#020204',
    fogHex: '#020204',
    fogDensity: 0.015,
    floorHex: '#060609',
    pedestalStoneHex: '#14151C',
    pillarLacquerHex: '#18181B',
    metalPrimaryHex: '#FBBF24',
    metalSecondaryHex: '#94A3B8',
    coreCrystalHex: '#1E293B',
    coreInnerHex: '#FFFBEB',
    lanternGlowHex: '#E2E8F0',
    crystalColors: ['#334155', '#64748B', '#CBD5E1', '#FDE047'],
    crystalDarkTintHex: '#040508',
    obsidianFactor: 0.72,
    keyLightHex: '#FFFFFF',
    keyIntensity: 2.9,
    hemiSkyHex: '#94A3B8',
    hemiGroundHex: '#020204',
    hemiIntensity: 1.0,
    rimLightHex: '#F8FAFC',
    rimIntensity: 3.2,
    particlePalette: ['#FDE047', '#F8FAFC', '#CBD5E1', '#FBBF24', '#94A3B8', '#FFFFFF'],
    confettiPalette: ['#FDE047', '#F8FAFC', '#CBD5E1', '#FBBF24', '#64748B', '#FFFFFF'],
    fireworkPalette: ['#FDE047', '#F8FAFC', '#FBBF24', '#CBD5E1', '#E2E8F0', '#FFFFFF'],
    uiAccent: '#27272A',
    uiAccentHover: '#3F3F46',
    uiAccentSoft: 'rgba(161, 161, 170, 0.25)',
    uiTextAccent: '#FDE047',
    uiBorderAccent: 'rgba(228, 228, 231, 0.36)',
    uiPanelBg: 'rgba(10, 10, 14, 0.9)',
    uiCardBg: 'linear-gradient(180deg, #111116 0%, #09090D 52%, #040407 100%)',
    uiCtaText: '#18181B',
    audioScale: 'lydian',
  },
};

export const DEFAULT_PRIZES: PrizeItem[] = [
  {
    id: 'prize-grand',
    name: '盛世鎏金足金典藏礼盒',
    tierLabel: '特等奖',
    tier: 'grand',
    totalCount: 1,
    remainingCount: 1,
    accentHex: '#FBBF24',
    blessing: '万众瞩目，鸿运加冕',
  },
  {
    id: 'prize-first',
    name: '新春环游双人头等舱礼券',
    tierLabel: '一等奖',
    tier: 'first',
    totalCount: 2,
    remainingCount: 2,
    accentHex: '#EF4444',
    blessing: '吉星高照，山海同欢',
  },
  {
    id: 'prize-second',
    name: '国潮旗舰降噪影音礼盒',
    tierLabel: '二等奖',
    tier: 'second',
    totalCount: 5,
    remainingCount: 5,
    accentHex: '#FB923C',
    blessing: '喜气盈门，雅乐常伴',
  },
  {
    id: 'prize-lucky',
    name: '福气满满开运大红包',
    tierLabel: '幸运奖',
    tier: 'lucky',
    totalCount: 12,
    remainingCount: 12,
    accentHex: '#FDE047',
    blessing: '岁岁欢喜，福寿安康',
  },
];

export const DEFAULT_PARTICIPANTS: Participant[] = [
  { id: 'p-01', name: '林星辰', code: 'A001', department: '创意设计部' },
  { id: 'p-02', name: '苏晚晴', code: 'A002', department: '产品研发部' },
  { id: 'p-03', name: '顾景明', code: 'A003', department: '市场策划部' },
  { id: 'p-04', name: '沈清欢', code: 'A004', department: '视觉艺术组' },
  { id: 'p-05', name: '周子轩', code: 'A005', department: '前端架构组' },
  { id: 'p-06', name: '叶知秋', code: 'A006', department: '用户增长部' },
  { id: 'p-07', name: '陆嘉禾', code: 'A007', department: '品牌运营部' },
  { id: 'p-08', name: '夏安然', code: 'A008', department: '数据分析组' },
  { id: 'p-09', name: '陈思远', code: 'A009', department: '人工智能组' },
  { id: 'p-10', name: '唐语嫣', code: 'A010', department: '交互体验组' },
  { id: 'p-11', name: '许慕白', code: 'A011', department: '全栈工程部' },
  { id: 'p-12', name: '温若曦', code: 'A012', department: '内容生态部' },
  { id: 'p-13', name: '江亦辰', code: 'A013', department: '音频实验室' },
  { id: 'p-14', name: '韩语诺', code: 'A014', department: '海外拓展部' },
  { id: 'p-15', name: '谢明轩', code: 'A015', department: '云原生平台' },
  { id: 'p-16', name: '宋知意', code: 'A016', department: '商业化中心' },
  { id: 'p-17', name: '何清风', code: 'A017', department: '图形渲染组' },
  { id: 'p-18', name: '方锦鲤', code: 'A018', department: '活动运营组' },
  { id: 'p-19', name: '白露晞', code: 'A019', department: '客户成功部' },
  { id: 'p-20', name: '程万里', code: 'A020', department: '基础设施组' },
  { id: 'p-21', name: '乔欣悦', code: 'A021', department: '游戏动效组' },
  { id: 'p-22', name: '孟繁星', code: 'A022', department: '创新孵化部' },
  { id: 'p-23', name: '萧疏影', code: 'A023', department: '质量保障组' },
  { id: 'p-24', name: '钟灵毓', code: 'A024', department: '设计系统组' },
];
