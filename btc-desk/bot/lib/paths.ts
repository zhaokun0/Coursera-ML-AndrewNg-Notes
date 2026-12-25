import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));

export const projectRoot = path.resolve(here, "../..");

export const livePaperRoot = "/home/ubuntu/btc_paper";

export function resolvePaperFile(liveRelative: string, bundledName: string): {
  path: string;
  source: "live" | "bundled";
} {
  const live = path.join(livePaperRoot, liveRelative);
  if (existsSync(live)) {
    return { path: live, source: "live" };
  }
  return { path: path.join(projectRoot, "data", bundledName), source: "bundled" };
}
