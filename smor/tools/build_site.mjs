// Monta dist/ para o Cloudflare Pages: só o que é público, com CLOUD=true, manifest e service worker.
// Uso: node tools/build_site.mjs   (depois: npx wrangler pages deploy dist)
import {cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {join, relative, sep} from 'node:path';

const HEAD = `<link rel="manifest" href="manifest.webmanifest">
<meta name="theme-color" content="#fbf6e6">
<link rel="icon" href="icon-192.png">
<link rel="apple-touch-icon" href="apple-touch-icon.png">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-title" content="Smør">
</head>`;

const walk = dir => readdirSync(dir, {withFileTypes: true})
  .flatMap(e => e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)]);

export function buildSite(root, out) {
  rmSync(out, {recursive: true, force: true});
  mkdirSync(join(out, 'js'), {recursive: true});
  mkdirSync(join(out, 'data'), {recursive: true});
  const html = readFileSync(join(root, 'index.html'), 'utf8');
  if (!html.includes('</head>')) throw new Error('index.html sem </head>');
  writeFileSync(join(out, 'index.html'), html.replace('</head>', HEAD));
  for (const f of readdirSync(join(root, 'js')).filter(f => f.endsWith('.js'))) cpSync(join(root, 'js', f), join(out, 'js', f));
  writeFileSync(join(out, 'js/config.js'), readFileSync(join(root, 'js/config.js'), 'utf8').replace(/CLOUD = false/, 'CLOUD = true'));
  cpSync(join(root, 'data/bank.json'), join(out, 'data/bank.json'));
  if (existsSync(join(root, 'data/tale'))) cpSync(join(root, 'data/tale'), join(out, 'data/tale'), {recursive: true});
  cpSync(join(root, 'data/lyd'), join(out, 'data/lyd'), {recursive: true});
  for (const f of readdirSync(join(root, 'site')).filter(f => f !== 'sw.js')) cpSync(join(root, 'site', f), join(out, f));

  // O navegador guarda o ícone pelo endereço: a versão no endereço muda junto com o desenho.
  for (const page of ['index.html', 'manifest.webmanifest']) {
    const p = join(out, page);
    writeFileSync(p, readFileSync(p, 'utf8').replace(/"((?:icon-|apple-touch-icon)[\w-]*\.png)"/g, (_, f) =>
      `"${f}?v=${createHash('sha256').update(readFileSync(join(out, f))).digest('hex').slice(0, 8)}"`));
  }

  const files = walk(out).map(p => relative(out, p).split(sep).join('/')).filter(f => f !== '_headers').sort();
  const hash = createHash('sha256');
  for (const f of files) hash.update(f).update(readFileSync(join(out, f)));
  const version = hash.digest('hex').slice(0, 12);
  // A voz do app entra no cache aos poucos, quando toca: são centenas de arquivos.
  const cached = files.filter(f => !f.startsWith('data/tale/')).map(f => (f === 'index.html' ? './' : f));
  writeFileSync(join(out, 'sw.js'), readFileSync(join(root, 'site/sw.js'), 'utf8')
    .replace('__VERSION__', version).replace('__FILES__', JSON.stringify(cached)));
  return {files: cached, version};
}

if ((process.argv[1] ?? '').endsWith('build_site.mjs')) {
  const root = join(import.meta.dirname, '..');
  const {files, version} = buildSite(root, join(root, 'dist'));
  console.log(`OK dist/ · ${files.length} arquivos · versão ${version}`);
}
