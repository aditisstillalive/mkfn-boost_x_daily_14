// Draft checker for POST_TEXT.md (boost-x-daily-20261216-2000): run it before anything is posted.
// usage: node tools/drafts.mjs [POST_TEXT.md]
//
// A draft is a "**Q<n>.**" heading naming the make.fun post it quotes (an x.com/makefunai/status/<id> link), then its
// text as "> " lines (one post; lines joined with newlines), then a "[Quote it](...)" link. Each draft must have:
//   - X-weighted length, counting the quote link X appends (23 + a space), at most 280 and inside 185-215;
//   - three lines: an opener with no question in it, "@makefunai <play code>", and a closing question;
//   - exactly one "?", at the very end; "lo", never "lu"; an opener whose first word no other draft's opener shares;
//   - @makefunai as a whole word and one of this bounty's 4 play codes, each code used once across the set;
//   - a quoted post at or above the pool floor, each quoted once across the set;
//   - word overlap under 25% with every post this account's entries _09 to _13 wrote and with the other drafts,
//     words read the way the house compares them (links, make.fun, @mentions and play codes set aside, case and
//     punctuation ignored); overlap = shared distinct words / distinct words of both.
// At most one "wkwk" across the set. The Quote-it link must be exactly the one this tool builds.
import { readFileSync } from 'node:fs';

const FILE = process.argv[2] ?? new URL('../POST_TEXT.md', import.meta.url).pathname;
const FLOOR = 2130763312912814529n;
const CODES = [
  'makefun-camp-waxwing-barnacle',
  'makefun-ferret-tundra-snorkel',
  'makefun-raven-rapids-tealeaf',
  'makefun-spaniel-geranium-nickel',
];
const PAST = ['09', '10', '11', '12', '13'].map((n) => `${process.env.HOME}/workspace/mkfn-boost_x_daily_${n}/POST_TEXT.md`);
const BAND = [185, 215];
const MAX_OVERLAP = 0.25;
const URL_RE = /https?:\/\/\S+/g;
const CODE_RE = /makefun-[a-z]+-[a-z]+-[a-z]+/gi;

// X's weighting: a link counts 23, Latin and general punctuation 1, everything else (CJK, emoji) 2.
function xLength(text) {
  let n = 0;
  for (const ch of text.replace(URL_RE, () => { n += 23; return ''; })) {
    const c = ch.codePointAt(0);
    n += c <= 0x10ff || (c >= 0x2000 && c <= 0x200d) || (c >= 0x2010 && c <= 0x201f) || (c >= 0x2032 && c <= 0x2037) ? 1 : 2;
  }
  return n;
}

