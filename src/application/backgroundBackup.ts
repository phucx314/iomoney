import * as BackgroundTask from "expo-background-task";
import * as TaskManager from "expo-task-manager";
import { markDatabaseActivity } from "../data/database";
import { initDb } from "../data/db";
import { AUTO_BACKUP_SETTINGS, runAutoBackupIfDue } from "../data/autoBackup";
import { getSetting } from "../data/db";
import { loadSavedLanguage } from "../i18n";
import { runSubscriptionReminders, subscriptionRemindersOn } from "./subscriptionReminders";
import { hasBills, settleBillActions, syncBillReminders } from "./billReminders";

/**
 * Background work: Android WorkManager wakes the app roughly every 12 hours (no exact alarm; the
 * system decides). It covers days the app is never opened:
 * - the daily backup's fallback (same rules: once per local day, skipped when nothing changed,
 *   locked against a run already in progress; the main trigger is opening the app);
 * - subscription reminders, when turned on (subscriptionReminders.ts);
 * - bills: "Paid" pressed on their notices is recorded, and their next reminders are handed to the
 *   phone's alarms again (billReminders.ts; the alarms themselves need no background run).
 * The task is registered while any of them is on.
 */
export const AUTO_BACKUP_TASK = "iomoney-auto-backup";

// Must run at module load (imported from index.ts) so the task exists in a headless start.
// It shares the app's one database connection (database()): nothing here opens or closes another.
TaskManager.defineTask(AUTO_BACKUP_TASK, async () => {
  // Logged with a database call that fails while it runs (see data/releasedObject.ts).
  markDatabaseActivity("backgroundTask", true);
  try {
    await initDb();
    await loadSavedLanguage();
    // Each on its own: a failed backup does not stop the reminders.
    const backup = await runAutoBackupIfDue().then(
      () => true,
      () => false
    );
    const bills = await settleBillActions()
      .then(() => syncBillReminders())
      .then(
        () => true,
        () => false
      );
    const reminders = await runSubscriptionReminders().then(
      () => true,
      () => false
    );
    return backup && reminders && bills ? BackgroundTask.BackgroundTaskResult.Success : BackgroundTask.BackgroundTaskResult.Failed;
  } catch {
    return BackgroundTask.BackgroundTaskResult.Failed;
  } finally {
    markDatabaseActivity("backgroundTask", false);
  }
});

/** Minutes between background runs at the least (the system may wait longer). */
const BACKGROUND_INTERVAL_MINUTES = 12 * 60;

/** Registers the task while the daily backup (`enabled`) or subscription reminders are on, or there are bills; unregisters it otherwise. */
export async function syncBackgroundBackup(enabled: boolean) {
  try {
    const needed = enabled || (await subscriptionRemindersOn()) || (await hasBills());
    const registered = await TaskManager.isTaskRegisteredAsync(AUTO_BACKUP_TASK);
    if (needed && !registered) await BackgroundTask.registerTaskAsync(AUTO_BACKUP_TASK, { minimumInterval: BACKGROUND_INTERVAL_MINUTES });
    if (!needed && registered) await BackgroundTask.unregisterTaskAsync(AUTO_BACKUP_TASK);
  } catch {
    // Background work unavailable (e.g. Expo Go): the open-the-app trigger still runs.
  }
}

/** syncBackgroundBackup with the backup's saved switch: after subscription reminders are turned on or off. */
export async function syncBackgroundWork() {
  await syncBackgroundBackup((await getSetting(AUTO_BACKUP_SETTINGS.enabled)) === "1");
}
