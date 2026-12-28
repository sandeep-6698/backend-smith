import fs from "fs";
import os from "os";
import path from "path";

const REGISTRY_URL = "https://registry.npmjs.org/backend-smith/latest";
const CHECK_EVERY_MS = 24 * 60 * 60 * 1000;
const TIMEOUT_MS = 1500;

type Cache = { checkedAt: number; latest?: string };

export const isNewer = (latest: string, current: string): boolean => {
  const toParts = (version: string) => version.split("-")[0].split(".").map(Number);
  const a = toParts(latest);
  const b = toParts(current);
  for (let i = 0; i < 3; i++) {
    if (a[i] !== b[i]) return a[i] > b[i];
  }
  return false;
};

/** Latest published version, asking the registry at most once a day. */
const getLatestVersion = async (cacheFile: string): Promise<string | undefined> => {
  let cache: Cache = { checkedAt: 0 };
  try {
    cache = JSON.parse(fs.readFileSync(cacheFile, "utf-8"));
  } catch {
    // no cache yet
  }
  if (Date.now() - cache.checkedAt < CHECK_EVERY_MS) return cache.latest;

  let latest = cache.latest;
  try {
    const response = await fetch(REGISTRY_URL, { signal: AbortSignal.timeout(TIMEOUT_MS) });
    if (response.ok) latest = ((await response.json()) as { version?: string }).version;
  } catch {
    // offline or slow registry: try again tomorrow
  }
  try {
    fs.writeFileSync(cacheFile, JSON.stringify({ checkedAt: Date.now(), latest }));
  } catch {
    // read-only home directory
  }
  return latest;
};

/** Prints a notice to stderr when a newer release exists. Never fails the command. */
export const notifyIfOutdated = async (
  current: string,
  cacheFile = path.join(os.homedir(), ".backend-smith-update.json")
): Promise<void> => {
  if (process.env.CI || process.env.NO_UPDATE_NOTIFIER) return;

  const latest = await getLatestVersion(cacheFile);
  if (!latest || !isNewer(latest, current)) return;

  console.warn(
    `\nUpdate available: backend-smith ${current} → ${latest}\nRun: npm install -g backend-smith@latest\n`
  );
};
