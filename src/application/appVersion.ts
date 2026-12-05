import Constants from "expo-constants";

/** The installed app's version (app.json "version"); "0.0.0" when unknown, so nothing counts as new. */
export const APP_VERSION: string = Constants.expoConfig?.version ?? "0.0.0";
