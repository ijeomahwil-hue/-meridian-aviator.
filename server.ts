import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import dotenv from 'dotenv';
import express, {type NextFunction, type Request, type Response} from 'express';
import type {
  AdminOverviewResponse,
  IndicatorRecord,
  RiskBand,
  SessionRecord,
  TelegramUserProfile,
  UserStateResponse,
} from './src/types/meridian.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const DAILY_FREE_LIMIT = 9;
const PREMIUM_PRICE_NAIRA = 5000;
const DATA_DIR = path.resolve(__dirname, 'data');
const DB_PATH = path.join(DATA_DIR, 'meridian-db.json');

interface PersistedDatabase {
  users: Record<string, TelegramUserProfile>;
  sessions: SessionRecord[];
  indicators: IndicatorRecord[];
}

function getWatDateKey(date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Africa/Lagos',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

function getWatTimeLabel(date = new Date()): string {
  return (
    new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Africa/Lagos',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    }).format(date) + ' WAT'
  );
}

function normalizeHandle(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const cleaned = trimmed.replace(/^@+/, '').replace(/[^a-zA-Z0-9_]/g, '');
  if (cleaned.length < 2 || cleaned.length > 32) return null;
  return `@${cleaned.toLowerCase()}`;
}

function readDb(): PersistedDatabase {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, {recursive: true});
    }
    if (!fs.existsSync(DB_PATH)) {
      const initial: PersistedDatabase = {
        users: {},
        sessions: [],
        indicators: [],
      };
      fs.writeFileSync(DB_PATH, JSON.stringify(initial, null, 2), 'utf8');
      return initial;
    }
    const raw = fs.readFileSync(DB_PATH, 'utf8');
    const parsed = JSON.parse(raw) as Partial<PersistedDatabase>;
    return {
      users: parsed.users && typeof parsed.users === 'object' ? parsed.users : {},
      sessions: Array.isArray(parsed.sessions) ? parsed.sessions : [],
      indicators: Array.isArray(parsed.indicators) ? parsed.indicators : [],
    };
  } catch {
    return {users: {}, sessions: [], indicators: []};
  }
}

function writeDb(db: PersistedDatabase): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, {recursive: true});
  }
  const tempPath = `${DB_PATH}.tmp`;
  fs.writeFileSync(tempPath, JSON.stringify(db, null, 2), 'utf8');
  fs.renameSync(tempPath, DB_PATH);
}

function ensureUser(
  db: PersistedDatabase,
  handle: string,
  displayName?: string,
  telegramId?: string,
): TelegramUserProfile {
  const existing = db.users[handle];
  const now = new Date().toISOString();
  if (existing) {
    existing.lastActiveAt = now;
    if (displayName && displayName.trim()) {
      existing.displayName = displayName.trim().slice(0, 48);
    }
    if (telegramId && telegramId.trim()) {
      existing.telegramId = telegramId.trim().slice(0, 32);
    }
    return existing;
  }

  const created: TelegramUserProfile = {
    handle,
    displayName: displayName?.trim().slice(0, 48) || handle.slice(1),
    telegramId: telegramId?.trim().slice(0, 32),
    isPremium: false,
    premiumGrantedAt: null,
    dailyCounts: {},
    totalGenerated: 0,
    createdAt: now,
    lastActiveAt: now,
  };
  db.users[handle] = created;
  return created;
}

