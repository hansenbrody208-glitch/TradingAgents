import "server-only";
import { type Config, type LiveSettings, parseConfig } from "./config";

let config: Config | undefined;

/** Read at run time, not at build time, so one build works everywhere and holds no secrets. */
export function getConfig(): Config {
  config ??= parseConfig(process.env);
  return config;
}

export function getLiveSettings(): LiveSettings {
  const current = getConfig();
  if (current.mode !== "live") throw new Error("This only exists in live mode");
  return current.settings;
}
