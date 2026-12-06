// Mechanically extracts atomic requirement units from MD files/portal-branch.md for BR-01..BR-10 and Sections 1 & 3.
import fs from "node:fs";
import path from "node:path";

const fileIdx = process.argv.indexOf("--file");
const specFile = fileIdx !== -1 && process.argv[fileIdx + 1] ? process.argv[fileIdx + 1] : "portal-branch.md";
const SPEC_PATH = path.resolve("..", "MD files", specFile);
const raw = fs.readFileSync(SPEC_PATH, "utf8");
const lines = raw.split(/\r?\n/);

function cleanText(s) {
  return s
    .replace(/\*\*/g, "")
    .replace(/`/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function splitSentences(text) {
  // Split on '. ' or '; ' while keeping parentheticals intact
  const out = [];
  let buf = "";
  let depth = 0;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === "(") depth++;
    else if (ch === ")" && depth > 0) depth--;
    if (depth === 0 && (ch === ";" || (ch === "." && (i === text.length - 1 || /\s/.test(text[i + 1]))))) {
      const t = cleanText(buf);
      if (t.length > 3) out.push(t);
      buf = "";
    } else {
      buf += ch;
    }
  }
  const tail = cleanText(buf);
  if (tail.length > 3) out.push(tail);
  return out;
}

function extractEnumeratedItems(sentence) {
  const items = [];
  // Extract pipe-delimited or comma-delimited lists in parentheses or after a colon
  const parenMatches = [...sentence.matchAll(/\(([^()]{6,})\)/g)];
  for (const m of parenMatches) {
    const inner = cleanText(m[1]);
    if (inner.includes("|")) {
      for (const p of inner.split("|")) {
        const t = cleanText(p);
        if (t.length > 1) items.push(t);
      }
    } else if ((inner.match(/,/g) || []).length >= 2 && !/^e\.g\./i.test(inner) && !/^Cases?\s/i.test(inner)) {
      for (const p of inner.split(",")) {
        const t = cleanText(p.replace(/^or\s+/i, ""));
        if (t.length > 1) items.push(t);
      }
    }
  }
  const colonIdx = sentence.indexOf(":");
  if (colonIdx !== -1 && colonIdx < sentence.length - 4) {
    const after = cleanText(sentence.slice(colonIdx + 1));
    if (after.includes("|")) {
      for (const p of after.split("|")) {
        const t = cleanText(p);
        if (t.length > 1) items.push(t);
      }
    } else if ((after.match(/,/g) || []).length >= 2) {
      for (const p of after.split(",")) {
        const t = cleanText(p.replace(/^and\s+/i, ""));
        if (t.length > 1 && t.length < 80) items.push(t);
      }
    }
  }
  return items;
}

const sections = {};
let currentKey = null;

for (const line of lines) {
  const h2 = line.match(/^##\s+(1\.|2\.|3\.)/);
  if (h2) {
    if (specFile === "portal-branch.md" && (h2[1] === "1." || h2[1] === "3.")) {
      currentKey = "SEC";
    } else if (specFile === "portal-customer.md" && h2[1] === "1.") {
      currentKey = "CPSEC";
    } else if (specFile === "portal-main-admin.md" && (h2[1] === "1." || h2[1] === "2.")) {
      currentKey = "HQSEC";
    } else {
      currentKey = null;
    }
    if (currentKey && !sections[currentKey]) sections[currentKey] = [];
    continue;
  }
  const h3Screen = line.match(/^###\s+Screen\s+((?:BR|CP|HQ)-\d{2}):/);
  if (h3Screen) {
    currentKey = h3Screen[1];
    if (!sections[currentKey]) sections[currentKey] = [];
    continue;
  }
  if (!currentKey) continue;

  const trimmed = line.trim();
  if (!trimmed || trimmed.startsWith("---") || trimmed.startsWith("#")) continue;

  // Table rows in Section 1.1
  if (trimmed.startsWith("|") && !trimmed.startsWith("| :---") && !trimmed.startsWith("| Dimension")) {
    const cells = trimmed.split("|").map(cleanText).filter(Boolean);
    if (cells.length >= 2) {
      const dim = cells[0];
      for (let c = 1; c < cells.length; c++) {
        for (const sent of splitSentences(cells[c])) {
          sections[currentKey].push(`${dim}: ${sent}`);
        }
      }
    }
    continue;
  }

  // Bullets or numbered items
  const bulletMatch = trimmed.match(/^(?:[-*]|\d+\.)\s+(.*)$/);
  if (bulletMatch) {
    const body = bulletMatch[1];
    for (const sent of splitSentences(body)) {
      sections[currentKey].push(sent);
      for (const item of extractEnumeratedItems(sent)) {
        sections[currentKey].push(`Item: ${item}`);
      }
    }
  }
}

const result = {};
const order =
  specFile === "portal-customer.md"
    ? ["CP-01", "CP-02", "CP-03", "CP-04", "CP-05", "CPSEC"]
    : specFile === "portal-main-admin.md"
      ? [
          "HQ-01", "HQ-02", "HQ-03", "HQ-04", "HQ-05", "HQ-06", "HQ-07", "HQ-08",
          "HQ-09", "HQ-10", "HQ-11", "HQ-12", "HQ-13", "HQ-14", "HQ-15", "HQ-16",
          "HQSEC",
        ]
      : ["BR-01", "BR-02", "BR-03", "BR-04", "BR-05", "BR-06", "BR-07", "BR-08", "BR-09", "BR-10", "SEC"];
for (const key of order) {
  const prefix = key.replace("-", "");
  const rawUnits = sections[key] || [];
  // Deduplicate exact strings while preserving order
  const seen = new Set();
  const units = [];
  for (const text of rawUnits) {
    if (seen.has(text)) continue;
    seen.add(text);
    const id = `${prefix}-U${String(units.length + 1).padStart(3, "0")}`;
    units.push({ id, text });
  }
  result[key] = units;
}

const screenIdx = process.argv.indexOf("--screen");
if (screenIdx !== -1 && process.argv[screenIdx + 1]) {
  const key = process.argv[screenIdx + 1];
  for (const u of result[key] || []) {
    console.log(`${u.id} | ${u.text}`);
  }
} else if (process.argv.includes("--json")) {
  console.log(JSON.stringify(result, null, 2));
} else {
  let total = 0;
  for (const key of order) {
    total += result[key].length;
    console.log(`${key}: ${result[key].length} units`);
  }
  console.log(`TOTAL: ${total} units`);
}
