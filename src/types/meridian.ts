export type RiskBand = 'Low Range' | 'Moderate Range' | 'High Volatility';

export type SessionStatus = 'active' | 'ended';

export type NavTab = 'dashboard' | 'history' | 'premium' | 'admin';

export interface TelegramUserProfile {
  handle: string;
  displayName: string;
  telegramId?: string;
  isPremium: boolean;
  premiumGrantedAt: string | null;
  dailyCounts: Record<string, number>;
  totalGenerated: number;
  createdAt: string;
  lastActiveAt: string;
}

export interface SessionRecord {
  id: string;
  userHandle: string;
  status: SessionStatus;
  startedAt: string;
  endedAt: string | null;
  watDate: string;
  indicatorCount: number;
  peakMultiplier: number | null;
}

export interface IndicatorRecord {
  id: string;
  sampleCode: string;
  userHandle: string;
  sessionId: string;
  multiplier: number;
  band: RiskBand;
  durationSec: number;
  watDate: string;
  watTimeLabel: string;
  createdAt: string;
  isRandomSimulation: true;
}

export interface UserStateResponse {
  watDate: string;
  dailyFreeLimit: number;
  premiumPriceNaira: number;
  passcodeRequired: boolean;
  user: TelegramUserProfile;
  usedToday: number;
  remainingToday: number | null;
  activeSession: SessionRecord | null;
  recentSessions: SessionRecord[];
  history: IndicatorRecord[];
}

export interface AdminOverviewResponse {
  watDate: string;
  dailyFreeLimit: number;
  premiumPriceNaira: number;
  stats: {
    totalUsers: number;
    premiumUsers: number;
    activeSessions: number;
    indicatorsToday: number;
    totalIndicatorsAllTime: number;
  };
  users: Array<
    TelegramUserProfile & {
      usedToday: number;
      remainingToday: number | null;
      hasActiveSession: boolean;
    }
  >;
  recentSessions: SessionRecord[];
}
