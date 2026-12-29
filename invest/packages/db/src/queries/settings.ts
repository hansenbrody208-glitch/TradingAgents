import { type palette as paletteEnum, userSettings } from "../schema/index";
import type { Transaction } from "../session";

export type Palette = (typeof paletteEnum.enumValues)[number];

export interface UserSettings {
  readonly palette: Palette;
}

export const DEFAULT_SETTINGS: UserSettings = { palette: "standard" };

export async function readSettings(tx: Transaction): Promise<UserSettings> {
  const [row] = await tx.select({ palette: userSettings.palette }).from(userSettings).limit(1);
  return row ?? DEFAULT_SETTINGS;
}

export async function saveSettings(tx: Transaction, { palette }: UserSettings): Promise<void> {
  const updatedAt = new Date();
  await tx
    .insert(userSettings)
    .values({ palette, updatedAt })
    .onConflictDoUpdate({ target: userSettings.userId, set: { palette, updatedAt } });
}