function generateRandomIndicator(): {
  multiplier: number;
  band: RiskBand;
  durationSec: number;
  sampleCode: string;
} {
  // Purely random demonstration sampling across three illustrative ranges
  const roll = crypto.randomInt(0, 10000) / 10000;
  let multiplier: number;
  if (roll < 0.56) {
    multiplier = 1.05 + (crypto.randomInt(0, 940) / 1000) * 0.94;
  } else if (roll < 0.89) {
    multiplier = 2.0 + (crypto.randomInt(0, 1000) / 1000) * 2.98;
  } else {
    multiplier = 5.0 + (crypto.randomInt(0, 1000) / 1000) * 18.5;
  }
  const rounded = Math.round(multiplier * 100) / 100;
  const band: RiskBand =
    rounded < 2 ? 'Low Range' : rounded < 5 ? 'Moderate Range' : 'High Volatility';
  const durationSec = Math.round((1.4 + Math.log(rounded) * 3.1) * 10) / 10;
  const sampleCode = `RND-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
  return {multiplier: rounded, band, durationSec, sampleCode};
}

function buildUserState(db: PersistedDatabase, handle: string): UserStateResponse {
  const watDate = getWatDateKey();
  const user = ensureUser(db, handle);
  const usedToday = user.dailyCounts[watDate] ?? 0;
  const remainingToday = user.isPremium
    ? null
    : Math.max(0, DAILY_FREE_LIMIT - usedToday);

  const userSessions = db.sessions.filter((s) => s.userHandle === handle);
  const activeSession = userSessions.find((s) => s.status === 'active') ?? null;
  const recentSessions = userSessions
    .slice()
    .sort((a, b) => b.startedAt.localeCompare(a.startedAt))
    .slice(0, 12);
  const history = db.indicators
    .filter((i) => i.userHandle === handle)
    .slice()
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, 120);

  return {
    watDate,
    dailyFreeLimit: DAILY_FREE_LIMIT,
    premiumPriceNaira: PREMIUM_PRICE_NAIRA,
    passcodeRequired: Boolean(process.env.ADMIN_PASSCODE),
    user,
    usedToday,
    remainingToday,
    activeSession,
    recentSessions,
    history,
  };
}

function buildAdminOverview(db: PersistedDatabase): AdminOverviewResponse {
  const watDate = getWatDateKey();
  const usersList = Object.values(db.users)
    .map((u) => {
      const usedToday = u.dailyCounts[watDate] ?? 0;
      const hasActiveSession = db.sessions.some(
        (s) => s.userHandle === u.handle && s.status === 'active',
      );
      return {
        ...u,
        usedToday,
        remainingToday: u.isPremium
          ? null
          : Math.max(0, DAILY_FREE_LIMIT - usedToday),
        hasActiveSession,
      };
    })
    .sort((a, b) => b.lastActiveAt.localeCompare(a.lastActiveAt));

  const indicatorsToday = db.indicators.filter((i) => i.watDate === watDate).length;
  const activeSessions = db.sessions.filter((s) => s.status === 'active').length;
  const premiumUsers = usersList.filter((u) => u.isPremium).length;

  return {
    watDate,
    dailyFreeLimit: DAILY_FREE_LIMIT,
    premiumPriceNaira: PREMIUM_PRICE_NAIRA,
    stats: {
      totalUsers: usersList.length,
      premiumUsers,
      activeSessions,
      indicatorsToday,
      totalIndicatorsAllTime: db.indicators.length,
    },
    users: usersList,
    recentSessions: db.sessions
      .slice()
      .sort((a, b) => b.startedAt.localeCompare(a.startedAt))
      .slice(0, 20),
  };
}

function requireAdminPasscode(req: Request, res: Response, next: NextFunction): void {
  const configured = process.env.ADMIN_PASSCODE;
  if (!configured) {
    next();
    return;
  }
  const provided = req.header('x-admin-passcode') || '';
  if (provided !== configured) {
    res.status(401).json({error: 'Valid admin passcode required.'});
    return;
  }
  next();
}

async function startServer(): Promise<void> {
  const app = express();
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({ok: true, watDate: getWatDateKey()});
  });

  app.get('/api/state', (req, res) => {
    const handle = normalizeHandle(req.query.handle) ?? '@meridian_guest';
    const displayName =
      typeof req.query.displayName === 'string' ? req.query.displayName : undefined;
    const telegramId =
      typeof req.query.telegramId === 'string' ? req.query.telegramId : undefined;
    const db = readDb();
    ensureUser(db, handle, displayName, telegramId);
    writeDb(db);
    res.json(buildUserState(db, handle));
  });

  app.post('/api/users/select', (req, res) => {
    const handle = normalizeHandle(req.body?.handle);
    if (!handle) {
      res.status(400).json({
        error: 'Enter a valid Telegram handle (2-32 letters, numbers, or underscores).',
      });
      return;
    }
    const displayName =
      typeof req.body?.displayName === 'string' ? req.body.displayName : undefined;
    const telegramId =
      typeof req.body?.telegramId === 'string' ? req.body.telegramId : undefined;
    const db = readDb();
    ensureUser(db, handle, displayName, telegramId);
    writeDb(db);
    res.json(buildUserState(db, handle));
  });

  app.post('/api/sessions/start', (req, res) => {
    const handle = normalizeHandle(req.body?.handle) ?? '@meridian_guest';
    const db = readDb();
    ensureUser(db, handle);
    const existingActive = db.sessions.find(
      (s) => s.userHandle === handle && s.status === 'active',
    );
    if (!existingActive) {
      const now = new Date();
      const newSession: SessionRecord = {
        id: `SES-${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
        userHandle: handle,
        status: 'active',
        startedAt: now.toISOString(),
        endedAt: null,
        watDate: getWatDateKey(now),
        indicatorCount: 0,
        peakMultiplier: null,
      };
      db.sessions.push(newSession);
      writeDb(db);
    }
    res.json(buildUserState(db, handle));
  });

  app.post('/api/sessions/end', (req, res) => {
    const handle = normalizeHandle(req.body?.handle) ?? '@meridian_guest';
    const db = readDb();
    ensureUser(db, handle);
    const nowIso = new Date().toISOString();
    let changed = false;
    for (const session of db.sessions) {
      if (session.userHandle === handle && session.status === 'active') {
        session.status = 'ended';
        session.endedAt = nowIso;
        changed = true;
      }
    }
    if (changed) {
      writeDb(db);
    }
    res.json(buildUserState(db, handle));
  });

  app.post('/api/indicators/generate', (req, res) => {
    const handle = normalizeHandle(req.body?.handle) ?? '@meridian_guest';
    const db = readDb();
    const user = ensureUser(db, handle);
    const activeSession = db.sessions.find(
      (s) => s.userHandle === handle && s.status === 'active',
    );
    if (!activeSession) {
      res.status(400).json({
        error: 'Start a session before generating random indicators.',
      });
      return;
    }

    const now = new Date();
    const watDate = getWatDateKey(now);
    const usedToday = user.dailyCounts[watDate] ?? 0;

    if (!user.isPremium && usedToday >= DAILY_FREE_LIMIT) {
      res.status(429).json({
        error: `Daily free limit of ${DAILY_FREE_LIMIT} indicators reached for ${handle} (${watDate} WAT).`,
        code: 'DAILY_LIMIT_REACHED',
      });
      return;
    }

    const sample = generateRandomIndicator();
    const record: IndicatorRecord = {
      id: crypto.randomUUID(),
      sampleCode: sample.sampleCode,
      userHandle: handle,
      sessionId: activeSession.id,
      multiplier: sample.multiplier,
      band: sample.band,
      durationSec: sample.durationSec,
      watDate,
      watTimeLabel: getWatTimeLabel(now),
      createdAt: now.toISOString(),
      isRandomSimulation: true,
    };

    user.dailyCounts[watDate] = usedToday + 1;
    user.totalGenerated += 1;
    user.lastActiveAt = now.toISOString();

    activeSession.indicatorCount += 1;
    activeSession.peakMultiplier =
      activeSession.peakMultiplier === null
        ? sample.multiplier
        : Math.max(activeSession.peakMultiplier, sample.multiplier);

    db.indicators.push(record);
    if (db.indicators.length > 1000) {
      db.indicators = db.indicators.slice(-1000);
    }
    writeDb(db);

    res.json({
      indicator: record,
      state: buildUserState(db, handle),
    });
  });

  app.post('/api/admin/verify', (req, res) => {
    const configured = process.env.ADMIN_PASSCODE;
    if (!configured) {
      res.json({verified: true, passcodeRequired: false});
      return;
    }
    const provided = typeof req.body?.passcode === 'string' ? req.body.passcode : '';
    if (provided === configured) {
      res.json({verified: true, passcodeRequired: true});
      return;
    }
    res.status(401).json({verified: false, error: 'Incorrect admin passcode.'});
  });

  app.get('/api/admin/overview', requireAdminPasscode, (_req, res) => {
    const db = readDb();
    res.json(buildAdminOverview(db));
  });

  app.post('/api/admin/users', requireAdminPasscode, (req, res) => {
    const handle = normalizeHandle(req.body?.handle);
    if (!handle) {
      res.status(400).json({error: 'Invalid Telegram handle.'});
      return;
    }
    const isPremium = Boolean(req.body?.isPremium);
    const db = readDb();
    const user = ensureUser(db, handle, req.body?.displayName);
    user.isPremium = isPremium;
    user.premiumGrantedAt = isPremium ? new Date().toISOString() : null;
    writeDb(db);
    res.json(buildAdminOverview(db));
  });

  app.post('/api/admin/users/:handle/premium', requireAdminPasscode, (req, res) => {
    const handle = normalizeHandle(req.params.handle);
    if (!handle) {
      res.status(400).json({error: 'Invalid Telegram handle.'});
      return;
    }
    const db = readDb();
    const user = ensureUser(db, handle);
    const nextPremium =
      typeof req.body?.isPremium === 'boolean' ? req.body.isPremium : !user.isPremium;
    user.isPremium = nextPremium;
    user.premiumGrantedAt = nextPremium ? new Date().toISOString() : null;
    writeDb(db);
    res.json(buildAdminOverview(db));
  });

  app.post('/api/admin/users/:handle/reset-quota', requireAdminPasscode, (req, res) => {
    const handle = normalizeHandle(req.params.handle);
    if (!handle) {
      res.status(400).json({error: 'Invalid Telegram handle.'});
      return;
    }
    const db = readDb();
    const user = ensureUser(db, handle);
    const watDate = getWatDateKey();
    user.dailyCounts[watDate] = 0;
    writeDb(db);
    res.json(buildAdminOverview(db));
  });

  app.post('/api/admin/users/:handle/end-session', requireAdminPasscode, (req, res) => {
    const handle = normalizeHandle(req.params.handle);
    if (!handle) {
      res.status(400).json({error: 'Invalid Telegram handle.'});
      return;
    }
    const db = readDb();
    const nowIso = new Date().toISOString();
    for (const session of db.sessions) {
      if (session.userHandle === handle && session.status === 'active') {
        session.status = 'ended';
        session.endedAt = nowIso;
      }
    }
    writeDb(db);
    res.json(buildAdminOverview(db));
  });

  app.delete('/api/admin/history', requireAdminPasscode, (_req, res) => {
    const db = readDb();
    db.indicators = [];
    db.sessions = db.sessions.filter((s) => s.status === 'active');
    writeDb(db);
    res.json(buildAdminOverview(db));
  });

  if (process.env.NODE_ENV !== 'production') {
    const {createServer: createViteServer} = await import('vite');
    const vite = await createViteServer({
      server: {middlewareMode: true},
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Meridian Aviator Dashboard listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Meridian server:', err);
  process.exit(1);
});
