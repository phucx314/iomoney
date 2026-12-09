import * as BackgroundTask from "expo-background-task";
import * as TaskManager from "expo-task-manager";
import { markDatabaseActivity } from "../data/database";
import { initDb } from "../data/db";
import { runAutoBackupIfDue } from "../data/autoBackup";
import { loadSavedLanguage } from "../i18n";

/**
 * Fallback for the daily backup: Android WorkManager wakes the app roughly every 12 hours.
 * It is not on a schedule (the system decides), so the main trigger is opening the app;
 * this only covers days the app is never opened. Same rules: once per local day, skipped
 * when nothing changed, locked against a run already in progress.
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
    await runAutoBackupIfDue();
    return BackgroundTask.BackgroundTaskResult.Success;
  } catch {
    return BackgroundTask.BackgroundTaskResult.Failed;
  } finally {
    markDatabaseActivity("backgroundTask", false);
  }
});

export async function syncBackgroundBackup(enabled: boolean) {
  try {
    const registered = await TaskManager.isTaskRegisteredAsync(AUTO_BACKUP_TASK);
    if (enabled && !registered) await BackgroundTask.registerTaskAsync(AUTO_BACKUP_TASK, { minimumInterval: 12 * 60 });
    if (!enabled && registered) await BackgroundTask.unregisterTaskAsync(AUTO_BACKUP_TASK);
  } catch {
    // Background work unavailable (e.g. Expo Go): the open-the-app trigger still runs.
  }
}
