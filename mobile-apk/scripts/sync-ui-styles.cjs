// Selected, actively maintained style blocks keep their original cascade positions.
const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'../..'),source=path.join(root,'outputs/Index.deploy.html');
const styles=['ledgerloop-compact-app-465','ledger-spacing-refinement','account-appearance-theme','dark-theme-contrast','dark-control-contrast','dark-semantic-contrast','dark-surface-contrast','ledger-period-activity-style','app-system','ink-premium'];
const normalize=value=>value.replace(/\r\n/g,'\n');
function render(html){for(const id of styles){const pattern=new RegExp('(<style id="'+id+'">)([\\s\\S]*?)(</style>)','g'),matches=[...html.matchAll(pattern)];if(matches.length!==1)throw Error('Expected exactly one style block: '+id);const css=normalize(fs.readFileSync(path.join(root,'mobile-apk/ui/styles',id+'.css'),'utf8'));if(/<\/style/i.test(css))throw Error('Unexpected HTML in stylesheet: '+id);html=html.replace(pattern,(_,open,old,close)=>open+css.replace(/\n/g,'\r\n')+close);}return html;}
function checkStyles(){const html=fs.readFileSync(source,'utf8');if(normalize(render(html))!==normalize(html))throw Error('UI styles are out of date. Run node mobile-apk/scripts/sync-ui-styles.cjs');}
function sync(){const html=render(fs.readFileSync(source,'utf8'));for(const file of [source,path.join(root,'outputs/Index.html')])fs.writeFileSync(file,html);const mobile=html.replace('<head>','<head>\r\n<script src="mobile-bridge.js"></script><script src="firestore-engine.js"></script><script src="firestore-rpc.js"></script>');fs.writeFileSync(path.join(root,'mobile-apk/app/src/main/assets/Index.html'),mobile);}
module.exports={checkStyles};
if(require.main===module){if(process.argv.includes('--check'))checkStyles();else sync();console.log('Verified '+styles.length+' maintained UI style modules'+(process.argv.includes('--check')?'':' and synchronized three UI copies'));}
