// Yayından önce çalıştır: sw.js içindeki sürümü ve dosya parmak izlerini günceller.
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';

const PUB = new URL('../public/', import.meta.url);
const TEXT = ['index.html', 'styles.css', 'ui.js', 'map.js', 'sim.js', 'talk.js', 'manifest.json'];
const sha = s => createHash('sha256').update(s).digest('hex').slice(0, 16);
export function stamp() {
  const hashes = Object.fromEntries(TEXT.map(f => [f === 'index.html' ? './' : f, sha(readFileSync(new URL(f, PUB), 'utf8').replace(/\r/g, ''))]));
  return `const HASHES = ${JSON.stringify(hashes)};\nconst VERSION = '${sha(JSON.stringify(hashes)).slice(0, 8)}';`;
}
export const RE = /const HASHES = .*;\nconst VERSION = '.*';/;
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const f = new URL('sw.js', PUB);
  writeFileSync(f, readFileSync(f, 'utf8').replace(/\r/g, '').replace(RE, stamp()));
  console.log(stamp().split('\n')[1]);
}
