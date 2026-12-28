import { createRequire } from 'node:module'; import fs from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright'); const d = import.meta.dirname + '/../icons/', svg = fs.readFileSync(d + 'icon.svg', 'utf8');
const b = await chromium.launch();
for (const [n, s] of [['192', 192], ['512', 512], ['maskable', 512], ['apple', 180]]) { const p = await b.newPage({ viewport: { width: s, height: s } }); await p.setContent(`<style>*{margin:0}svg{width:${s}px;display:block}</style>${svg}`); await p.screenshot({ path: d + n + '.png' }); }
await b.close();
