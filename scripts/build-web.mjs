import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const outDir = path.join(rootDir, 'www');

const FILES_TO_COPY = [
    'index.html',
    'offline.html',
    'style.css',
    'manifest.json',
    'sw.js',
    '192.png',
    '512.png'
];

const DIRS_TO_COPY = [
    'js'
];

fs.rmSync(outDir, { recursive: true, force: true });
fs.mkdirSync(outDir, { recursive: true });

for (const file of FILES_TO_COPY) {
    const src = path.join(rootDir, file);
    if (fs.existsSync(src)) {
        fs.copyFileSync(src, path.join(outDir, file));
    }
}

for (const dir of DIRS_TO_COPY) {
    const src = path.join(rootDir, dir);
    if (fs.existsSync(src)) {
        fs.cpSync(src, path.join(outDir, dir), {
            recursive: true,
            filter: (source) => path.basename(source) !== '.DS_Store'
        });
    }
}

console.log('Built web bundle into www/');
