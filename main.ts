// Boost X daily 20261216 entry validator.
// Reads POSTS.json from the bot dir, checks the listed X post addresses
// (one account, 1-4 posts, distinct ids, >=10 minutes apart by snowflake
// time), then writes the same list to the output dir byte for byte.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";

const botDir = process.env.MAKEFUN_BOT_DIR ?? ".";
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? "out";

const raw = readFileSync(join(botDir, "POSTS.json"), "utf8");
const data = JSON.parse(raw) as { posts?: unknown };
if (!Array.isArray(data.posts)) throw new Error("POSTS.json: posts must be an array");
const posts = data.posts as string[];
if (posts.length < 1 || posts.length > 4)
  throw new Error(`POSTS.json: expected 1-4 posts, got ${posts.length}`);

const pattern = /^https:\/\/x\.com\/([A-Za-z0-9_]{1,15})\/status\/(\d{10,})$/;
let handle = "";
const seen = new Set<string>();
let prevMs = 0;
for (const url of posts) {
  const m = pattern.exec(url);
  if (!m) throw new Error(`POSTS.json: bad post address ${url}`);
  const who = m[1].toLowerCase();
  if (who === "makefunai") throw new Error("POSTS.json: posts must be the entrant's own");
  if (!handle) handle = who;
  if (who !== handle) throw new Error("POSTS.json: all posts must share one account");
  if (seen.has(m[2])) throw new Error(`POSTS.json: duplicate status id ${m[2]}`);
  seen.add(m[2]);
  const ms = Number(BigInt(m[2]) >> 22n) + 1288834974657; // snowflake epoch
  if (prevMs && ms - prevMs < 10 * 60 * 1000)
    throw new Error("POSTS.json: consecutive posts must be >=10 minutes apart");
  if (prevMs && ms <= prevMs) throw new Error("POSTS.json: posts must be in time order");
  prevMs = ms;
}

mkdirSync(outDir, { recursive: true });
writeFileSync(join(outDir, "POSTS.json"), raw);
console.log(`ok: ${posts.length} post(s) by @${handle}`);
