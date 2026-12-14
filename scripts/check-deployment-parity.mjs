import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve, sep } from 'node:path';

const manifestPath = process.argv[2];
if (!manifestPath) throw new Error('Usage: node scripts/check-deployment-parity.mjs <Hatchable deployment JSON> [repo-root]');
const root = resolve(process.argv[3] || '.');
const { file_manifest: entries, version } = JSON.parse(readFileSync(manifestPath, 'utf8'));
if (!Array.isArray(entries) || !entries.length) throw new Error('Deployment manifest is empty or missing');
const paths = new Set();
let failed = 0;
for (const { path, hash, size } of entries) {
  const absolute = resolve(root, path);
  if (!absolute.startsWith(root + sep) || paths.has(path) || !/^[a-f0-9]{64}$/.test(hash) || !Number.isSafeInteger(size)) {
    throw new Error('Invalid or duplicate manifest entry: ' + path);
  }
  paths.add(path);
  try {
    const bytes = readFileSync(absolute);
    if (bytes.length !== size || createHash('sha256').update(bytes).digest('hex') !== hash) {
      failed++;
      console.error('MISMATCH ' + path);
    } else console.log('MATCH ' + path);
  } catch {
    failed++;
    console.error('MISSING ' + path);
  }
}
console.log('Deployment ' + (version ?? '') + ': ' + (entries.length - failed) + '/' + entries.length + ' files match');
process.exitCode = failed ? 1 : 0;
