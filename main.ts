// POSTS.json validator and copier for make.fun's boost-x-daily-20261216-2000 entry (Node 22, standard library only).
//
// The entry is @postduluaja's quotes of make.fun's newest posts on x.com/makefunai; the house reads POSTS.json from the
// repository and the posts' counts from X. This program checks the list before it is copied to /output, so a broken
// list fails here, loudly, rather than at the house's gate:
//   - {"posts": [...]} with 1 to 4 items, each an x.com / twitter.com status address with an all-digit id;
//   - no post named twice (the same id in any form of its address).
// The bounty's time window is only reported as a warning: an id outside it never fails the run.
//
// Outside the grader's container, MAKEFUN_BOT_DIR and MAKEFUN_OUTPUT_DIR stand in for /bot and /output:
//   mkdir -p out && MAKEFUN_BOT_DIR=. MAKEFUN_OUTPUT_DIR=out node main.ts

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const BOT_DIR = process.env.MAKEFUN_BOT_DIR ?? '/bot';
const OUTPUT_DIR = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
const MAX_POSTS = 4;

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
for (const [i, url] of posts.entries()) {
  if (typeof url !== 'string') fail(`item ${i + 1} is not a string`);
  const m = STATUS_URL.exec(url);
  if (!m) fail(`item ${i + 1} is not an x.com status address: ${url}`);
  if (seen.has(m[1])) fail(`item ${i + 1} names post ${m[1]} a second time`);
  seen.add(m[1]);
}

mkdirSync(OUTPUT_DIR, { recursive: true });
writeFileSync(join(OUTPUT_DIR, 'POSTS.json'), raw);
console.log(`POSTS.json: ${posts.length} post(s) checked and copied to ${OUTPUT_DIR}`);
