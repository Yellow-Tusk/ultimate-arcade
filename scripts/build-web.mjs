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

const pkg = JSON.parse(fs.readFileSync(path.join(rootDir, 'package.json'), 'utf8'));
const verNum = String(pkg.version || '1.0.0').replace(/\.0$/, '');

function listJsFiles(subdir) {
    const dir = path.join(rootDir, 'js', subdir);
    if (!fs.existsSync(dir)) return [];
    return fs.readdirSync(dir)
        .filter((f) => f.endsWith('.js'))
        .sort()
        .map((f) => `./js/${subdir}/${f}`);
}

function syncServiceWorkerAssets() {
    const swPath = path.join(rootDir, 'sw.js');
    if (!fs.existsSync(swPath)) return;
    const swSrc = fs.readFileSync(swPath, 'utf8');
    const assets = [
        './',
        './index.html',
        './offline.html',
        `./style.css?v=${verNum}`,
        `./js/main.js?v=${verNum}`,
        ...listJsFiles('vendor'),
        './manifest.json?v=29',
        ...listJsFiles('core'),
        ...listJsFiles('games'),
        './192.png',
        './512.png'
    ];
    const block = `const ASSETS_TO_CACHE = [\n${assets.map((a) => `  '${a}'`).join(',\n')}\n];`;
    const updated = swSrc.replace(/const ASSETS_TO_CACHE = \[[\s\S]*?\];/, block);
    if (updated !== swSrc) {
        fs.writeFileSync(swPath, updated, 'utf8');
    }
}

syncServiceWorkerAssets();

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
