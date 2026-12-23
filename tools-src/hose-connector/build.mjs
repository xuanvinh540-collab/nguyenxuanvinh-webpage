// npm install && npm run build
import { build } from 'esbuild'; import fs from 'fs';
const r = await build({ entryPoints: ['app.js'], bundle: true, minify: true, format: 'esm', write: false, loader: { '.wasm': 'binary' }, external: ['module', 'node:*', 'fs', 'path', 'url'], charset: 'ascii' });
const js = r.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
const out = process.argv[3] ?? '../../tools/hose-connector/index.html';
fs.writeFileSync(out, fs.readFileSync(process.argv[2] ?? 'index.html', 'utf8').replace('/*APP*/', () => js));
console.log(out, fs.statSync(out).size);
