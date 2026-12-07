/**
 * prepare-release.js
 *
 * After the data build, drop chunk files the index no longer names and write
 * data/manifest.json. The workflow uploads data/*.json as GitHub Release
 * assets. This script does not upload and does not touch git.
 */

import fs from "fs";
import path from "path";

const DATA_DIR = path.join(process.cwd(), "data");
const repo = process.env.GITHUB_REPOSITORY || "rogeradams86/pokemon-tcg-sync";
const tag = process.env.DATA_RELEASE_TAG || "tcg-data";

function readJson(name) {
  const file = path.join(DATA_DIR, name);
  if (!fs.existsSync(file)) {
    throw new Error(`Missing required file: data/${name}`);
  }
  return JSON.parse(fs.readFileSync(file, "utf8"));
}

const index = readJson("tcg-cards-index.json");
const keep = new Set(Array.isArray(index.chunks) ? index.chunks : []);
let removed = 0;

for (const name of fs.readdirSync(DATA_DIR)) {
  if (/^tcg-cards-chunk-\d+\.json$/.test(name) && !keep.has(name)) {
    fs.unlinkSync(path.join(DATA_DIR, name));
    removed += 1;
    console.log(`removed stale ${name}`);
  }
}

const produced = fs
  .readdirSync(DATA_DIR)
  .filter((name) => name.endsWith(".json") && name !== "manifest.json")
  .sort();

for (const required of [
  "raw-cards.json",
  "cards-all.json",
  "card-sets.json",
  "pricing-raw.json",
  "tcg-cards-index.json",
  "summary.json",
]) {
  if (!produced.includes(required)) {
    console.error(`expected data/${required} before publishing`);
    process.exit(1);
  }
}

const base = `https://github.com/${repo}/releases/download/${tag}/`;
const names = produced.concat("manifest.json").sort();
const manifest = {
  generatedAt: new Date().toISOString(),
  totalCards: index.totalCards ?? null,
  cardsWithPricing: index.cardsWithPricing ?? null,
  chunks: index.chunks ?? [],
  files: names.map((name) => ({ name, url: base + name })),
};

fs.writeFileSync(
  path.join(DATA_DIR, "manifest.json"),
  `${JSON.stringify(manifest, null, 2)}\n`
);

console.log(`manifest lists ${names.length} files; removed ${removed} stale chunks`);
