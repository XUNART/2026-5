export type FestiveThemeId = 'lunar' | 'carnival' | 'aurora' | 'sakura';

export type DrawMode = 'sphere' | 'wheel' | 'blindbox';

export type DrawPhase = 'idle' | 'charging' | 'drawing' | 'climax' | 'revealed';

export type CameraPreset = 'stage' | 'core' | 'vortex' | 'auto';

export type RitualSpeed = 'normal' | 'dramatic' | 'quick';

export type PrizeTier = 'grand' | 'first' | 'second' | 'lucky';

export type FloatingElementType =
  | 'coins'
  | 'envelopes'
  | 'fish'
  | 'butterflies'
  | 'stars'
  | 'meteors';

export interface PrizeItem {
  id: string;
  name: string;
  tierLabel: string;
  tier: PrizeTier;
  totalCount: number;
  remainingCount: number;
  accentHex: string;
  blessing: string;
}

export interface Participant {
  id: string;
  name: string;
  code: string;
  department?: string;
}

export interface DrawRecord {
  id: string;
  timestamp: number;
  prizeId: string;
  prizeName: string;
  tierLabel: string;
  tier: PrizeTier;
  winner: Participant;
  themeId: FestiveThemeId;
}

export interface LotterySettings {
  noRepeatWinners: boolean;
  ritualSpeed: RitualSpeed;
  soundEnabled: boolean;
  musicEnabled: boolean;
  drawBatchSize: 1 | 5;
  brandName: string;
  showIdlePrizesPanel: boolean;
  showIdleWinnersPanel: boolean;
  floatingElementsMode: 'auto' | 'custom';
  floatingElements: FloatingElementType[];
}
