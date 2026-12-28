import { createRequire } from 'node:module'; import fs from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright'); const d = import.meta.dirname + '/../icons/', svg = fs.readFileSync(d + 'icon.svg', 'utf8');
const b = await chromium.launch();
for (const [n, s] of [['cran-192', 192], ['cran-512', 512], ['cran-maskable', 512], ['cran-180', 180]]) { const p = await b.newPage({ viewport: { width: s, height: s } }); await p.setContent(`<style>*{margin:0}svg{width:${s}px;display:block}</style>${svg}`); await p.screenshot({ path: d + n + '.png' }); }
await b.close();
