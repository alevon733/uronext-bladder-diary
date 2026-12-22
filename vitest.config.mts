import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  // Vienna has clock changes, which the calculations must survive.
  test: { include: ["tests/**/*.test.ts"], env: { TZ: "Europe/Vienna" } },
});
