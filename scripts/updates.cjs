const fs=require('node:fs');
const {execFileSync}=require('node:child_process');
const {createHash}=require('node:crypto');
const {setTimeout:wait}=require('node:timers/promises');
const {repo,api,command,screen,publishFiles}=require('./submission.cjs');
const themes=require('../themes/catalogue.json');
const sources=require('./theme-sources.json');
const base='repos/'+repo;
const bot=41898282;
const owner=54213179;
const site='https://snthemes.colfer.net/';
function check(ok,why) { if (!ok) throw Error(why); }
function blob(bytes) {
  return createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex');
}
function files(theme) {
  const spec=theme.upstream || sources[theme.id];
  check(spec?.css,'Missing reviewed paths for '+theme.id);
  const paths=[{local:'themes/'+theme.id+'.css',remote:spec.css}];
  for (const layer of theme.layers||[]) paths.push({
    local:'themes/layers/'+theme.id+'/'+layer.id+'.css',
    remote:spec.layers?.[layer.id],adapted:spec.adapted?.[layer.id],layer:!layer.appearance
  });
  for(const {remote} of paths) check(remote && /^[\w.-]+\/[\w./-]+\.css$/i.test(remote) &&
    !remote.split('/').some(s=>!s || s==='..' || s==='.'),'Invalid reviewed CSS path');
  const licence='themes/'+theme.id+'.LICENSE.txt';
  paths.push({local:fs.existsSync(licence)?licence:'themes/GPL-3.0.txt',licence:true});
  return paths;
}

// Use only the previously approved repository and paths. Never fetch user input,
// install links or arbitrary URLs. Read each branch at a single immutable commit.
function githubSource(theme) {
  const slug=theme.source.slice(19);
  check(/^https:\/\/github\.com\/[\w-]+\/[\w.-]+$/.test(theme.source),'Invalid source');
  const root='repos/'+slug;
  const commits=new Map();
  return file=>{
    const [ref,...parts]=(file.remote||'HEAD').split('/');
    if (!commits.has(ref)) {
      const sha=execFileSync('gh',['api',root+'/commits/'+ref,'--jq','.sha'],
        {encoding:'utf8',timeout:20000}).trim();
      check(/^[a-f0-9]{40}$/.test(sha),'Invalid commit');
      commits.set(ref,sha);
    }
    const commit=commits.get(ref);
    const path=parts.join('/');
    let data;
    try { data=api(root+(file.licence?'/license':'/contents/'+path)+'?ref='+commit); }
    catch(e) {
      if (!String(e.stderr).includes('HTTP 404')) throw e;
      return {sha:'missing',url:theme.source+'/tree/'+commit};
    }
    check(data.type==='file' && data.encoding==='base64' && data.size<=262144 &&
      (file.licence || data.path===path),'Invalid upstream file');
    const bytes=Buffer.from(data.content,'base64');
    check(blob(bytes)===data.sha,'File verification failed');
    return {sha:data.sha,bytes,url:theme.source+'/blob/'+commit+'/'+data.path.split('/').map(encodeURIComponent).join('/')};
  };
}

function snapshot(theme,load=githubSource(theme),read=fs.readFileSync) {
  const items=files(theme).map(file=>{
    const before=blob(read(file.local));
    const upstream=load(file);
    const changed=(file.adapted || before)!==upstream.sha;
    let reason='';
    if(changed) {
      if(!upstream.bytes) reason='File missing or moved';
      else if(file.licence) reason='Licence changed';
      else if(file.adapted) reason='Locally adapted layer';
      else {
        try { screen(new TextDecoder('utf8',{fatal:true}).decode(upstream.bytes),{layer:!!file.layer}); }
        catch { reason='CSS needs manual review'; }
      }
    }
    return {...file,...upstream,before,changed,reason};
  });
  const changes=items.filter(f=>f.changed);
  const key=createHash('sha256').update(JSON.stringify([theme,items.map(f=>
    [f.local,f.remote,f.before,f.sha,f.adapted])])).digest('hex');
  return {theme,changes,key,manual:changes.some(f=>f.reason)};
}

function report(s) {
  const lines=['<!-- sn-update '+s.theme.id+' '+s.key+' -->',
    'Review the changed files for ['+s.theme.id+']('+s.theme.source+').',''];
  for(const f of s.changes) {
    lines.push('- `'+f.local+'` · [Current copy](https://github.com/'+repo+'/blob/main/'+f.local+
      ') · [Upstream file]('+f.url+')'+(f.reason?' · **'+f.reason+'**':''));
  }
  lines.push('',s.manual?
    'Manual review required. The approved label cannot publish this update. Review the files and submit the necessary changes separately.':
    'Only PASSK3YS can publish this snapshot by applying `approved`. Review the files first. Close this issue to decline it. A changed snapshot requires a new review.');
  return lines.join('\n');
}

