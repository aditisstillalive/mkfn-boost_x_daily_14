// POSTS.json validator and copier for make.fun's boost-x-daily-20261216-2000 entry (Node 22, standard library only).
//
// The entry is @postduluaja's quotes of make.fun's newest posts on x.com/makefunai; the house reads POSTS.json from the
// repository and the posts' counts from X. This program checks the list before it is copied to /output, so a broken
// list fails here, loudly, rather than at the house's gate:
//   - {"posts": [...]} with 1 to 4 items, each an x.com / twitter.com status address with an all-digit id;
//   - no post named twice (the same id in any form of its address);
//   - every post from one X account (when the addresses name a handle), and never by @makefunai;
//   - the starter's "<handle>/<id>" placeholder named as such, so it is never mistaken for a typo.
// The bounty's time window (2026-12-16T20:00Z to 2026-12-17T20:00Z) is read from each id's snowflake timestamp and only
// reported as a warning on stderr: an id outside it never fails the run, since the house's gate is the one that decides.
// The copy written to the output folder is POSTS.json's own bytes, so two runs always write the same bytes.
//
// Outside the grader's container, MAKEFUN_BOT_DIR and MAKEFUN_OUTPUT_DIR stand in for /bot and /output:
//   mkdir -p out && MAKEFUN_BOT_DIR=. MAKEFUN_OUTPUT_DIR=out node main.ts

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const BOT_DIR = process.env.MAKEFUN_BOT_DIR ?? '/bot';
const OUTPUT_DIR = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
const MAX_POSTS = 4;
const OPENS = Date.parse('2026-12-16T20:00:00.000Z');
const CLOSES = Date.parse('2026-12-17T20:00:00.000Z');
const TWITTER_EPOCH = 1288834974657n;

// An X status id is a snowflake: its top bits are milliseconds since X's epoch.
function postedAt(id: string): number {
  return Number((BigInt(id) >> 22n) + TWITTER_EPOCH);
}

const STATUS_URL = /^https:\/\/(?:(?:www|mobile)\.)?(?:x|twitter)\.com\/(?:[A-Za-z0-9_]{1,15}\/status|i\/web\/status)\/(\d+)(?:[?#].*)?$/;

function fail(msg: string): never {
  console.error(`POSTS.json: ${msg}`);
  process.exit(1);
}

let raw: string;
try {
  raw = readFileSync(join(BOT_DIR, 'POSTS.json'), 'utf8');
} catch (err) {
  fail(`could not be read from ${BOT_DIR}: ${(err as Error).message}`);
}

let doc: unknown;
try {
  doc = JSON.parse(raw);
} catch (err) {
  fail(`is not valid JSON: ${(err as Error).message}`);
}

const posts = (doc as { posts?: unknown })?.posts;
if (!Array.isArray(posts)) fail('needs the list form {"posts": [...]}');
if (posts.length < 1 || posts.length > MAX_POSTS) fail(`names ${posts.length} posts; 1 to ${MAX_POSTS} are allowed`);

const seen = new Set<string>();
let account: string | undefined;
for (const [i, url] of posts.entries()) {
  const n = i + 1;
  if (typeof url !== 'string') fail(`item ${n} is not a string`);
  if (url.includes('<handle>') || url.includes('<id>')) fail(`item ${n} is still the starter's placeholder; list your posts' addresses`);
  const m = STATUS_URL.exec(url.trim());
  if (!m) fail(`item ${n} is not an x.com status address: ${url}`);
  const id = m[1];
  if (seen.has(id)) fail(`item ${n} names post ${id} a second time`);
  seen.add(id);

  const handle = /\.com\/([A-Za-z0-9_]{1,15})\/status\//.exec(url)?.[1]?.toLowerCase();
  if (handle === 'makefunai') fail(`item ${n} is make.fun's own post; list your quotes of it instead`);
  if (handle && account && handle !== account) fail(`item ${n} is by @${handle}, item 1 by @${account}: all posts come from one account`);
  account ??= handle;

  const at = postedAt(id);
  if (at < OPENS || at >= CLOSES) console.error(`warning: post ${id} reads as made ${new Date(at).toISOString()}, outside the bounty's window`);
}

mkdirSync(OUTPUT_DIR, { recursive: true });
writeFileSync(join(OUTPUT_DIR, 'POSTS.json'), raw);
console.log(`POSTS.json: ${posts.length} post(s) checked and copied to ${OUTPUT_DIR}`);
