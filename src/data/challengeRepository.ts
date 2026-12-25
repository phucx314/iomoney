import {
  Challenge,
  ChallengeDay,
  ChallengeDraft,
  ChallengeKind,
  ChallengeProgress,
  ChallengeStatus,
  CHALLENGE_KINDS,
  baselineFor,
  challengeWindow,
  draftProblem,
  evaluateChallenge,
  previousWindow,
  resultOf,
  SpendingBefore,
  stillOpen
} from "../domain/challenges";
import {
  canUseTheme,
  completionsOf,
  earnedRewards,
  newRewards,
  reopenedThemes,
  RewardTheme,
  ThemeAccess,
  themeAccessMap,
  themeRewardId,
  UnlockedReward,
  unlockedRewardsOf
} from "../domain/rewards";
import { localDateKey } from "../shared/date";
import { database } from "./database";
import { SQL_DATE_KEY } from "./queryHelpers";

/**
 * Spending challenges and the rewards they unlocked (domain/challenges.ts, domain/rewards.ts).
 * Progress is read from the ledger each time; only the status and, once finished, the result are
 * saved. Challenges are only soft deleted; unlocked rewards are never removed.
 */

type Db = Awaited<ReturnType<typeof database>>;

// 2.45: new, empty tables. No existing row is touched.
export const CHALLENGES_TABLE_SQL = `
  CREATE TABLE IF NOT EXISTS challenges (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    uid TEXT NOT NULL UNIQUE,
    kind TEXT NOT NULL,
    category TEXT NOT NULL DEFAULT '',
    target REAL NOT NULL,
    baseline REAL NOT NULL DEFAULT 0,
    start_date TEXT NOT NULL,
    end_date TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'active',
    result REAL,
    finished_at TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    deleted_at TEXT
  );
  CREATE INDEX IF NOT EXISTS idx_challenges_status ON challenges(status, deleted_at);
  CREATE TABLE IF NOT EXISTS rewards_unlocked (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    reward_id TEXT NOT NULL UNIQUE,
    challenge_uid TEXT NOT NULL DEFAULT '',
    unlocked_at TEXT NOT NULL
  );
`;

/** Spending as reports count it (reportsRepository: an expense, not a transfer, not excluded). */
const SPEND = "(exclude_report = 0 AND transfer_id IS NULL AND report_group = 'expense' AND amount < 0)";

type DbChallenge = {
  id: number;
  uid: string;
  kind: string;
  category: string;
  target: number;
  baseline: number;
  start_date: string;
  end_date: string;
  status: string;
  result: number | null;
  finished_at: string | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
};

const STATUSES: ChallengeStatus[] = ["active", "completed", "failed", "cancelled"];
const isKey = (value: unknown): value is string => typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value);

function fromDb(row: DbChallenge): Challenge {
  return {
    id: row.id,
    uid: row.uid,
    kind: (CHALLENGE_KINDS as string[]).includes(row.kind) ? (row.kind as ChallengeKind) : "cap",
    category: row.category,
    target: row.target,
    baseline: row.baseline,
    startDate: row.start_date,
    endDate: row.end_date,
    status: (STATUSES as string[]).includes(row.status) ? (row.status as ChallengeStatus) : "active",
    result: row.result,
    finishedAt: row.finished_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    deletedAt: row.deleted_at
  };
}

