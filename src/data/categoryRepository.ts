import { AppIcon, categoryLabel, DEFAULT_CATEGORIES, normalizeAppIcon } from "../domain/category";
import { normalizeName } from "../domain/people";
import { isReportGroup, normalizeReportGroup } from "../domain/reportGroup";
import { CategoryMetadata, ReportGroup } from "../domain/types";
import { database } from "./database";

export async function listCategoryMetadata(): Promise<CategoryMetadata[]> {
  const db = await database();
  const rows = await db.getAllAsync<{ name: string; icon: string; default_report_group: string; created_at: string; updated_at: string }>(
    "SELECT name, icon, default_report_group, created_at, updated_at FROM category_meta ORDER BY name COLLATE NOCASE"
  );
  return rows.map((row) => ({
    name: row.name,
    icon: normalizeAppIcon(row.icon),
    defaultReportGroup: isReportGroup(row.default_report_group) ? row.default_report_group : "expense",
    createdAt: row.created_at,
    updatedAt: row.updated_at
  }));
}

export async function upsertCategoryMetadata(name: string, icon: AppIcon, defaultReportGroup: ReportGroup) {
  const db = await database();
  await upsertCategoryMetadataInside(db, name, icon, defaultReportGroup);
}

/** Same as upsertCategoryMetadata, inside the caller's transaction. */
export async function upsertCategoryMetadataInside(db: Awaited<ReturnType<typeof database>>, name: string, icon: string, defaultReportGroup: ReportGroup) {
  icon = normalizeAppIcon(icon);
  const now = new Date().toISOString();
  const cleanName = name.trim();
  if (!cleanName) return;
  await db.runAsync(
    `INSERT INTO category_meta (name, icon, default_report_group, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(name) DO UPDATE SET
       icon = excluded.icon,
       default_report_group = excluded.default_report_group,
       updated_at = excluded.updated_at`,
    [cleanName, icon, normalizeReportGroup(defaultReportGroup === "expense" ? -1 : 1, cleanName, defaultReportGroup), now, now]
  );
}

/** Bump when DEFAULT_CATEGORIES gains names that existing users should get too. */
export const DEFAULT_CATEGORIES_VERSION = 1;
const DEFAULT_CATEGORIES_SETTING = "default_categories_version";

/**
 * Adds the default categories (icon + report group) a user does not have yet. Runs once per
 * DEFAULT_CATEGORIES_VERSION, so a default the user later removes does not come back.
 * A default is skipped when the user already has a category with the same name, ignoring
 * case and accents, in English or in Vietnamese ("groceries", "Đi chợ"): theirs is never
 * renamed, overwritten or merged.
 */
export async function seedDefaultCategoriesInside(db: Awaited<ReturnType<typeof database>>) {
  const done = await db.getFirstAsync<{ value: string }>("SELECT value FROM settings WHERE key = ?", [DEFAULT_CATEGORIES_SETTING]);
  if (Number(done?.value ?? 0) >= DEFAULT_CATEGORIES_VERSION) return 0;
  const existing = await db.getAllAsync<{ name: string }>(
    "SELECT name FROM category_meta UNION SELECT DISTINCT category AS name FROM transactions WHERE category IS NOT NULL AND category <> ''"
  );
  const taken = new Set(existing.map((row) => normalizeName(row.name)));
  const now = new Date().toISOString();
  let added = 0;
  for (const item of DEFAULT_CATEGORIES) {
    const forms = [item.name, categoryLabel(item.name, "en"), categoryLabel(item.name, "vi")].map(normalizeName);
    if (forms.some((form) => taken.has(form))) continue;
    const result = await db.runAsync(
      "INSERT OR IGNORE INTO category_meta (name, icon, default_report_group, created_at, updated_at) VALUES (?, ?, ?, ?, ?)",
      [item.name, item.icon, item.group, now, now]
    );
    if (result.changes > 0) added += 1;
    forms.forEach((form) => taken.add(form));
  }
  await db.runAsync(
    `INSERT INTO settings (key, value, updated_at) VALUES (?, ?, ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
    [DEFAULT_CATEGORIES_SETTING, String(DEFAULT_CATEGORIES_VERSION), now]
  );
  return added;
}
