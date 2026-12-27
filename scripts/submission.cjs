const fs = require('node:fs');
const {execFileSync} = require('node:child_process');
const {setTimeout: wait} = require('node:timers/promises');
const {runInNewContext} = require('node:vm');
const env = process.env;
const repo = 'PASSK3YS/standard-notes-theme-builder';
const decisions = ['approved','changes requested','rejected'];
const read = path => fs.readFileSync(path,'utf8');
const valid = runInNewContext(read('assets/catalogue.js')+'\nvalidEntry');
class ReviewError extends Error {}
function check(ok, reason) {
  if (!ok) throw new ReviewError(reason);
}
function parse(issue) {
  const parts = issue.body.replaceAll('\r','').trim().split(/^### /m);
  const fields = ['Original creator','Appearance','Description','Public GitHub repository',
    'Link to the CSS file','Licence','Install link (optional)','Permission'];
  check(!parts.shift() && parts.length === fields.length,'Use the original submission form headings.');
  const [credit,mode,desc,source,file,licence,install,permission] = fields.map((field,i)=>{
    check(parts[i].startsWith(field+'\n'),'Check the submission form headings.');
    return parts[i].slice(field.length).trim();
  });
  const accepted = [
    'I confirm that the linked licence allows me to share this theme as described above.',
    // Submissions created before the permission wording changed.
    'I have permission to share this theme and allow SN Themes to host its CSS in the public repository for previews under the linked licence.'
  ];
  check(/^- \[x\] /i.test(permission) && accepted.includes(permission.slice(6)),
    'Confirm permission to share the stylesheet.');
  const author = credit.match(/^(.{1,80}) \(@([a-z\d-]{1,39})\)$/i);
  check(author,'Use Display Name (@username) for the creator.');
  const name = issue.title.trim();
  const id = name.normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
  const entry = {id,name,creator:author[1].trim(),github:author[2],appearance:mode.toLowerCase(),
    description:desc.replace(/\s+/g,' '),source:source.replace(/\/$/,'')};
  check(!/[<>\p{Cc}\p{Cf}]/u.test(name+entry.creator+entry.description) && desc.length<=500,'Use plain text and a description of at most 500 characters.');
  check(/^https:\/\/github\.com\/[\w-]+\/[\w-][\w.-]*$/.test(entry.source),'Use a public GitHub repository URL.');
  const slug = entry.source.slice(19);
  const path = file.replace('https://github.com/'+slug+'/blob/','https://raw.githubusercontent.com/'+slug+'/');
  const prefix = 'https://raw.githubusercontent.com/'+slug+'/';
  check(path.startsWith(prefix) && /^[\w.-]+\/[\w./-]+\.css$/i.test(path.slice(prefix.length)) &&
    !path.split('/').includes('..'),'Link to compiled .css in the submitted GitHub repository. For Dracula use dist/dist.css, not src/main.scss.');
  check(licence.startsWith(entry.source+'/blob/') || licence.startsWith(entry.source+'?tab=') ||
    licence.startsWith(prefix),'Link to the licence in the same repository.');
  if (install && install !== '_No response_') {
    check(/^https:\/\/[a-z\d.-]+\/[\w./@+-]+\.json$/i.test(install),'Supply a public HTTPS manifest URL ending in .json or leave it blank.');
    entry.install = install;
  }
  check(valid({...entry,licence:'pending'}),'Check the name (up to 64 characters), creator, appearance and description.');
  return {entry,path,slug};
}
function screen(css) {
  check(css.trim() && css.length<=65536,'Use a non-empty stylesheet up to 65,536 characters.');
  const clean = css.replace(/\/\*[\s\S]*?\*\//g,'');
  check(!/[\\@<>\x00-\x08\x0b\x0c\x0e-\x1f]|\/\*|\*\//.test(clean) &&
    !/(?:url|image(?:-set)?|expression|paint|element|src|cross-fade|attr|behavior)\s*\(/i.test(clean),
    'Remove external resources, escapes, at-rules or unsupported functions.');
  check(/--sn-stylekit-foreground-color\s*:/.test(clean) && /--sn-stylekit-background-color\s*:/.test(clean),
    'Include the StyleKit foreground and background colours.');
  let end = 0;
  for (const block of clean.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    check(block.index===end && block[1].trim(),'Use flat CSS rules.');
    end = block.index+block[0].length;
    for (const rule of block[2].split(';').filter(x=>x.trim())) {
      check(/^\s*(?:--[\w-]+|(?:background-|border-|outline-|caret-)?color|background|font-family|font-size|font-weight|line-height|border-radius|box-shadow)\s*:\s*[^:;{}]+$/i.test(rule),
        'Automatic review supports palette, colour and basic typography rules. Other CSS requires manual review.');
    }
  }
  check(end && !clean.slice(end).trim(),'Use complete, flat CSS rules.');
}
function current(event,issue) {
  return event.sender.id===54213179 && event.repository.full_name===repo &&
    decisions.includes(event.label.name) && issue.title===event.issue.title && issue.body===event.issue.body &&
    [event.label.name,'theme submission'].every(name=>issue.labels.some(l=>l.name===name));
}
function api(path,method='GET',body) {
  const args = ['api',path,'-X',method];
  if (body) args.push('--input','-');
  return JSON.parse(execFileSync('gh',args,{encoding:'utf8',input:JSON.stringify(body),timeout:30000}) || 'null');
}
async function download(url,max) {
  const res = await fetch(url,{redirect:'error',signal:AbortSignal.timeout(12000)});
  check(res.ok,'Unable to read the public stylesheet or preview. Check the link.');
  const chunks = [];
  let size = 0;
  for await (const chunk of res.body) {
    size += chunk.length;
    check(size<=max,'File too large for automatic processing.');
    chunks.push(chunk);
  }
  return new TextDecoder('utf8',{fatal:true}).decode(Buffer.concat(chunks));
}
function command(cmd,args,extra={}) {
  const {GH_TOKEN,...safe} = env;
  return execFileSync(cmd,args,{env:{...safe,...extra},encoding:'utf8',timeout:150000,stdio:cmd==='git'?['ignore','pipe','pipe']:['ignore','inherit','inherit']})?.trim();
}
function stage(entry,css,license,number,entries) {
  const {id}=entry;
  check(!entries.some(t=>t.id===id || t.name.toLowerCase()===entry.name.toLowerCase() ||
    (entry.install && t.install===entry.install) || read('themes/'+t.id+'.css').trim()===css.trim()),
    'A theme with this name, install link or stylesheet already exists.');
  check(!fs.existsSync('preview/'+id) && !fs.existsSync('themes/'+id+'.css'),'This theme ID is reserved.');
  entry.submission=number;
  fs.writeFileSync('themes/'+id+'.css',css,{flag:'wx'});
  fs.writeFileSync('themes/'+id+'.LICENSE.txt',license,{flag:'wx'});
  fs.writeFileSync('themes/catalogue.json',JSON.stringify([...entries,entry],null,2)+'\n');
  command('npm',['install','--no-save','--ignore-scripts','--package-lock=false','--no-audit','--no-fund','@napi-rs/canvas@1.2.1']);
  command('node',['scripts/share.cjs']);
  command('node',['--test','tests/spotlight.test.cjs','tests/submission.test.cjs']);
  command('git',['add','--','themes/catalogue.json','themes/'+id+'.css','themes/'+id+'.LICENSE.txt']);
  command('git',['-c','user.name=github-actions[bot]','-c','user.email=41898282+github-actions[bot]@users.noreply.github.com',
    'commit','-m','Publish Spotlight theme '+id+' from #'+number]);
}
async function run() {
  const event=JSON.parse(read(env.GITHUB_EVENT_PATH));
  const number=event.issue.number, decision=event.label.name;
  const base='repos/'+repo, url=base+'/issues/'+number;
  const comment=body=>api(url+'/comments','POST',{body});
  const confirm=()=>check(current(event,api(url)),'Submission changed during review. Review the latest contents and reapply the decision label.');
  confirm();
  for (const label of event.issue.labels) {
    if (decisions.includes(label.name) && label.name!==decision)
      api(url+'/labels/'+encodeURIComponent(label.name),'DELETE');
  }
  if (decision!=='approved') {
    const revise=decision==='changes requested';
    comment(revise?'Please update the original submission with the requested corrections and reply when it is ready for another review.':'Thanks for submitting your theme. This submission has been declined for Spotlight.');
    api(url,'PATCH',revise?{state:'open'}:{state:'closed',state_reason:'not_planned'});
    return;
  }
  const {entry,path,slug}=parse(event.issue);
  const entries=JSON.parse(read('themes/catalogue.json'));
  const previous=entries.find(t=>t.submission===number);
  if (!previous) {
    const css=await download(path,262144);
    screen(css);
    const license=api('repos/'+slug+'/license');
    const code=license.license?.spdx_id;
    check(code && !['NOASSERTION','NONE'].includes(code) && license.content,
      'GitHub could not identify the repository licence. Please check the licence file.');
    entry.licence=code;
    check(valid(entry),'Invalid catalogue entry.');
    stage(entry,css,Buffer.from(license.content,'base64'),number,entries);
    confirm();
    command('git',['-c','credential.helper=','-c','credential.helper=!gh auth git-credential','push','origin','HEAD:refs/heads/main'],{GH_TOKEN:env.GH_TOKEN});
  } else {
    check(previous.id===entry.id,'This issue has already published a different theme.');
  }
  const preview='https://snthemes.colfer.net/preview/'+entry.id+'/';
  fs.writeFileSync(env.RUNNER_TEMP+'/spotlight-error','Theme committed. Pages publication or issue update remains unconfirmed. Check Pages and reapply approved to retry.');
  // A push using GITHUB_TOKEN does not fire the push workflow.
  api(base+'/dispatches','POST',{event_type:'spotlight-approved'});
  for(let i=0;i<40;i++) {
    await wait(8000);
    try {
      const query='?build='+env.GITHUB_RUN_ID+'-'+i;
      const live=JSON.parse(await download('https://snthemes.colfer.net/themes/catalogue.json'+query,2000000));
      if (!live.some(t=>t.id===entry.id && t.submission===number)) continue;
      const html=await download(preview+query,500000);
      if (!html.includes('data-preview="'+entry.id+'"')) continue;
      const card=html.match(/property="og:image" content="(https:\/\/snthemes\.colfer\.net\/assets\/share\/[a-f0-9]{16}\.png\?v=[a-f0-9]{16})"/);
      if (!card) continue;
      const image=await fetch(card[1],{method:'HEAD',redirect:'error',signal:AbortSignal.timeout(12000)});
      if (!image.ok || !image.headers.get('content-type')?.startsWith('image/png')) continue;
      if ((await download('https://snthemes.colfer.net/themes/'+entry.id+'.css'+query,262144)).trim()!==read('themes/'+entry.id+'.css').trim()) continue;
    } catch { continue; }
    confirm();
    comment('Published on [Theme Spotlight](https://snthemes.colfer.net/spotlight/). [Preview the theme]('+preview+').');
    api(url,'PATCH',{state:'closed',state_reason:'completed'});
    return;
  }
  throw Error('Timed out waiting for Pages');
}
module.exports={parse,screen,current,stage};
if (require.main===module) run().catch(error=>{
  const path=env.RUNNER_TEMP+'/spotlight-error';
  if (!fs.existsSync(path)) fs.writeFileSync(path,(error instanceof ReviewError?error.message:
    'Could not complete the review. Check the source, licence, card colours, tests and branch permissions.')+' Review the issue and remove and reapply the decision label to retry.');
  console.error(error.message);
  process.exitCode=1;
});