function makeUid() {
  return `chl-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

/** Each day in a window: its spending (in `category`, or all when "") and how many rows it has. */
export async function readChallengeDaysInside(db: Db, startDate: string, endDate: string, category: string): Promise<ChallengeDay[]> {
  const rows = await db.getAllAsync<{ day: string; spend: number | null; count: number }>(
    `SELECT ${SQL_DATE_KEY} AS day,
       SUM(CASE WHEN ${SPEND} ${category ? "AND category = ?" : ""} THEN ABS(amount) ELSE 0 END) AS spend,
       COUNT(*) AS count
     FROM transactions
     WHERE deleted_at IS NULL AND ${SQL_DATE_KEY} BETWEEN ? AND ?
     GROUP BY day`,
    category ? [category, startDate, endDate] : [startDate, endDate]
  );
  return rows.map((row) => ({ day: row.day, spend: row.spend ?? 0, count: row.count }));
}

/** What the `days` days before today cost: per category (most first) and in all. */
export async function readSpendingBefore(days: number, today = localDateKey()): Promise<SpendingBefore> {
  const db = await database();
  const upcoming = challengeWindow(today, days);
  const window = previousWindow(upcoming.startDate, upcoming.endDate);
  const rows = await db.getAllAsync<{ category: string; spend: number | null }>(
    `SELECT category, SUM(ABS(amount)) AS spend
     FROM transactions
     WHERE deleted_at IS NULL AND ${SPEND} AND ${SQL_DATE_KEY} BETWEEN ? AND ?
     GROUP BY category
     ORDER BY spend DESC, category`,
    [window.startDate, window.endDate]
  );
  const byCategory = rows.map((row) => ({ category: row.category, spend: row.spend ?? 0 })).filter((row) => row.spend > 0);
  return { total: byCategory.reduce((sum, row) => sum + row.spend, 0), byCategory };
}

export async function listChallenges(): Promise<Challenge[]> {
  const db = await database();
  const rows = await db.getAllAsync<DbChallenge>("SELECT * FROM challenges WHERE deleted_at IS NULL ORDER BY start_date DESC, id DESC");
  return rows.map(fromDb);
}

export async function listUnlockedRewards(): Promise<string[]> {
  const db = await database();
  return (await db.getAllAsync<{ reward_id: string }>("SELECT reward_id FROM rewards_unlocked ORDER BY id")).map((row) => row.reward_id);
}

/**
 * Starts a challenge today. Refused (an Error) with as many running as allowed, or when the draft
 * cannot start (domain/challenges.draftProblem). A cut-down challenge keeps what the days before
 * cost as its baseline, so its goal does not move.
 */
export async function createChallenge(draft: ChallengeDraft, today = localDateKey()): Promise<Challenge> {
  const db = await database();
  const window = challengeWindow(today, draft.kind === "streak" ? draft.target : draft.days);
  const before = draft.kind === "cut_down" ? await readSpendingBefore(draft.days, today) : null;
  let created: Challenge | null = null;
  await db.withTransactionAsync(async () => {
    const active = (await db.getFirstAsync<{ count: number }>("SELECT COUNT(*) AS count FROM challenges WHERE deleted_at IS NULL AND status = 'active'"))?.count ?? 0;
    const problem = draftProblem(draft, active, before);
    if (problem) throw new Error(`challenge: ${problem}`);
    const now = new Date().toISOString();
    const uid = makeUid();
    const result = await db.runAsync(
      `INSERT INTO challenges (uid, kind, category, target, baseline, start_date, end_date, status, result, finished_at, created_at, updated_at, deleted_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'active', NULL, NULL, ?, ?, NULL)`,
      [uid, draft.kind, draft.kind === "streak" ? "" : draft.category, draft.target, draft.kind === "cut_down" ? baselineFor(draft, before) : 0, window.startDate, window.endDate, now, now]
    );
    const row = await db.getFirstAsync<DbChallenge>("SELECT * FROM challenges WHERE id = ?", [result.lastInsertRowId]);
    created = row ? fromDb(row) : null;
  });
  if (!created) throw new Error("challenge: not saved");
  return created;
}

/** Stops a running challenge (it shows with the failed ones as stopped). Nothing it earned is taken back. */
export async function giveUpChallenge(id: number) {
  const db = await database();
  const now = new Date().toISOString();
  await db.runAsync("UPDATE challenges SET status = 'cancelled', finished_at = ?, updated_at = ? WHERE id = ? AND status IN ('active', 'failed')", [now, now, id]);
}

export type ChallengeBoard = {
  challenges: Challenge[];
  /** Progress of the challenges still open (by id). */
  progress: Record<number, ChallengeProgress>;
  /** Completed challenges by kind. */
  completed: Partial<Record<ChallengeKind, number>>;
  unlocked: string[];
  /** Challenges this run marked completed. */
  justCompleted: Challenge[];
  /** Rewards this run unlocked (a theme only when it can be picked now). */
  justUnlocked: string[];
  /** Every theme's access today (domain/rewards.themeAccess): open, locked, unlocked until, locked again. */
  access: Record<string, ThemeAccess>;
  /** Reward themes this run's completions opened again ("Unlocked again"). */
  justReopened: string[];
};

/**
 * Reads every challenge, works out the open ones again from the ledger, saves the ones whose
 * status changed, and unlocks what the completions earned. Safe to run any number of times:
 * a status is only moved on from what it was, and a reward is stored once.
 */
export async function evaluateChallenges(themes: RewardTheme[], today = localDateKey()): Promise<ChallengeBoard> {
  const db = await database();
  const rows = (await db.getAllAsync<DbChallenge>("SELECT * FROM challenges WHERE deleted_at IS NULL ORDER BY start_date DESC, id DESC")).map(fromDb);
  const progress: Record<number, ChallengeProgress> = {};
  const justCompleted: Challenge[] = [];
  const now = new Date().toISOString();
  const challenges: Challenge[] = [];
  for (const challenge of rows) {
    if (!stillOpen(challenge, today)) {
      challenges.push(challenge);
      continue;
    }
    const days = await readChallengeDaysInside(db, challenge.startDate, challenge.endDate, challenge.kind === "streak" ? "" : challenge.category);
    const found = evaluateChallenge(challenge, days, today);
    progress[challenge.id] = found;
    // Over: the result is kept with it. Still open: none yet.
    const over = found.status === "completed" || today > challenge.endDate;
    const result = over ? resultOf(challenge.kind, found) : null;
    if (found.status === challenge.status && result === challenge.result) {
      challenges.push(challenge);
      continue;
    }
    const finishedAt = over ? now : null;
    const changed = await db.runAsync(
      "UPDATE challenges SET status = ?, result = ?, finished_at = ?, updated_at = ? WHERE id = ? AND status = ?",
      [found.status, result, finishedAt, now, challenge.id, challenge.status]
    );
    if (changed.changes === 0) {
      // Changed meanwhile (another run, a give-up): read again.
      const again = await db.getFirstAsync<DbChallenge>("SELECT * FROM challenges WHERE id = ?", [challenge.id]);
      if (again) challenges.push(fromDb(again));
      continue;
    }
    const saved = { ...challenge, status: found.status, result, finishedAt, updatedAt: now };
    challenges.push(saved);
    if (found.status === "completed") justCompleted.push(saved);
  }

  const completed: Partial<Record<ChallengeKind, number>> = {};
  for (const challenge of challenges) if (challenge.status === "completed") completed[challenge.kind] = (completed[challenge.kind] ?? 0) + 1;
  const have = new Set(await listUnlockedRewardsInside(db));
  const fresh = newRewards(earnedRewards(completed, themes, have), have);
  const inserted: string[] = [];
  for (const rewardId of fresh) {
    const added = await db.runAsync("INSERT OR IGNORE INTO rewards_unlocked (reward_id, challenge_uid, unlocked_at) VALUES (?, ?, ?)", [
      rewardId,
      justCompleted[justCompleted.length - 1]?.uid ?? "",
      now
    ]);
    if (added.changes > 0) inserted.push(rewardId);
  }
  // Which themes can be picked: from the completions and the badges' days, nothing stored for it.
  const rewardDays = await listRewardDaysInside(db);
  const after = completionsOf(challenges);
  const access = themeAccessMap(themes, after, rewardDays, today);
  const justReopened = justCompleted.length > 0 ? reopenedThemes(themes, completionsOf(rows), after, rewardDays, today) : [];
  // A theme reward whose badge was earned long ago but not kept up is stored, not celebrated.
  const justUnlocked = inserted.filter((id) => !id.startsWith("theme:") || themes.some((theme) => themeRewardId(theme.id) === id && canUseTheme(access[theme.id] ?? { state: "open" })));
  return { challenges, progress, completed, unlocked: [...have, ...inserted], justCompleted, justUnlocked, access, justReopened };
}

async function listRewardDaysInside(db: Db): Promise<UnlockedReward[]> {
  const rows = await db.getAllAsync<{ reward_id: string; unlocked_at: string }>("SELECT reward_id, unlocked_at FROM rewards_unlocked ORDER BY id");
  return unlockedRewardsOf(rows.map((row) => ({ rewardId: row.reward_id, unlockedAt: row.unlocked_at })));
}

async function listUnlockedRewardsInside(db: Db) {
  return (await db.getAllAsync<{ reward_id: string }>("SELECT reward_id FROM rewards_unlocked ORDER BY id")).map((row) => row.reward_id);
}

// ---------------------------------------------------------------------------
// Backup
// ---------------------------------------------------------------------------

export type ChallengeRecord = Omit<Challenge, "id">;
export type RewardRecord = { uid: string; rewardId: string; challengeUid: string; unlockedAt: string };

export async function allChallengesForExport(): Promise<ChallengeRecord[]> {
  const db = await database();
  const rows = await db.getAllAsync<DbChallenge>("SELECT * FROM challenges ORDER BY id");
  return rows.map((row) => {
    const { id: _id, ...item } = fromDb(row);
    return item;
  });
}

export async function allRewardsForExport(): Promise<RewardRecord[]> {
  const db = await database();
  const rows = await db.getAllAsync<{ reward_id: string; challenge_uid: string; unlocked_at: string }>("SELECT reward_id, challenge_uid, unlocked_at FROM rewards_unlocked ORDER BY id");
  // The reward id is the record's key (the CSV's uid column).
  return rows.map((row) => ({ uid: row.reward_id, rewardId: row.reward_id, challengeUid: row.challenge_uid, unlockedAt: row.unlocked_at }));
}

/**
 * Challenges and rewards from a backup. A challenge already here is updated only when the file's
 * copy is newer (`replace`: always, for a restore); those not in the file stay. Rewards are only
 * ever added.
 */
export async function importChallengesInside(db: Db, challenges: ChallengeRecord[], rewards: RewardRecord[], replace = false) {
  for (const item of challenges) {
    if (!item.uid || !(CHALLENGE_KINDS as string[]).includes(item.kind) || !isKey(item.startDate) || !isKey(item.endDate) || !(Number(item.target) > 0)) continue;
    const status = STATUSES.includes(item.status) ? item.status : "active";
    await db.runAsync(
      `INSERT INTO challenges (uid, kind, category, target, baseline, start_date, end_date, status, result, finished_at, created_at, updated_at, deleted_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(uid) DO UPDATE SET kind = excluded.kind, category = excluded.category, target = excluded.target, baseline = excluded.baseline,
         start_date = excluded.start_date, end_date = excluded.end_date, result = excluded.result, finished_at = excluded.finished_at,
         updated_at = excluded.updated_at, deleted_at = excluded.deleted_at,
         -- A completed challenge stays completed.
         status = CASE WHEN challenges.status = 'completed' THEN 'completed' ELSE excluded.status END
       ${replace ? "" : "WHERE excluded.updated_at > challenges.updated_at"}`,
      [
        item.uid,
        item.kind,
        typeof item.category === "string" ? item.category : "",
        Number(item.target),
        Number(item.baseline) || 0,
        item.startDate,
        item.endDate,
        status,
        typeof item.result === "number" ? item.result : null,
        item.finishedAt ?? null,
        item.createdAt || new Date().toISOString(),
        item.updatedAt || item.createdAt || new Date().toISOString(),
        item.deletedAt ?? null
      ]
    );
  }
  for (const reward of rewards) {
    const rewardId = reward.rewardId || reward.uid;
    if (!rewardId) continue;
    await db.runAsync("INSERT OR IGNORE INTO rewards_unlocked (reward_id, challenge_uid, unlocked_at) VALUES (?, ?, ?)", [
      rewardId,
      reward.challengeUid ?? "",
      reward.unlockedAt || new Date().toISOString()
    ]);
  }
}

export async function importChallenges(challenges: ChallengeRecord[], rewards: RewardRecord[]) {
  const db = await database();
  await db.withTransactionAsync(async () => {
    await importChallengesInside(db, challenges, rewards);
  });
}
