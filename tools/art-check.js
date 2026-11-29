import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const prompts = JSON.parse(fs.readFileSync(path.join(root, 'art', 'prompts.json'), 'utf8'));
const manifestPath = path.join(root, 'art', 'manifest.json');
const present = prompts.filter(p => fs.existsSync(path.join(root, p.file)));
if (process.argv.includes('--write-manifest')) {
  fs.writeFileSync(manifestPath, JSON.stringify({ version: 1, files: present.map(p => p.file) }, null, 2) + '\n');
}
const manifest = fs.existsSync(manifestPath) ? JSON.parse(fs.readFileSync(manifestPath, 'utf8')) : { files: [] };
const listed = new Set(manifest.files);
const missing = prompts.filter(p => !fs.existsSync(path.join(root, p.file)));
const unlisted = present.filter(p => !listed.has(p.file));
const stale = manifest.files.filter(file => !fs.existsSync(path.join(root, file)) || !prompts.some(p => p.file === file));
const counts = Object.fromEntries([...new Set(prompts.map(p => p.group))].map(group => [group, { expected: prompts.filter(p => p.group === group).length, present: present.filter(p => p.group === group).length }]));
console.log(JSON.stringify({ total: prompts.length, present: present.length, missing: missing.length, unlisted: unlisted.length, stale: stale.length, counts }, null, 2));
if (missing.length) console.log('없는 그림:\n' + missing.map(p => p.file).join('\n'));
if (unlisted.length) console.log('매니페스트 누락:\n' + unlisted.map(p => p.file).join('\n'));
if (stale.length) console.log('매니페스트의 잘못된 경로:\n' + stale.join('\n'));
if (missing.length || unlisted.length || stale.length) process.exitCode = 1;
