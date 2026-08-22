#!/usr/bin/env node
/* Špajza — pakiranje u jednu datoteku.
 *   node build.js            -> spajza.html            (samostalna stranica, radi i s diska)
 *   node build.js --fragment -> dist/fragment.html     (bez <html>/<head>/<body>, za ugradnju)
 */
const fs = require('fs');
const path = require('path');
const dir = __dirname;

const SCRIPTS = ['util', 'catalog', 'store', 'engine', 'demo', 'ui', 'screens', 'app'];
const strip = src => src.replace(/\/\* build:strip-start \*\/[\s\S]*?\/\* build:strip-end \*\//g, '');

const css = fs.readFileSync(path.join(dir, 'css/app.css'), 'utf8');
const js = SCRIPTS
  .map(n => '/* ==== js/' + n + '.js ==== */\n' + strip(fs.readFileSync(path.join(dir, 'js', n + '.js'), 'utf8')))
  .join('\n');

const shell = fs.readFileSync(path.join(dir, 'index.html'), 'utf8');
const markup = shell.match(/<body>([\s\S]*?)<script/)[1].trim();

const head = '<title>Špajza</title>';
const style = '<style>\n' + css + '\n</style>';
const script = '<script>\n' + js + '\n<\/script>';
const fragment = [head, style, markup, script, ''].join('\n\n');

if (process.argv.includes('--fragment')) {
  fs.mkdirSync(path.join(dir, 'dist'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'dist/fragment.html'), fragment);
  console.log('dist/fragment.html', (fragment.length / 1024).toFixed(1) + ' kB');
} else {
  const page = [
    '<!doctype html>',
    '<html lang="hr">',
    '<head>',
    '<meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">',
    '<meta name="theme-color" content="#1f7a5a">',
    '<link rel="icon" href="data:image/svg+xml,<svg xmlns=\'http://www.w3.org/2000/svg\' viewBox=\'0 0 100 100\'><text y=\'.9em\' font-size=\'90\'>🥫</text></svg>">',
    head,
    style,
    '</head>',
    '<body>',
    markup,
    script,
    '</body>',
    '</html>',
    ''
  ].join('\n');
  fs.writeFileSync(path.join(dir, 'spajza.html'), page);
  console.log('spajza.html', (page.length / 1024).toFixed(1) + ' kB');
}