function wordSet(text) {
  const bare = text.replace(URL_RE, ' ').replace(CODE_RE, ' ').replace(/@\w+/g, ' ').replace(/\bmake\.fun\b/gi, ' ').toLowerCase();
  return new Set(bare.match(/[\p{L}\p{N}$][\p{L}\p{N}$.,']*[\p{L}\p{N}]|[\p{L}\p{N}]/gu) ?? []);
}

function overlap(a, b) {
  const shared = [...a].filter((w) => b.has(w));
  return { share: shared.length / (new Set([...a, ...b]).size || 1), shared };
}

// Posts an earlier entry wrote: every run of "> " lines, minus templates with [placeholders] that were never posted.
function pastPosts(file) {
  let text;
  try { text = readFileSync(file, 'utf8'); } catch { return []; }
  const out = [];
  let cur = null;
  for (const line of [...text.split('\n'), '']) {
    if (line.startsWith('> ')) (cur ??= []).push(line.slice(2));
    else if (cur) { out.push(cur.join('\n')); cur = null; }
  }
  return out.filter((t) => !/\[[^\]]+\]/.test(t)).map((t) => ({ from: file.split('/').at(-2).replace('mkfn-boost_x_daily_', '_'), text: t }));
}

function readDrafts(text) {
  const lines = text.split('\n');
  const drafts = [];
  for (let i = 0; i < lines.length; i++) {
    const head = /^\*\*(Q\d+)\.\*\*/.exec(lines[i]);
    if (!head) continue;
    let j = i, heading = '';
    while (j < lines.length && lines[j].trim() !== '') heading += lines[j++] + ' ';
    const quoted = /https:\/\/x\.com\/makefunai\/status\/(\d+)/.exec(heading);
    while (j < lines.length && !lines[j].startsWith('> ')) j++;
    const body = [];
    while (j < lines.length && lines[j].startsWith('> ')) body.push(lines[j++].slice(2));
    const link = /\[Quote it\]\((\S+)\)/.exec(lines.slice(j, j + 3).join('\n'));
    drafts.push({ name: head[1], id: quoted?.[1], url: quoted?.[0], text: body.join('\n'), link: link?.[1] });
  }
  return drafts;
}

const drafts = readDrafts(readFileSync(FILE, 'utf8'));
const past = PAST.flatMap(pastPosts);
const usedCodes = new Map(), usedPosts = new Map(), openers = new Map();
let wkwk = 0, failing = 0;

for (const d of drafts) {
  const problems = [];
  if (!d.id) problems.push('no make.fun post linked in its heading');
  else {
    if (BigInt(d.id) < FLOOR) problems.push(`${d.id} is below the pool floor`);
    if (usedPosts.has(d.id)) problems.push(`quotes the same post as ${usedPosts.get(d.id)}`);
    usedPosts.set(d.id, d.name);
  }
  const len = xLength(d.text) + 24;
  if (len > 280) problems.push(`too long: ${len}/280`);
  else if (len < BAND[0] || len > BAND[1]) problems.push(`outside ${BAND[0]}-${BAND[1]}: ${len}`);

  const lines = d.text.split('\n');
  if (lines.length !== 3) problems.push(`${lines.length} lines; wants opener, tag+code, question`);
  if (lines[0]?.includes('?')) problems.push('the opener asks a question');
  if (!/^@makefunai makefun-[a-z]+-[a-z]+-[a-z]+$/.test(lines[1] ?? '')) problems.push('line 2 is not "@makefunai <code>"');
  const first = (lines[0] ?? '').toLowerCase().split(/\s+/)[0];
  if (openers.has(first)) problems.push(`opens with "${first}" like ${openers.get(first)}`);
  openers.set(first, d.name);

  if (!/(^|[^\w])@makefunai(?!\w)/i.test(d.text)) problems.push('no @makefunai tag');
  const codes = d.text.match(CODE_RE) ?? [];
  if (codes.length !== 1 || !CODES.includes(codes[0])) problems.push(`wants one of the 4 play codes, has ${codes.join(', ') || 'none'}`);
  else if (usedCodes.has(codes[0])) problems.push(`code already used by ${usedCodes.get(codes[0])}`);
  else usedCodes.set(codes[0], d.name);

  const marks = (d.text.match(/\?/g) ?? []).length;
  if (marks !== 1 || !d.text.trimEnd().endsWith('?')) problems.push(`${marks} "?"; wants exactly one, at the end`);
  if (/\blu\b/i.test(d.text)) problems.push('"lu": the voice uses "lo"');
  wkwk += (d.text.match(/wkwk/gi) ?? []).length;

  const mine = wordSet(d.text);
  let worst = { share: 0, shared: [], from: '-' };
  for (const p of [...past, ...drafts.filter((o) => o !== d).map((o) => ({ from: o.name, text: o.text }))]) {
    const o = overlap(mine, wordSet(p.text));
    if (o.share > worst.share) worst = { ...o, from: p.from };
  }
  if (worst.share >= MAX_OVERLAP) problems.push(`overlap ${Math.round(worst.share * 100)}% with ${worst.from}`);

  const intent = `https://x.com/intent/post?text=${encodeURIComponent(d.text)}&url=${encodeURIComponent(d.url ?? '')}`;
  if (d.link !== intent) problems.push('Quote-it link missing or stale (right one below)');

  if (problems.length) failing++;
  console.log(`${d.name} -> ${d.id} | ${len}/280 | max overlap ${Math.round(worst.share * 100)}% vs ${worst.from} [${worst.shared.join(' ')}]`);
  console.log(problems.length ? `  PROBLEMS: ${problems.join('; ')}` : '  ok');
  console.log(`  ${intent}`);
}
if (wkwk > 1) { console.log(`"wkwk" ${wkwk} times across the set; at most once`); failing++; }
if (drafts.length < 1 || drafts.length > 4) { console.log(`${drafts.length} drafts; 1 to 4 wanted`); failing++; }
console.log(`${past.length} earlier posts compared; ${failing ? `${failing} problem(s)` : `${drafts.length} drafts ok`}`);
process.exit(failing ? 1 : 0);
