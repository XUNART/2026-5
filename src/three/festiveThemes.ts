import type { FestiveThemeId, Participant, PrizeItem } from '../types/lottery';

export interface FestiveThemeConfig {
  id: FestiveThemeId;
  name: string;
  subtitle: string;
  greeting: string;
  // Seamless Unified Red-Gold / Festive Atmosphere
  skyTopHex: string;
  skyMidHex: string;
  skyAuraHex: string; // Warm radial glow behind altar (replaces cheap flat horizon)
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
  // Lighting
  keyLightHex: string;
  keyIntensity: number;
  hemiSkyHex: string;
  hemiGroundHex: string;
  hemiIntensity: number;
  rimLightHex: string;
  rimIntensity: number;
  // Joyful Particle & Firework Palettes
  particlePalette: string[];
  confettiPalette: string[];
  fireworkPalette: string[];
  // UI Accent Tokens
  uiAccent: string;
  uiAccentHover: string;
  uiAccentSoft: string;
  uiTextAccent: string;
  uiBorderAccent: string;
  // Audio Harmonic Scale
  audioScale: 'pentatonic' | 'major9' | 'celesta' | 'lydian';
}

export const FESTIVE_THEMES: Record<FestiveThemeId, FestiveThemeConfig> = {
  lunar: {
    id: 'lunar',
    name: '盛世红金',
    subtitle: '朱红鎏金 · 鸿运盛典',
    greeting: '金玉满堂，鸿运当头',
    skyTopHex: '#140205',
    skyMidHex: '#2E040B',
    skyAuraHex: '#9A1B12',
    backgroundHex: '#1A0206',
    fogHex: '#1A0206',
    fogDensity: 0.015,
    floorHex: '#210308',
    pedestalStoneHex: '#3D060F',
    pillarLacquerHex: '#991B1B',
    metalPrimaryHex: '#FBBF24',
    metalSecondaryHex: '#F97316',
    coreCrystalHex: '#EF4444',
    coreInnerHex: '#FDE047',
    lanternGlowHex: '#FF6B2B',
    keyLightHex: '#FFF0C2',
    keyIntensity: 2.8,
    hemiSkyHex: '#FDBA74',
    hemiGroundHex: '#3B0509',
    hemiIntensity: 1.15,
    rimLightHex: '#FBBF24',
    rimIntensity: 3.0,
    particlePalette: ['#FDE047', '#FBBF24', '#FF453A', '#FB923C', '#FEF08A', '#F43F5E'],
    confettiPalette: ['#FBBF24', '#EF4444', '#FDE047', '#FB7185', '#F97316', '#FFFBEB'],
    fireworkPalette: ['#FDE047', '#FF2D20', '#FF9F0A', '#FBBF24', '#FF6482', '#FFFBEB'],
    uiAccent: '#DC2626',
    uiAccentHover: '#B91C1C',
    uiAccentSoft: 'rgba(220, 38, 38, 0.28)',
    uiTextAccent: '#FCD34D',
    uiBorderAccent: 'rgba(251, 191, 36, 0.42)',
    audioScale: 'pentatonic',
  },
  carnival: {
    id: 'carnival',
    name: '元宵灯会',
    subtitle: '万灯璀璨 · 彩霓游园',
    greeting: '良宵美景，喜乐长安',
    skyTopHex: '#0C041A',
    skyMidHex: '#230833',
    skyAuraHex: '#831843',
    backgroundHex: '#120521',
    fogHex: '#120521',
    fogDensity: 0.015,
    floorHex: '#160728',
    pedestalStoneHex: '#2E0D3D',
    pillarLacquerHex: '#B91C1C',
    metalPrimaryHex: '#FACC15',
    metalSecondaryHex: '#22D3EE',
    coreCrystalHex: '#FF4D8D',
    coreInnerHex: '#FDE047',
    lanternGlowHex: '#FF8A00',
    keyLightHex: '#FFF7D6',
    keyIntensity: 2.65,
    hemiSkyHex: '#F472B6',
    hemiGroundHex: '#2E1065',
    hemiIntensity: 1.15,
    rimLightHex: '#22D3EE',
    rimIntensity: 2.8,
    particlePalette: ['#FACC15', '#FF4D8D', '#22D3EE', '#FB923C', '#4ADE80', '#FDE047'],
    confettiPalette: ['#FACC15', '#FF4D8D', '#22D3EE', '#4ADE80', '#FB923C', '#FFFFFF'],
    fireworkPalette: ['#FACC15', '#FF4D8D', '#00E5FF', '#5CE65C', '#FF9F0A', '#FDE047'],
    uiAccent: '#E11D48',
    uiAccentHover: '#BE123C',
    uiAccentSoft: 'rgba(225, 29, 72, 0.25)',
    uiTextAccent: '#FDE047',
    uiBorderAccent: 'rgba(250, 204, 21, 0.42)',
    audioScale: 'major9',
  },
  aurora: {
    id: 'aurora',
    name: '锦鲤青金',
    subtitle: '翠玉流金 · 如意呈祥',
    greeting: '锦鲤跃门，顺遂安康',
    skyTopHex: '#031114',
    skyMidHex: '#07242A',
    skyAuraHex: '#0F5257',
    backgroundHex: '#04161A',
    fogHex: '#04161A',
    fogDensity: 0.015,
    floorHex: '#061B20',
    pedestalStoneHex: '#0B3038',
    pillarLacquerHex: '#9F1239',
    metalPrimaryHex: '#FBBF24',
    metalSecondaryHex: '#34D399',
    coreCrystalHex: '#10B981',
    coreInnerHex: '#FDE68A',
    lanternGlowHex: '#F59E0B',
    keyLightHex: '#FFF6D6',
    keyIntensity: 2.65,
    hemiSkyHex: '#34D399',
    hemiGroundHex: '#064E3B',
    hemiIntensity: 1.1,
    rimLightHex: '#FBBF24',
    rimIntensity: 2.8,
    particlePalette: ['#FBBF24', '#34D399', '#FB7185', '#38BDF8', '#FDE68A', '#FFFBEB'],
    confettiPalette: ['#FBBF24', '#34D399', '#EF4444', '#38BDF8', '#FDE047', '#FFFFFF'],
    fireworkPalette: ['#34D399', '#FDE047', '#FB7185', '#38BDF8', '#FBBF24', '#FFFBEB'],
    uiAccent: '#059669',
    uiAccentHover: '#047857',
    uiAccentSoft: 'rgba(5, 150, 105, 0.26)',
    uiTextAccent: '#FCD34D',
    uiBorderAccent: 'rgba(251, 191, 36, 0.42)',
    audioScale: 'celesta',
  },
  sakura: {
    id: 'sakura',
    name: '国风桃夭',
    subtitle: '桃粉映金 · 春意盎然',
    greeting: '花开富贵，吉星高照',
    skyTopHex: '#180511',
    skyMidHex: '#3E0B26',
    skyAuraHex: '#9D174D',
    backgroundHex: '#1F0616',
    fogHex: '#1F0616',
    fogDensity: 0.015,
    floorHex: '#230719',
    pedestalStoneHex: '#43112D',
    pillarLacquerHex: '#BE123C',
    metalPrimaryHex: '#FDE047',
    metalSecondaryHex: '#F472B6',
    coreCrystalHex: '#F472B6',
    coreInnerHex: '#FDE047',
    lanternGlowHex: '#FB7185',
    keyLightHex: '#FFF0E6',
    keyIntensity: 2.65,
    hemiSkyHex: '#F9A8D4',
    hemiGroundHex: '#4C0519',
    hemiIntensity: 1.15,
    rimLightHex: '#FBBF24',
    rimIntensity: 2.8,
    particlePalette: ['#F472B6', '#FDE047', '#FB7185', '#FB923C', '#FBCFE8', '#FFFBEB'],
    confettiPalette: ['#F472B6', '#FDE047', '#EF4444', '#FB923C', '#FBCFE8', '#FFFFFF'],
    fireworkPalette: ['#F472B6', '#FDE047', '#FB7185', '#FBBF24', '#FB923C', '#FFFBEB'],
    uiAccent: '#DB2777',
    uiAccentHover: '#BE185D',
    uiAccentSoft: 'rgba(219, 39, 119, 0.26)',
    uiTextAccent: '#FDE047',
    uiBorderAccent: 'rgba(253, 224, 71, 0.42)',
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
