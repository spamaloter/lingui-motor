import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync, readFileSync, existsSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {buildSite} from '../tools/build_site.mjs';

test('build do site: só os arquivos públicos, CLOUD ligado, sw com lista e versão', () => {
  const out = join(mkdtempSync(join(tmpdir(), 'pesto-')), 'dist');
  const {files, version} = buildSite(fileURLToPath(new URL('..', import.meta.url)), out);
  assert.match(readFileSync(join(out, 'js/config.js'), 'utf8'), /CLOUD = true/);
  const html = readFileSync(join(out, 'index.html'), 'utf8');
  assert.match(html, /rel="manifest"/);
  assert.match(html, /apple-touch-icon/);
  for (const f of ['data/questions.json', 'data/vocab.json', 'data/cultura.json', 'data/testi.json', 'js/app.js', 'manifest.webmanifest', 'icon-192.png', '_headers']) assert.ok(existsSync(join(out, f)), f);
  for (const f of ['tools', 'tests', 'fontes_brutas', 'data/src', 'progress.md', 'server']) assert.ok(!existsSync(join(out, f)), f);
  const sw = readFileSync(join(out, 'sw.js'), 'utf8');
  assert.ok(sw.includes(version) && version.length >= 10);
  assert.ok(files.includes('./') && files.includes('data/vocab.json') && !files.includes('index.html') && !files.includes('_headers'));
  assert.ok(sw.includes('"data/vocab.json"'));
});

test('ícone novo ganha endereço novo, senão o navegador fica com o antigo', () => {
  const out = join(mkdtempSync(join(tmpdir(), 'icone-')), 'dist');
  buildSite(fileURLToPath(new URL('..', import.meta.url)), out);
  const html = readFileSync(join(out, 'index.html'), 'utf8');
  const v = html.match(/rel="icon" href="icon-192\.png\?v=([0-9a-f]{8})"/)?.[1];
  assert.equal(v, createHash('sha256').update(readFileSync(join(out, 'icon-192.png'))).digest('hex').slice(0, 8));
  assert.match(html, /href="apple-touch-icon\.png\?v=[0-9a-f]{8}"/);
  const icons = JSON.parse(readFileSync(join(out, 'manifest.webmanifest'), 'utf8')).icons;
  assert.ok(icons.length >= 3 && icons.every(i => /\.png\?v=[0-9a-f]{8}$/.test(i.src)));
});
