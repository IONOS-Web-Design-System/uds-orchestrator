#!/usr/bin/env node
/**
 * Guard — every `<!-- codegen:omit -->` … `<!-- /codegen:omit -->` block in the skills is well formed.
 *
 * WHY. Codegen context diet phase A: the skills hide text from agent-svc's one-shot codegen prompt by wrapping it in
 * these two markers (agent-svc `src/agents/codegenOmit.ts` strips each block at load time; image-svc's craft loader and
 * the moderator's planner loader drop only the two marker LINES and read what they wrap). agent-svc's matcher ignores
 * markdown: a marker inside a code fence or a code span still counts, and a malformed block (an opener without its
 * closer, a second opener before the closer, a stray closer) FAILS OPEN — agent-svc keeps the whole file and only logs
 * a warning, so the hidden text silently reappears in every prompt. The other two readers drop only a marker that is
 * a line of its own. Nothing in agent-svc's CI sees a skills edit, so this guard is where a bad marker is caught.
 *
 * THE RULES, per `*.md` file under `skills/` (node_modules skipped):
 *   1. A marker is a line of its own, spelled exactly `<!-- codegen:omit -->` or `<!-- /codegen:omit -->` (surrounding
 *      whitespace allowed). A marker inside a line of prose, or inside a code span, is a violation: agent-svc would
 *      still match it, and the other readers would not drop it.
 *   2. Never inside a fenced code block (``` or ~~~): agent-svc would hide part of the example.
 *   3. Balanced and never nested: every opener is closed before the next opener, and no closer comes without one.
 *
 * Exit codes: 0 green, 1 violation, 2 cannot determine (no `*.md` read — "read nothing" is never "clean").
 *
 * Usage:
 *   node scripts/check-codegen-omit.mjs               # the tree (SKILLS_DIR=<dir> scans another tree)
 *   node scripts/check-codegen-omit.mjs --self-test   # every rule above fails on its own fixture
 *   node scripts/check-codegen-omit.mjs --verbose
 */
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SKILLS = process.env.SKILLS_DIR ?? join(ROOT, 'skills');
/** Paths are reported from the skills folder's parent, so a SKILLS_DIR tree reads like the repo's own. */
const SHOWN = (f) => relative(dirname(SKILLS), f);
const VERBOSE = process.argv.includes('--verbose');

/** What agent-svc's codegenOmit.ts matches (whitespace allowed inside the comment). */
const ANY_MARKER = /<!--\s*(\/?)codegen:omit\s*-->/g;
const OPENER = '<!-- codegen:omit -->';
const CLOSER = '<!-- /codegen:omit -->';
const FENCE = /^[ \t]{0,3}(`{3,}|~{3,})(.*)$/;

/** Every violation in one file's text, as `line N: …`; `pairs` counts the well-formed blocks. */
export function scan(text) {
  const problems = [];
  let pairs = 0;
  let open = -1; // line number of the unclosed opener, -1 when none
  let balanceBroken = false; // agent-svc gives up on the file at the first break; so does this count
  let fence = null; // the opening fence run while inside a fenced code block
  const lines = text.split(/\r?\n/);
  lines.forEach((line, i) => {
    const n = i + 1;
    const f = FENCE.exec(line);
    const inFence = fence !== null;
    if (inFence) {
      if (f && f[1][0] === fence[0] && f[1].length >= fence.length && f[2].trim() === '') fence = null;
    } else if (f) {
      fence = f[1];
    }
    for (const m of line.matchAll(ANY_MARKER)) {
      const closer = m[1] === '/';
      const canonical = closer ? CLOSER : OPENER;
      const before = line.slice(0, m.index);
      if (inFence) problems.push(`line ${n}: a codegen:omit marker inside a fenced code block`);
      else if ((before.match(/`/g) ?? []).length % 2 === 1) problems.push(`line ${n}: a codegen:omit marker inside a code span`);
      else if (line.trim() !== canonical) problems.push(`line ${n}: a codegen:omit marker must be a line of its own, spelled exactly \`${canonical}\``);
      if (balanceBroken) continue;
      if (!closer) {
        if (open >= 0) { problems.push(`line ${n}: a codegen:omit opener nested inside the block opened at line ${open}`); balanceBroken = true; }
        else open = n;
      } else if (open < 0) {
        problems.push(`line ${n}: a codegen:omit closer without an opener`); balanceBroken = true;
      } else {
        pairs += 1;
        open = -1;
      }
    }
  });
  if (!balanceBroken && open >= 0) problems.push(`line ${open}: a codegen:omit opener never closed (agent-svc would keep the whole file)`);
  return { problems, pairs: balanceBroken ? 0 : pairs };
}

