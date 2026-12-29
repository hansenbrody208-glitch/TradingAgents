"use server";

import { DEFAULT_SETTINGS, type Palette, saveSettings, withUser } from "@invest/db";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getDatabase } from "@/server/database";
import { requireViewer } from "@/server/viewer";

const palettes: Record<Palette, true> = { standard: true, colorblind: true };
const palette = z.enum(Object.keys(palettes) as [Palette, ...Palette[]]).catch(DEFAULT_SETTINGS.palette);

export async function savePalette(form: FormData): Promise<void> {
  const { userId } = await requireViewer();
  await withUser(await getDatabase(), userId, (tx) =>
    saveSettings(tx, { palette: palette.parse(form.get("palette")) }),
  );
  // The colors are set on the outermost layout.
  revalidatePath("/", "layout");
}
