// Builds dist-artifact/index.html: one self-contained page for running FIXIT inside Claude.
import { build } from '/opt/npm-tools/node_modules/esbuild/lib/main.js';
import fs from 'node:fs';
const js = (await build({ entryPoints: ['src/main.ts'], bundle: true, format: 'esm', write: false, target: 'es2022',
  define: { 'import.meta.env.VITE_PROXY_URL': '""' } })).outputFiles[0].text;
const css = fs.readFileSync('src/style.css', 'utf8');
const icon = 'data:image/svg+xml;base64,' + fs.readFileSync('public/icon.svg').toString('base64');
let html = fs.readFileSync('index.html', 'utf8')
  .replace(/\s*<link rel="(apple-touch-icon|manifest)"[^>]*>/g, '')
  .replace(/\.\/icon\.svg/g, icon)
  .replace('<link rel="stylesheet" href="./src/style.css" />', `<style>\n${css}</style>`)
  .replace('<script type="module" src="./src/main.ts"></script>', () => `<script type="module">\n${js.replace(/<\/script/gi, '<\\/script')}</script>`)
  .replace(/<title>[^<]*<\/title>/, '<title>FIXIT</title>\n    <meta name="claude:search" content="FIXIT is a car repair helper for beginners. Enter your car’s make, model and year, describe what’s wrong, optionally add a photo, and get the likely cause, whether it’s safe to drive, the parts with a diagram of where they sit, the tools, and step-by-step repairs with video links. Dark app-style layout. Similar to a DIY car repair guide or virtual mechanic." />');
fs.mkdirSync('dist-artifact', { recursive: true });
fs.writeFileSync('dist-artifact/index.html', html);
console.log('built', html.length, 'bytes');
