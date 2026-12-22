import { execFileSync } from "node:child_process";
import type { NextConfig } from "next";
import { releaseDate, version } from "./package.json";

/** The commit this is built from. The server's Docker build has no Git folder, so its script passes the commit on. */
function commit(): string {
  if (process.env.BUILD_COMMIT) return process.env.BUILD_COMMIT;
  try {
    return execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
  } catch {
    return "";
  }
}

// Static pages only: every screen has to open offline, and the app has no server of its own.
const nextConfig: NextConfig = {
  output: "export",
  env: { NEXT_PUBLIC_APP_VERSION: version, NEXT_PUBLIC_BUILD: commit().slice(0, 6), NEXT_PUBLIC_RELEASE_DATE: releaseDate },
};

export default nextConfig;