const SELF_TEST = [
  // [name, text, problems, pairs] — `pairs` counts the blocks agent-svc would strip (every marker counts for balance,
  // as it does there, wherever it stands); one problem per misplaced marker, plus one for a broken balance.
  ['a well-formed block', `a\n${OPENER}\nhidden\n${CLOSER}\nb\n`, 0, 1],
  ['two blocks, the marker with surrounding whitespace', `  ${OPENER}\nx\n${CLOSER}  \n\n${OPENER}\ny\n${CLOSER}`, 0, 2],
  ['a fence inside a block is content', `${OPENER}\n\`\`\`tsx\nconst a = 1;\n\`\`\`\n${CLOSER}\n`, 0, 1],
  ['unterminated', `${OPENER}\nhidden to the end of the file\n`, 1, 0],
  ['nested', `${OPENER}\na\n${OPENER}\nb\n${CLOSER}\n${CLOSER}\n`, 1, 0],
  ['a stray closer', `a\n${CLOSER}\n`, 1, 0],
  ['a marker inside a line of prose', `Some prose ${OPENER} more prose\n${CLOSER}\n`, 1, 1],
  ['a marker in a code span (and so unterminated)', `Write \`${OPENER}\` to hide a section.\n`, 2, 0],
  ['code spans alone on their lines', `\`${OPENER}\`\nhidden\n\`${CLOSER}\`\n`, 2, 1],
  ['markers in a fenced code block', `\`\`\`md\n${OPENER}\nhidden\n${CLOSER}\n\`\`\`\n`, 2, 1],
  ['a marker in a ~~~ fence (and so unterminated)', `~~~\n${OPENER}\n~~~\n`, 2, 0],
  ['non-canonical spellings', `<!--codegen:omit-->\nhidden\n<!-- /codegen:omit  -->\n`, 2, 1],
];

function selfTest() {
  let failed = 0;
  for (const [name, text, wantProblems, wantPairs] of SELF_TEST) {
    const { problems, pairs } = scan(text);
    const ok = problems.length === wantProblems && pairs === wantPairs;
    if (!ok) failed += 1;
    console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}: ${problems.length} problem(s), ${pairs} pair(s)` +
      `${ok ? '' : ` — want ${wantProblems} problem(s), ${wantPairs} pair(s)`}${problems.length ? `\n       ${problems.join('\n       ')}` : ''}`);
  }
  if (failed) { console.error(`SELF-TEST FAILED: ${failed} of ${SELF_TEST.length} fixtures`); process.exit(1); }
  console.log(`self-test OK — ${SELF_TEST.length} fixtures`);
  process.exit(0);
}

function walk(dir, out) {
  for (const entry of readdirSync(dir)) {
    if (entry === 'node_modules' || entry.startsWith('.')) continue;
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) walk(full, out);
    else if (entry.endsWith('.md')) out.push(full);
  }
  return out;
}

if (process.argv.includes('--self-test')) selfTest();

if (!existsSync(SKILLS)) { console.error(`CANNOT DETERMINE: ${SKILLS} does not exist`); process.exit(2); }
const files = walk(SKILLS, []);
if (files.length === 0) { console.error(`CANNOT DETERMINE: no *.md under ${SKILLS}`); process.exit(2); }
const problems = [];
let pairs = 0;
for (const f of files) {
  const r = scan(readFileSync(f, 'utf8'));
  pairs += r.pairs;
  for (const p of r.problems) problems.push(`${SHOWN(f)}: ${p}`);
  if (VERBOSE && r.pairs) console.log(`${SHOWN(f)}: ${r.pairs} block(s)`);
}
if (problems.length) {
  for (const p of problems) console.error(`VIOLATION: ${p}`);
  process.exit(1);
}
console.log(`OK — ${files.length} files under ${SHOWN(SKILLS)}, ${pairs} codegen:omit block(s), all well formed`);
process.exit(0);
