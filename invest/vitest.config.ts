import path from "node:path";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

const web = path.join(import.meta.dirname, "apps/web");

export default defineConfig({
  test: {
    projects: [
      {
        test: {
          name: "packages",
          environment: "node",
          include: ["packages/*/test/**/*.test.ts"],
          typecheck: {
            enabled: true,
            include: ["packages/*/test/**/*.test-d.ts"],
            tsconfig: "./packages/core/tsconfig.json",
          },
        },
      },
      {
        plugins: [react()],
        resolve: {
          alias: {
            "@": path.join(web, "src"),
            // The real module throws outside a server bundle. That is its whole job.
            "server-only": path.join(web, "test/server-only.ts"),
          },
        },
        test: {
          name: "web",
          environment: "jsdom",
          include: ["apps/web/test/**/*.test.{ts,tsx}"],
          setupFiles: ["apps/web/test/setup.ts"],
          typecheck: {
            enabled: true,
            include: ["apps/web/test/**/*.test-d.tsx"],
            tsconfig: "./apps/web/tsconfig.json",
          },
        },
      },
    ],
  },
});
