import { readSettings, withUser } from "@invest/db";
import type { Metadata } from "next";
import { signOut } from "@/app/login/actions";
import { PaletteForm } from "@/components/settings/palette-form";
import { StatusLegend } from "@/components/settings/status-legend";
import { Button } from "@/components/ui/button";
import { Panel } from "@/components/ui/panel";
import { getDatabase } from "@/server/database";
import { getConfig } from "@/server/env";
import { requireViewer } from "@/server/viewer";
import { savePalette } from "./actions";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage() {
  const { userId } = await requireViewer();
  const { palette } = await withUser(await getDatabase(), userId, readSettings);
  return (
    <>
      <h1 className="sr-only">Settings</h1>
      <div className="grid gap-x-10 gap-y-6 lg:grid-cols-2">
        <div className="space-y-6">
          <Panel id="colors" title="Gain and loss colors">
            <PaletteForm current={palette} save={savePalette} />
          </Panel>
          <ModePanel />
        </div>
        <Panel id="statuses" title="What the statuses mean">
          <StatusLegend />
          <p className="py-2 text-xs text-soft">
            Strongest first. A total takes the weakest status among the numbers it is made from. Tap any
            status to see its source and time.
          </p>
        </Panel>
      </div>
    </>
  );
}

function ModePanel() {
  const config = getConfig();
  if (config.mode === "demo") {
    return (
      <Panel id="demo" title="Demo mode">
        <p className="py-2 text-sm text-soft">
          Every company, position and price here is invented. If a symbol matches a real one, that is a
          coincidence. Changes last until the server restarts. To use your own portfolio, follow the live
          setup in README.md.
        </p>
      </Panel>
    );
  }
  return (
    <Panel id="account" title="Account">
      <div className="flex min-h-14 flex-wrap items-center justify-between gap-3 py-2 text-sm">
        <p className="text-soft">Signed in as {config.settings.OWNER_EMAIL}</p>
        <form action={signOut}>
          <Button type="submit">Sign out</Button>
        </form>
      </div>
    </Panel>
  );
}
