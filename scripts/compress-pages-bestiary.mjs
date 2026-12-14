import { readFile, writeFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';

const directory = process.argv[2];
if (!directory) throw new Error('Provide the Pages data directory');
const json = await readFile(join(directory, 'dnd-bestiary.json'));
await writeFile(join(directory, 'dnd-bestiary.json.gz'), gzipSync(json, { level: 9 }));
// Keep the existing script URL and expose a promise to both consumers. The local
// server continues to use the original synchronous script without this step.
await writeFile(join(directory, 'dnd-bestiary.js'), `window.dndBestiaryReady = (async () => {
  const response = await fetch('data/dnd-bestiary.json.gz');
  if (!response.ok) throw new Error('Could not download bestiary data');
  if (!response.body || typeof DecompressionStream === 'undefined') throw new Error('This browser cannot decompress the bestiary');
  const stream = response.body.pipeThrough(new DecompressionStream('gzip'));
  window.dndBestiaryData = await new Response(stream).json();
})();
window.dndBestiaryReady.catch(() => {});
`);
await rm(join(directory, 'dnd-bestiary.json'));
