const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {spawnSync}=require('node:child_process');
const apk=process.argv[2];
assert.ok(apk&&fs.existsSync(apk),'Pass the final release APK path.');
const sdk=process.env.ANDROID_HOME||process.env.ANDROID_SDK_ROOT;
assert.ok(sdk,'Set ANDROID_HOME to the Android SDK.');
const analyzer=path.join(sdk,'cmdline-tools','latest','bin',process.platform==='win32'?'apkanalyzer.bat':'apkanalyzer');
function constructor(className,signature){
 const result=spawnSync(analyzer,['dex','code','--class',className,apk],{encoding:'utf8',maxBuffer:4*1024*1024});
 assert.equal(result.status,0,`Release reflection check: ${className} constructor is absent or unreadable: ${result.stderr||result.error||''}`);
 const escaped=signature.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
 assert.match(result.stdout,new RegExp('^\\.method [^\\r\\n]*\\bpublic\\b[^\\r\\n]* '+escaped+'\\s*$','m'),`Release reflection check: ${className} must retain public ${signature}`);
 console.log('PASS: final APK retains reflected constructor '+className+'.'+signature);
}
constructor('androidx.work.impl.WorkDatabase_Impl','<init>()V');
constructor('com.svstraders.mobileinvoice.LocalSyncWorker','<init>(Landroid/content/Context;Landroidx/work/WorkerParameters;)V');
