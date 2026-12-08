// Usage: node scripts/data-fingerprint.mjs --update
// Keeps src/data/__tests__/dataVersion.lock.json in step with src/data. The dataVersion test fails the build
// when data changed but DATA_VERSION did not, so a silent clinical edit cannot ship. Line endings are
// normalised so Windows and Linux CI hash the same bytes.
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const DATA_DIR = path.join(ROOT, 'src', 'data');
const SOURCES = path.join(DATA_DIR, 'sources.ts');
const LOCK = path.join(DATA_DIR, '__tests__', 'dataVersion.lock.json');

/** Every file under src/data, minus the __tests__ folders, as forward-slash paths relative to src/data. */
const dataFiles = (dir = DATA_DIR) =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    if (!e.isDirectory()) return [path.join(dir, e.name)];
    return e.name === '__tests__' ? [] : dataFiles(path.join(dir, e.name));
  });

/** sha256 of the sorted relative paths and contents of src/data (CRLF folded to LF). */
export const dataHash = () => {
  const hash = createHash('sha256');
  const files = dataFiles()
    .map((f) => path.relative(DATA_DIR, f).split(path.sep).join('/'))
    .sort();
  for (const rel of files) {
    hash.update(rel);
    hash.update('\0');
    hash.update(fs.readFileSync(path.join(DATA_DIR, rel), 'utf8').replace(/\r\n/g, '\n'));
    hash.update('\0');
  }
  return hash.digest('hex');
};

/** The DATA_VERSION string as exported by src/data/sources.ts. */
export const currentVersion = () => {
  const match = fs.readFileSync(SOURCES, 'utf8').match(/export const DATA_VERSION = '([^']+)'/);
  if (!match) throw new Error('cannot read DATA_VERSION from src/data/sources.ts');
  return match[1];
};

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const hash = dataHash();
  const version = currentVersion();
  const lock = fs.existsSync(LOCK) ? JSON.parse(fs.readFileSync(LOCK, 'utf8')) : null;

  if (!process.argv.includes('--update')) {
    console.log(`DATA_VERSION ${version}\nhash ${hash}`);
    process.exit(0);
  }
  if (lock && lock.hash !== hash && lock.version === version) {
    console.error(
      `refusing to update: src/data changed but DATA_VERSION is still ${version}.\n` +
        'Bump DATA_VERSION in src/data/sources.ts first, then run node scripts/data-fingerprint.mjs --update.',
    );
    process.exit(1);
  }
  fs.writeFileSync(LOCK, `${JSON.stringify({ version, hash }, null, 2)}\n`);
  console.log(`wrote ${path.relative(ROOT, LOCK)}: ${version} ${hash}`);
}
