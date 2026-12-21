import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const distDir = path.join(root, 'dist');
const assetsDir = path.join(root, 'public', 'assets');

function findBuiltFile(dir, ext) {
  const entries = fs.readdirSync(dir, { recursive: true });
  for (const entry of entries) {
    const str = String(entry);
    if (str.endsWith(ext)) {
      return path.join(dir, str);
    }
  }
  return null;
}

function collectDataUris(baseDir, urlPrefix, map) {
  const items = fs.readdirSync(baseDir, { withFileTypes: true });
  for (const item of items) {
    const full = path.join(baseDir, item.name);
    if (item.isDirectory()) {
      if (item.name === 'aistudio') continue;
      collectDataUris(full, `${urlPrefix}/${item.name}`, map);
    } else {
      const ext = path.extname(item.name).toLowerCase();
      let mime = 'application/octet-stream';
      if (ext === '.png') mime = 'image/png';
      else if (ext === '.jpg' || ext === '.jpeg') mime = 'image/jpeg';
      else if (ext === '.webp') mime = 'image/webp';
      else continue;
      const b64 = fs.readFileSync(full).toString('base64');
      map[`${urlPrefix}/${item.name}`] = `data:${mime};base64,${b64}`;
    }
  }
}

const cssFile = findBuiltFile(path.join(distDir, 'assets'), '.css');
const jsFile = findBuiltFile(path.join(distDir, 'assets'), '.js');

if (!cssFile || !jsFile) {
  throw new Error('Built CSS or JS bundle not found in dist/assets. Run npm run build first.');
}

const cssContent = fs.readFileSync(cssFile, 'utf8');
const jsContent = fs.readFileSync(jsFile, 'utf8');

const assetMap = {};
collectDataUris(assetsDir, '/assets', assetMap);

// Escape closing </script> inside bundled JS just in case
const safeJs = jsContent.replace(/<\/script>/gi, '<\\/script>');
const safeAssetJson = JSON.stringify(assetMap);

const standaloneHtml = `<!doctype html>
<html lang="fa" dir="rtl">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Green Defense — Standalone Edition</title>
    <meta name="description" content="Self-contained offline HTML edition of Green Defense with all stage art, sprites, audio, and game logic embedded." />
    <style>${cssContent}</style>
  </head>
  <body class="bg-[#0e1b16] text-stone-100 overflow-hidden select-none">
    <div id="root"></div>
    <script>window.__GREEN_DEFENSE_ASSETS__=${safeAssetJson};</script>
    <script>(function(){${safeJs}})();</script>
  </body>
</html>
`;

const outRoot = path.join(root, 'standalone.html');
const outPublic = path.join(root, 'public', 'green-defense-standalone.html');
fs.writeFileSync(outRoot, standaloneHtml, 'utf8');
fs.writeFileSync(outPublic, standaloneHtml, 'utf8');

const mb = (Buffer.byteLength(standaloneHtml, 'utf8') / (1024 * 1024)).toFixed(2);
console.log(`Generated standalone.html (${mb} MB) with ${Object.keys(assetMap).length} embedded assets.`);
