const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '../..');
const css = fs.readFileSync(path.join(root, 'outputs/ledger-statement-redesign.css'), 'utf8');
const style = `<style id="ledger-statement-redesign-v2">\n${css}\n</style>`;
const salesCss = fs.readFileSync(path.join(root, 'outputs/sales-bill-history-redesign.css'), 'utf8');
const salesStyle = `<style id="sales-bill-history-redesign-v1">\n${salesCss}\n</style>`;
const icon = '<svg class="statement-whatsapp-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M20 11.5a8 8 0 0 1-11.8 7L4 20l1.5-4.1A8 8 0 1 1 20 11.5Z"/><path d="M9.1 8.6c.3-.6.6-.6.9-.6h.5c.2 0 .4.1.5.4l.7 1.7c.1.2.1.4-.1.6l-.6.7c-.2.2-.2.4-.1.6.4.7 1.1 1.4 1.8 1.8.2.1.4.1.6-.1l.7-.7c.2-.2.4-.2.7-.1l1.6.8c.2.1.3.3.3.5 0 .4-.2 1.1-.7 1.4-.5.4-1.1.5-1.8.4-1.1-.2-2.5-1-3.8-2.2-1.1-1.1-2-2.5-2.1-3.5-.1-.7.1-1.3.5-1.7Z"/></svg>';

for (const name of ['Index.deploy.html', 'Index.html']) {
  const file = path.join(root, 'outputs', name);
  let html = fs.readFileSync(file, 'utf8');
  html = html.replace(/<style id="ledger-statement-redesign-v2">[\s\S]*?<\/style>/g, '');
  html = html.replace(/<style id="sales-bill-history-redesign-v1">[\s\S]*?<\/style>/g, '');
  html = html.replace(/<svg class="statement-whatsapp-icon"[\s\S]*?<\/svg>/, icon);
  const bodyEnd = html.lastIndexOf('</body>');
  if (bodyEnd < 0) throw new Error(`${name}: </body> not found`);
  html = `${html.slice(0, bodyEnd)}${style}\n${salesStyle}\n${html.slice(bodyEnd)}`;
  fs.writeFileSync(file, html, 'utf8');
}
