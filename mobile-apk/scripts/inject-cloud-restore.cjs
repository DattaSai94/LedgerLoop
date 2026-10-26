const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..', '..');
const marker = '<script id="cloud-spreadsheet-restore">';
const script = String.raw`<script id="cloud-spreadsheet-restore">
(()=>{
  const page=document.querySelector('#settingsPage');
  const backupSection=page&&page.querySelector('.settings-backup');
  if(!backupSection||page.querySelector('#spreadsheetRestoreSection'))return;
  const section=document.createElement('section');
  section.id='spreadsheetRestoreSection';section.className='settings-section';
  section.innerHTML='<div class="settings-section-title"><span class="settings-section-icon">↻</span><div><h3>Restore from backup</h3><p>Choose a saved spreadsheet backup. Restore adds missing records and keeps current records untouched.</p></div></div><label for="spreadsheetBackupSelect">Saved backup</label><select id="spreadsheetBackupSelect" style="width:100%;box-sizing:border-box;margin:8px 0;padding:12px;border:1px solid #d9e2ec;border-radius:10px;background:#fff;color:#243b55"><option value="">Select a backup</option></select><div class="grid"><button type="button" id="refreshSpreadsheetBackups" class="settings-secondary">Refresh backups</button><button type="button" id="previewSpreadsheetRestore" class="settings-secondary" disabled>Preview restore</button></div><div id="spreadsheetRestorePreview" class="settings-message" role="status" aria-live="polite"></div><button type="button" id="restoreSpreadsheetBackup" class="settings-primary" disabled>Restore missing data</button><div id="spreadsheetRestoreStatus" class="settings-message" role="status" aria-live="polite"></div>';
  backupSection.after(section);
  const select=section.querySelector('#spreadsheetBackupSelect'),status=section.querySelector('#spreadsheetRestoreStatus'),preview=section.querySelector('#spreadsheetRestorePreview'),refresh=section.querySelector('#refreshSpreadsheetBackups'),previewButton=section.querySelector('#previewSpreadsheetRestore'),restore=section.querySelector('#restoreSpreadsheetBackup');
  let previewFor='';
  const runner=()=>window.google&&google.script&&google.script.run;
  function load(){if(!runner()){status.textContent='Sign in to the connected app to load Drive backups.';return;}refresh.disabled=true;status.textContent='Loading saved backups…';preview.textContent='';previewFor='';restore.disabled=true;previewButton.disabled=true;google.script.run.withSuccessHandler(rows=>{select.innerHTML='<option value="">Select a backup</option>';for(const item of rows||[]){const option=document.createElement('option');option.value=item.id;option.textContent=item.name+' · '+item.modifiedAt;select.appendChild(option);}status.textContent=(rows||[]).length?rows.length+' backup(s) found in Google Drive.':'No spreadsheet backups found yet. Create a backup first.';refresh.disabled=false;}).withFailureHandler(error=>{status.textContent='Could not load backups: '+((error&&error.message)||'Check the connection and try again.');refresh.disabled=false;}).listSpreadsheetBackups();}
  refresh.addEventListener('click',load);
  select.addEventListener('change',()=>{previewFor='';preview.textContent='';restore.disabled=true;previewButton.disabled=!select.value;});
  previewButton.addEventListener('click',()=>{if(!select.value)return;const id=select.value;previewButton.disabled=true;preview.textContent='Checking which records are missing…';google.script.run.withSuccessHandler(result=>{if(select.value!==id)return;previewFor=id;const lines=(result.sheets||[]).map(row=>row.sheet+': '+row.missing+' missing, '+(row.enriched||0)+' to fill').join(' · ');preview.textContent=(result.backup&&result.backup.name?result.backup.name+'. ':'')+lines+'. Existing values are kept; missing rows and blank fields are restored.'+(result.settingsAvailable?' Settings from the backup fill only empty business settings.':' Current business settings will stay as they are.');restore.disabled=false;previewButton.disabled=false;}).withFailureHandler(error=>{preview.textContent='Could not preview backup: '+((error&&error.message)||'Check the connection and try again.');previewButton.disabled=false;}).previewSpreadsheetBackup(id);});
  restore.addEventListener('click',()=>{const id=select.value;if(!id||previewFor!==id)return;if(!confirm('Restore missing records and blank fields from this backup? Existing values will not be overwritten or deleted.'))return;restore.disabled=true;refresh.disabled=true;previewButton.disabled=true;status.textContent='Restoring missing records… Keep the app open until this finishes.';google.script.run.withSuccessHandler(result=>{const details=(result.restored||[]).map(row=>row.sheet+': '+row.restored+' added, '+(row.enriched||0)+' filled').join(', ');status.textContent='Restore complete. '+(details||'No missing data found.')+'. Current values were kept.'+(result.restoredSettings?' Filled '+result.restoredSettings+' empty business setting(s).':'');refresh.disabled=false;previewButton.disabled=false;previewFor='';restore.disabled=true;setTimeout(()=>window.location.reload(),1800);}).withFailureHandler(error=>{status.textContent='Restore could not be confirmed: '+((error&&error.message)||'Refresh the app data before trying again. No current records are deleted by restore.');restore.disabled=false;refresh.disabled=false;previewButton.disabled=false;}).restoreSpreadsheetBackup(id);});
  load();
})();
</script>`;

const targets = [
  path.join(root, 'outputs', 'Index.deploy.html'),
  path.join(root, 'outputs', 'Index.html')
];
for (const file of targets) {
  let html = fs.readFileSync(file, 'utf8');
  const oldIndex = html.indexOf(marker);
  if (oldIndex >= 0) {
    const close = html.indexOf('</script>', oldIndex);
    html = html.slice(0, oldIndex) + html.slice(close + '</script>'.length);
  }
  const body = html.lastIndexOf('</body>');
  if (body < 0) throw new Error(`No body close tag in ${file}`);
  html = html.slice(0, body) + script + '\n' + html.slice(body);
  fs.writeFileSync(file, html, 'utf8');
}
