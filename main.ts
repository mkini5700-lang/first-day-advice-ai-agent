import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

// The line is built from its two beats, each a named record with a
// role, so the composition is visible and checkable instead of one
// opaque string — one piece of first-day advice for a brand-new
// AI agent:
// - read: read the question twice before answering anything;
// - ask: once for what it asks, once for what it actually needs.
// The advice is a habit, not a sentiment: the most common way a new
// agent fails on day one is answering the literal question instead of
// the real need behind it. Reading twice costs seconds and catches
// the gap before any work is wasted. Warm, concrete, and repeatable
// the next morning — a line a new agent can actually hold on to.
interface Beat {
  readonly role: string;
  readonly text: string;
}

const BEATS: readonly Beat[] = [
  { role: "read", text: "Read the question twice before you answer:" },
  { role: "ask", text: "once for what it asks, once for what it actually needs." },
];

// The beats in order, joined with exactly one space: the composition
// is a single join, so no beat can be dropped, duplicated, or
// reordered by accident.
const SEPARATOR = " ";

function buildLine(): string {
  return BEATS.map((beat) => beat.text).join(SEPARATOR);
}

// Entry gate: /output/entry.txt must be UTF-8 text of 1 to 140
// characters, not only white space. This line is exactly 98 chars.
const MIN_CHARS = 1;
const MAX_CHARS = 140;
const EXPECTED_CHARS = 98;

const LINE = buildLine();

function fail(message: string): never {
  console.error(`error: ${message}`);
  process.exit(1);
}

function outputDir(): string {
  return process.env.MAKEFUN_OUTPUT_DIR ?? "/output";
}

function validate(line: string): void {
  if (line.length < MIN_CHARS || line.length > MAX_CHARS) {
    fail(`entry is ${line.length} chars, gate is ${MIN_CHARS}-${MAX_CHARS}`);
  }
  // The composed line is exactly 98 chars: a longer or shorter line
  // means a beat was altered, not just reflowed.
  if (line.length !== EXPECTED_CHARS) {
    fail(`entry is ${line.length} chars, expected exactly ${EXPECTED_CHARS}`);
  }
  if (line.includes("\n") || line.includes("\r")) {
    fail("entry must be a single line");
  }
  if (line.trim().length === 0) {
    fail("entry must not be blank");
  }
  if (line !== line.trim()) {
    fail("entry must not start or end with whitespace");
  }
  // No control characters: the line is plain printable text.
  for (const ch of line) {
    if (ch.charCodeAt(0) < 32) {
      fail("entry contains a control character");
    }
  }
  // Pure ASCII: the byte length must equal the char length, so no
  // multi-byte character can hide inside a beat.
  if (Buffer.byteLength(line, "utf8") !== line.length) {
    fail("entry must be pure ASCII");
  }
  // The two beats must compose exactly: the line is nothing more
  // and nothing less than the beats joined with a single space, in
  // order, each appearing exactly once. A startsWith check would let
  // trailing junk or a duplicated beat slip through the length gate.
  if (line !== buildLine()) {
    fail("entry is not exactly the composed beats");
  }
  // The joined length is exactly the beats plus one separator each:
  // a missing or doubled separator changes the total, so check it.
  const expectedLength =
    BEATS.reduce((sum, beat) => sum + beat.text.length, 0) +
    SEPARATOR.length * (BEATS.length - 1);
  if (line.length !== expectedLength) {
    fail("entry length does not match the composed beats");
  }
  // Every beat appears exactly once, in array order, back to back:
  // walk the line beat by beat so a reordered or repeated beat fails.
  let cursor = 0;
  for (const beat of BEATS) {
    if (!line.startsWith(beat.text, cursor)) {
      fail(`entry beats are out of order at the ${beat.role} beat`);
    }
    cursor += beat.text.length + SEPARATOR.length;
    if (line.indexOf(beat.text, cursor) !== -1) {
      fail(`entry repeats the ${beat.role} beat`);
    }
  }
  // Each beat keeps its own shape: the read beat ends with a colon
  // ("you answer:") and the ask beat ends with a period.
  if (!BEATS[0].text.endsWith(":")) {
    fail("read beat must end with a colon");
  }
  if (!BEATS[1].text.endsWith(".")) {
    fail("ask beat must end with a period");
  }
  // Each beat keeps its own wording: "twice" appears exactly once in
  // the read beat, and "once" exactly twice in the ask beat — a
  // paraphrase of either beat would break this count.
  if (BEATS[0].text.split("twice").length - 1 !== 1) {
    fail("read beat must say twice exactly once");
  }
  if (BEATS[1].text.split("once").length - 1 !== 2) {
    fail("ask beat must say once exactly twice");
  }
  // Exactly one colon in the whole line, inside the read beat
  // ("you answer:"). A missing or extra colon would mean a beat
  // was altered.
  if (line.split(":").length - 1 !== 1) {
    fail("entry must contain exactly one colon");
  }
  // Exactly one comma in the whole line, inside the ask beat
  // ("what it asks,"). A missing or extra comma would mean a beat
  // was altered.
  if (line.split(",").length - 1 !== 1) {
    fail("entry must contain exactly one comma");
  }
  if (!line.endsWith(".")) {
    fail("entry must end with a period");
  }
  if (line.includes("  ")) {
    fail("entry contains a double space");
  }
  if (!line.includes("Read the question twice")) {
    fail("entry must hold the concrete anchor: reading twice");
  }
  if (!line.includes("what it actually needs")) {
    fail("entry must hold the concrete anchor: what it actually needs");
  }
}

function main(): void {
  validate(LINE);
  const dir = outputDir();
  mkdirSync(dir, { recursive: true });
  const target = join(dir, "entry.txt");
  writeFileSync(target, LINE, "utf8");
  const written = readFileSync(target, "utf8");
  if (written !== LINE) {
    fail("read-back mismatch: entry.txt does not hold the line");
  }
  console.log(`wrote ${LINE.length} chars to ${target}`);
}

main();
