import { defineConfig, devices } from "@playwright/test";

// Runs against the exported app, as patients get it. Build it first: npm run build
export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  reporter: "list",
  use: {
    baseURL: "http://localhost:3000",
    ...devices["Pixel 7"],
    locale: "en-GB",
    timezoneId: "Europe/Vienna",
  },
  webServer: { command: "npm start", url: "http://localhost:3000", reuseExistingServer: true },
});