function requested(body) {
  const input=body?.match(/^### Theme URL\s*\n\s*([^\r\n]+)/m)?.[1].trim().replace(/\/$/,'');
  return themes.filter(t=>input===site+'preview/'+t.id ||
    input?.toLowerCase()===t.source.toLowerCase());
}

function reviews() {
  const raw=execFileSync('gh',['api','--paginate',base+'/issues?state=all&labels=theme%20update&per_page=100',
    '--jq','.[] | select(.user.id == 41898282 and .pull_request == null) | [.number,.body] | @json'],
    {encoding:'utf8',maxBuffer:8388608,timeout:60000});
  return raw.trim().split('\n').filter(Boolean).map(line=>JSON.parse(line));
}
function propose(s,history,create) {
  if (!s.changes.length) return;
  const body=report(s);
  const marker=body.split('\n')[0];
  const prior=history.find(([,text])=>text?.startsWith(marker));
  if (prior) return prior[0];
  const issue=create({title:'Review theme update: '+s.theme.id,body,labels:['theme update']});
  history.push([issue.number,body]);
  return issue.number;
}

function scan(event,dry=false) {
  const request=event.issue;
  const list=request?requested(request.body):themes;
  const reply=body=>api(base+'/issues/'+request.number+'/comments','POST',{body});
  if(request && list.length!==1) {
    reply('This request needs manual review. For hosted themes, include the exact SN Themes preview URL.');
    return;
  }
  const history=dry?[]:reviews();
  const failures=[];
  for (const theme of list) {
    try {
      const s=snapshot(theme);
      console.log(theme.id+': '+s.changes.length+' changed files');
      if(dry) continue;
      const number=propose(s,history,data=>api(base+'/issues','POST',data));
      if(request) reply(number?'See #'+number+' for this snapshot. Only the maintainer can approve it.':
        'No changes found in the tracked stylesheets or licence. A maintainer can review other changes here.');
    } catch(e) {
      console.error(theme.id,e.message);
      failures.push(theme.id);
    }
  }
  if(failures.length && request) reply('The automatic check failed. A maintainer needs to review this request.');
  check(!failures.length,'Could not check: '+failures.join(', '));
}

function authorised(event,live) {
  const issue=event.issue;
  return event.repository.full_name===repo && event.action==='labeled' && event.sender.id===owner &&
    event.label.name==='approved' && issue.user.id===bot && live.user.id===bot &&
    !live.pull_request && live.state==='open' && live.number===issue.number &&
    live.body===issue.body && live.title===issue.title &&
    ['approved','theme update'].every(label=>live.labels.some(l=>l.name===label)) &&
    !live.labels.some(l=>['rejected','changes requested','theme submission'].includes(l.name));
}
function validate(s,body) {
  check(s.changes.length && !s.manual && body.startsWith('<!-- sn-update '+s.theme.id+' '+s.key+' -->\n'),
    'Manual review required or snapshot changed. Request a fresh check.');
}

async function approve(event) {
  const issue=event.issue;
  const path=base+'/issues/'+issue.number;
  const confirm=()=>check(authorised(event,api(path)),'Owner approval missing or issue changed');
  confirm();
  const id=issue.body.match(/^<!-- sn-update ([a-z0-9-]+) /)?.[1];
  const theme=themes.find(t=>t.id===id);
  check(theme,'Unknown theme');
  const s=snapshot(theme);
  validate(s,issue.body);
  for(const f of s.changes) fs.writeFileSync(f.local,f.bytes);
  publishFiles(id,issue.number,s.changes.map(f=>f.local));
  // Verify upstream once more after the build against the pre-update local files.
  const latest=snapshot(theme,githubSource(theme),path=>execFileSync('git',['show','HEAD^:'+path]));
  validate(latest,issue.body);
  confirm();
  command('git',['-c','credential.helper=','-c','credential.helper=!gh auth git-credential',
    'push','origin','HEAD:refs/heads/main'],{GH_TOKEN:process.env.GH_TOKEN});
  api(base+'/dispatches','POST',{event_type:'spotlight-approved'});
  for(let i=0;i<40;i++) {
    await wait(8000);
    try {
      for(const f of s.changes) {
        const response=await fetch(site+f.local+'?update='+process.env.GITHUB_RUN_ID+'-'+i,
          {redirect:'error',signal:AbortSignal.timeout(10000)});
        check(response.ok && blob(Buffer.from(await response.arrayBuffer()))===f.sha,'Pending deployment');
      }
    } catch {continue;}
    api(path+'/comments','POST',{body:'Verified the published [theme preview]('+site+'preview/'+id+'/).'});
    api(path,'PATCH',{state:'closed',state_reason:'completed'});
    return;
  }
  throw Error('Update committed. Check Pages deployment.');
}

async function main() {
  const mode=process.argv[2];
  if(mode==='dry-run') return scan({},true);
  const event=JSON.parse(fs.readFileSync(process.env.GITHUB_EVENT_PATH,'utf8'));
  if(mode==='approve') return approve(event);
  check(mode==='check','Unknown mode');
  if (process.env.GITHUB_EVENT_NAME==='push') {
    const labels=api(base+'/labels?per_page=100');
    for(const name of ['theme update','theme update request']) {
      if(!labels.some(l=>l.name===name)) api(base+'/labels','POST',{name,color:'216ad6'});
    }
    return;
  }
  scan(event);
}
module.exports={files,blob,snapshot,authorised,validate,requested,propose,report};
if(require.main===module) main().catch(e=>{console.error(e.message);process.exitCode=1;});
