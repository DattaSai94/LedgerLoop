const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.join(__dirname, '..', '..');
require('./sync-ui-styles.cjs').checkStyles();
const htmlPath = path.join(root, 'outputs', 'Index.deploy.html');
const previewHtmlPath = path.join(root, 'outputs', 'Index.html');
const mobileHtmlPath = path.join(__dirname, '..', 'app', 'src', 'main', 'assets', 'Index.html');
const apiPath = path.join(__dirname, '..', 'api', 'Code.gs');
const appScriptPath = path.join(root, 'outputs', 'Code.gs');
const gradlePath = path.join(__dirname, '..', 'app', 'build.gradle.kts');
const proguardPath = path.join(__dirname, '..', 'app', 'proguard-rules.pro');

function checkHtmlScripts(file) {
  const html = fs.readFileSync(file, 'utf8');
  for (const [label, pattern] of [
    ['Sales Bill edit menu', /data-bill-edit=/],
    ['GST report share menu', /data-action="gstReportShare"/],
    ['foreground data refresh', /id="mobile-auto-refresh"/],
    ['non-destructive cloud backup restore', /id="cloud-spreadsheet-restore"/]
  ]) {
    if (!pattern.test(html)) throw new Error(`${label} is missing from ${file}`);
  }
  const scripts = [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script\s*>/gi)];
  if (!scripts.length) throw new Error(`No inline script blocks found in ${file}`);
  scripts.forEach((match, index) => {
    const attrs = match[0].slice(0, match[0].indexOf('>'));
    if (/\bsrc\s*=/.test(attrs)) return;
    new vm.Script(match[1], { filename: `${path.basename(file)} inline script ${index + 1}` });
  });
  return scripts.length;
}

for (const file of [apiPath, appScriptPath]) {
  new vm.Script(fs.readFileSync(file, 'utf8'), { filename: path.basename(file) });
  console.log(`Parsed ${path.relative(root, file)}`);
}
const scriptCount = checkHtmlScripts(htmlPath);
console.log(`Parsed ${scriptCount} inline blocks in ${path.relative(root, htmlPath)}`);
const previewScriptCount = checkHtmlScripts(previewHtmlPath);
console.log(`Parsed ${previewScriptCount} inline blocks in ${path.relative(root, previewHtmlPath)}`);
const mobileScriptCount = checkHtmlScripts(mobileHtmlPath);
console.log(`Parsed ${mobileScriptCount} inline blocks in ${path.relative(root, mobileHtmlPath)}`);
const gradle = fs.readFileSync(gradlePath, 'utf8');
const proguard = fs.readFileSync(proguardPath, 'utf8');
if (!/getByName\("release"\)\s*\{[\s\S]*?isMinifyEnabled\s*=\s*true[\s\S]*?isShrinkResources\s*=\s*true/.test(gradle)) {
  throw new Error('Release code and resource shrinking are not enabled.');
}
if (!proguard.includes('@android.webkit.JavascriptInterface <methods>;')) {
  throw new Error('The WebView JavaScript bridge is not protected from R8 shrinking.');
}
console.log('Verified release shrinking and JavaScript bridge keep rules');
new vm.Script(fs.readFileSync(path.join(__dirname, '..', 'app', 'src', 'main', 'assets', 'mobile-bridge.js'), 'utf8'), {
  filename: 'mobile-bridge.js'
});
console.log('Parsed mobile-bridge.js');
