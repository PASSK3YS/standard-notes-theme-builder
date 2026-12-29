const fs = require('node:fs');
const {execFileSync} = require('node:child_process');
const {setTimeout: wait} = require('node:timers/promises');
const {runInNewContext} = require('node:vm');
const env = process.env;
const repo = 'PASSK3YS/standard-notes-theme-builder';
const decisions = ['approved','changes requested','rejected'];
const read = path => fs.readFileSync(path,'utf8');
const {validEntry:valid,validInstallLink} = runInNewContext(read('assets/catalogue.js')+'\n({validEntry,validInstallLink})');
const {screen,ReviewError}=require('./theme-css.cjs');
function check(ok, reason) {
  if (!ok) throw new ReviewError(reason);
}
const {validListing}=require('./listings.cjs');
const listingFile='themes/listings.json';
// Resolve every supported link to the same reviewed GitHub source before
// comparing layers, downloading CSS or recording paths for future updates.
function cssSource(link, slug, field) {
  const raw='https://raw.githubusercontent.com/'+slug+'/';
  const blob='https://github.com/'+slug+'/blob/';
  const cdn='https://cdn.jsdelivr.net/gh/'+slug+'@';
  const prefix=[raw,blob,cdn].find(p=>link.startsWith(p));
  check(prefix,field+': link to a CSS file in '+slug+' using GitHub, raw GitHub or jsDelivr (https://cdn.jsdelivr.net/gh/'+slug+'@branch/theme.css).');
  const path=link.slice(prefix.length);
  check(/^[\w.-]+\/[\w./-]+\.css$/i.test(path) &&
    path.split('/').every(part=>part && part!=='.' && part!=='..'),
    field+': use a branch, tag or commit followed by the path to a compiled .css file. Remove query strings and fragments. SCSS source files cannot be previewed.');
  return raw+path;
}
function parse(issue) {
  const parts = issue.body.replaceAll('\r','').trim().split(/^### /m);
  const fields = ['Original creator','Appearance','Description','Public GitHub repository',
    'Link to the CSS file','Licence','Install link (optional)','Permission'];
  const listingOnly=parts.at(-1)?.startsWith('Listing only\n');
  if (listingOnly) fields.splice(4,4,'Listing only');
  const hasLayers = !listingOnly && parts[parts.length-2]?.startsWith('Optional layers\n');
  if (hasLayers) fields.splice(-1,0,'Optional layers');
  const hasAlternate = !listingOnly && parts[8]?.startsWith('Other appearance (optional)\n');
  if (hasAlternate) fields.splice(7,0,'Other appearance (optional)');
  check(!parts.shift() && parts.length === fields.length,'Use the original submission form headings.');
  const values = fields.map((field,i)=>{
    check(parts[i].startsWith(field+'\n'),'Check the submission form headings.');
    return parts[i].slice(field.length).trim();
  });
  const permission = values.pop();
  const alternate = hasAlternate ? values.splice(7,1)[0] : null;
  const [credit,mode,desc,source,file,licence,install,layers] = values;
  const accepted = [
    'I confirm that the linked licence allows me to share this theme as described above.',
    // Submissions created before the permission wording changed.
    'I have permission to share this theme and allow SN Themes to host its CSS in the public repository for previews under the linked licence.'
  ];
  if (listingOnly) {
    check(permission==='- [x] I wrote the description and am requesting a link to the original repository only.',
      'Confirm that this is a listing-only request with an original description.');
  } else check(/^- \[x\] /i.test(permission) && accepted.includes(permission.slice(6)),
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
  if (listingOnly) {
    check(validListing(entry),'Check the theme name, creator, appearance, description and GitHub repository.');
    return {entry,slug,listingOnly:true};
  }
  const path = cssSource(file,slug,'Theme CSS');
  const prefix = 'https://raw.githubusercontent.com/'+slug+'/';
  check(licence.startsWith(entry.source+'/blob/') || licence.startsWith(entry.source+'?tab=') ||
    licence.startsWith(prefix),'Link to the licence in the same repository.');
  if (install && install !== '_No response_') {
    check(validInstallLink(install),'Use the maintainer’s public HTTPS install link (.json or extensionless), or leave it blank for preview only.');
    entry.install = install;
  }
  check(valid({...entry,licence:'pending'}),'Check the name (up to 64 characters), creator, appearance and description.');
  const layerPaths=[];
  if (layers && layers !== '_No response_') {
    const rows=layers.split('\n').map(s=>s.trim()).filter(Boolean);
    check(rows.length<=6,'Submit up to six optional layers.');
    const installs=new Set([entry.install]);
    entry.layers=rows.map((row,i)=>{
      const fields=row.split('|').map(x=>x.trim());
      const [name,sourceURL,manifest]=fields;
      check(fields.length>=2 && fields.length<=3 && name && sourceURL,
        'Layer '+(i+1)+': enter name | CSS link | optional install link.');
      const field='Layer '+(i+1);
      const url=cssSource(sourceURL,slug,field+' CSS');
      check(url!==path && !layerPaths.includes(url),field+': choose a different CSS file for each layer and the base theme.');
      if (manifest) {
        check(validInstallLink(manifest),field+': use a public HTTPS install link or leave it blank for preview only.');
        check(!installs.has(manifest),
          field+': this install link is already in use. Give each version its own install link or leave this one blank.');
      }
      layerPaths.push(url);
      const layer={id:'layer-'+(i+1),name};
      if (manifest) { installs.add(manifest); layer.install=manifest; }
      return layer;
    });
    check(valid({...entry,licence:'pending'}),'Use unique layer names (up to 48 characters) and distinct public HTTPS manifest links (.json or extensionless).');
  }
  if (alternate && alternate !== '_No response_') {
    const fields=alternate.split('|').map(s=>s.trim());
    const [css,manifest]=fields;
    check(css && fields.length<=2,'Other appearance: enter a CSS link and an optional install link separated by |.');
    const url=cssSource(css,slug,'Other appearance CSS');
    check(url!==path && !layerPaths.includes(url),'Choose a separate CSS file for the other appearance.');
    const appearance=entry.appearance==='dark'?'light':'dark';
    const variant={id:appearance,name:appearance==='light'?'Light version':'Dark version',appearance};
    if (manifest) variant.install=manifest;
    (entry.layers ??= []).push(variant);
    layerPaths.push(url);
    check(valid({...entry,licence:'pending'}),'Check the other appearance name and use a distinct public HTTPS install link or leave it blank.');
  }
  return {entry,path,slug,layerPaths};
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
function stage(entry,css,license,number,entries,styles=[]) {
  const {id}=entry;
  check(!JSON.parse(read(listingFile)).some(t=>t.id===id || t.name.toLowerCase()===entry.name.toLowerCase()),
    'A listing already exists. Review the listing before upgrading to a hosted preview.');
  check(!entries.some(t=>t.id===id || t.name.toLowerCase()===entry.name.toLowerCase() ||
    (entry.install && t.install===entry.install) || read('themes/'+t.id+'.css').trim()===css.trim()),
    'A theme with this name, install link or stylesheet already exists.');
  check(!fs.existsSync('preview/'+id) && !fs.existsSync('themes/'+id+'.css'),'This theme ID is reserved.');
  check(styles.length===(entry.layers?.length || 0),'Check all layer stylesheets before publishing.');
  const files=styles.map((style,i)=>{
    const variant=entry.layers[i].appearance;
    if (variant) check(style.trim()!==css.trim(),'Both appearances use identical CSS.');
    try { screen(style,{layer:!variant}); }
    catch(error) {
      if (error instanceof ReviewError) error.message+=variant?' (Other appearance)':' (Layer '+(i+1)+')';
      throw error;
    }
    return 'themes/layers/'+id+'/'+entry.layers[i].id+'.css';
  });
  if (files.length) fs.mkdirSync('themes/layers/'+id,{recursive:true});
  files.forEach((file,i)=>fs.writeFileSync(file,styles[i],{flag:'wx'}));
  entry.submission=number;
  fs.writeFileSync('themes/'+id+'.css',css,{flag:'wx'});
  fs.writeFileSync('themes/'+id+'.LICENSE.txt',license,{flag:'wx'});
  fs.writeFileSync('themes/catalogue.json',JSON.stringify([...entries,entry],null,2)+'\n');
  publishFiles(id,number,['themes/catalogue.json','themes/'+id+'.css','themes/'+id+'.LICENSE.txt',...files]);
}

function stageListing(entry,number,entries,listings) {
  const item={...entry,after:entries.length,submission:number};
  check(validListing(item),'Invalid listing-only fields.');
  check(![...entries,...listings].some(t=>t.id===item.id || t.name.toLowerCase()===item.name.toLowerCase() ||
    (t.source.toLowerCase()===item.source.toLowerCase() && t.appearance===item.appearance)),
    'A theme with this name or repository and appearance already exists.');
  fs.writeFileSync(listingFile,JSON.stringify([...listings,item],null,2)+'\n');
  publishFiles(item.id,number,[listingFile]);
}

function step(message,run) {
  try { return run(); }
  catch(error) {
    if (error instanceof ReviewError) throw error;
    console.error(error.message);
    throw new ReviewError(message);
  }
}

function publishFiles(id,number,files) {
  step('Could not install the preview build dependencies. Check the npm output in the run log.',()=>command('npm',['install','--no-save','--ignore-scripts','--package-lock=false','--no-audit','--no-fund','@napi-rs/canvas@1.2.1','@asamuzakjp/css-color@4.1.0']));
  step('Could not build the preview pages. Check the generator error in the run log.',()=>command('node',['scripts/share.cjs'],{SN_REVIEW:'1'}));
  step('The automated checks failed. Check the failing test in the run log.',()=>command('node',['--test','tests/spotlight.test.cjs','tests/submission.test.cjs']));
  command('git',['add','--',...files]);
  command('git',['-c','user.name=github-actions[bot]','-c','user.email=41898282+github-actions[bot]@users.noreply.github.com',
    'commit','-m','Publish Directory theme '+id+' from #'+number]);
}
// A repository name or licence heading alone is never enough.
function resolveLicence(slug, file) {
  const code=file?.license?.spdx_id;
  const bytes=Buffer.from(file?.content || '', 'base64');
  check(bytes.length && bytes.toString('utf8').trim(), 'Licence review required. GitHub returned no licence text.');
  if (code && !['NOASSERTION','NONE'].includes(code)) return {code,bytes};
  if (slug.toLowerCase()==='yithian/slate-theme' && file.path==='LICENSE' &&
      bytes.equals(fs.readFileSync('scripts/reviewed-licences/yithian-slate-theme.txt')))
    return {code:'MIT',bytes};
  throw new ReviewError('Licence review required. GitHub could not classify this file and it does not match a reviewed copy.');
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
    comment(revise?'Please update the original submission with the requested corrections and reply when it is ready for another review.':'Thanks for submitting your theme. This submission has been declined for the Theme Directory.');
    api(url,'PATCH',revise?{state:'open'}:{state:'closed',state_reason:'not_planned'});
    return;
  }
  const {entry,path,slug,layerPaths,listingOnly=false}=parse(event.issue);
  const entries=JSON.parse(read('themes/catalogue.json'));
  const listings=JSON.parse(read(listingFile));
  const previous=[...entries,...listings].find(t=>t.submission===number);
  if (previous) check(listings.includes(previous)===listingOnly,'This issue already published a different submission type.');
  if (!previous) {
    if (listingOnly) {
      const repository=api('repos/'+slug);
      check(!repository.private && repository.html_url?.toLowerCase()===entry.source.toLowerCase(),
        'Check the public repository link.');
      check(!repository.license,'GitHub reports a licence. Review it before choosing a submission form.');
      stageListing(entry,number,entries,listings);
    } else {
      let css;
      try { css=await download(path,262144); }
      catch(error) {
        if (error instanceof ReviewError) throw error;
        throw new ReviewError('Could not download the theme CSS. Check the public file link.');
      }
      screen(css);
      const licence=resolveLicence(slug,step('Could not retrieve the repository licence. Check the licence file on GitHub.',()=>api('repos/'+slug+'/license')));
      entry.licence=licence.code;
      check(valid(entry),'Invalid catalogue entry.');
      const styles=[];
      for (const url of layerPaths) {
        try { styles.push(await download(url,262144)); }
        catch { throw new ReviewError(entry.layers[styles.length].appearance ? 'Check the CSS link for the other appearance.' : 'Check the CSS link for layer '+(styles.length+1)+'.'); }
      }
      // Keep the reviewed paths so future checks never need to trust an edited issue.
      const relative=url=>url.slice(('https://raw.githubusercontent.com/'+slug+'/').length);
      entry.upstream={css:relative(path)};
      if (layerPaths.length) entry.upstream.layers=Object.fromEntries(
        entry.layers.map((layer,i)=>[layer.id,relative(layerPaths[i])]));
      stage(entry,css,licence.bytes,number,entries,styles);
    }
    confirm();
    step('The checks passed but the push to main failed. Check branch permissions and recent commits.',()=>command('git',['-c','credential.helper=','-c','credential.helper=!gh auth git-credential','push','origin','HEAD:refs/heads/main'],{GH_TOKEN:env.GH_TOKEN}));
  } else {
    if (listingOnly) check(Object.keys(entry).every(key=>entry[key]===previous[key]),'This issue already published different listing details.');
    check(previous.id===entry.id,'This issue has already published a different theme.');
    check(!entry.layers || JSON.stringify(previous.layers)===JSON.stringify(entry.layers),
      'This theme was already published. A maintainer must review layer changes separately.');
    entry.layers=previous.layers;
  }
  const preview='https://snthemes.colfer.net/preview/'+entry.id+'/';
  fs.writeFileSync(env.RUNNER_TEMP+'/spotlight-error','Theme committed. Pages publication or issue update remains unconfirmed. Check Pages and reapply approved to retry.');
  // A push using GITHUB_TOKEN does not fire the push workflow.
  api(base+'/dispatches','POST',{event_type:'spotlight-approved'});
  for(let i=0;i<40;i++) {
    await wait(8000);
    try {
      const query='?build='+env.GITHUB_RUN_ID+'-'+i;
      if (listingOnly) {
        const live=JSON.parse(await download('https://snthemes.colfer.net/'+listingFile+query,2000000));
        if (!live.some(t=>t.submission===number && t.id===entry.id && t.source===entry.source)) continue;
        const html=await download('https://snthemes.colfer.net/directory/'+query,2000000);
        if (!html.includes('data-listing="'+entry.id+'"')) continue;
      } else {
        const live=JSON.parse(await download('https://snthemes.colfer.net/themes/catalogue.json'+query,2000000));
        const published=live.find(t=>t.id===entry.id && t.submission===number);
        if (!published || JSON.stringify(published.layers)!==JSON.stringify(entry.layers)) continue;
        for (const layer of entry.layers || []) {
          const file='themes/layers/'+entry.id+'/'+layer.id+'.css';
          if ((await download('https://snthemes.colfer.net/'+file+query,262144)).trim()!==read(file).trim())
            throw Error('Layer not deployed');
        }
        const html=await download(preview+query,500000);
        if (!html.includes('data-preview="'+entry.id+'"')) continue;
        const card=html.match(/property="og:image" content="(https:\/\/snthemes\.colfer\.net\/assets\/share\/[a-f0-9]{16}\.png\?v=[a-f0-9]{16})"/);
        if (!card) continue;
        const image=await fetch(card[1],{method:'HEAD',redirect:'error',signal:AbortSignal.timeout(12000)});
        if (!image.ok || !image.headers.get('content-type')?.startsWith('image/png')) continue;
        if ((await download('https://snthemes.colfer.net/themes/'+entry.id+'.css'+query,262144)).trim()!==read('themes/'+entry.id+'.css').trim()) continue;
      }
    } catch { continue; }
    confirm();
    comment(listingOnly ? 'Listed on [Theme Directory](https://snthemes.colfer.net/directory/#listing-'+entry.id+'). The theme remains on its original repository.' :
      'Published on [Theme Directory](https://snthemes.colfer.net/directory/). [Preview the theme]('+preview+').');
    api(url,'PATCH',{state:'closed',state_reason:'completed'});
    return;
  }
  throw Error('Timed out waiting for Pages');
}
module.exports={repo,api,command,publishFiles,parse,screen,current,stage,stageListing,resolveLicence};
if (require.main===module) run().catch(error=>{
  const path=env.RUNNER_TEMP+'/spotlight-error';
  if (!fs.existsSync(path)) {
    const reason=error instanceof ReviewError ? error.message :
      'The review stopped unexpectedly. Open the run log for the failing step.';
    const next=reason.startsWith('Licence review required') ?
      ' Publication paused. A maintainer must review the full licence before retrying. Reapplying the label alone will not fix this.' :
      reason.startsWith('Manual review required') ?
      ' Publication paused. A maintainer can inspect the stylesheet and follow the [manual review steps](https://github.com/'+repo+'/blob/main/MAINTAINERS.md).' :
      ' Review the issue and remove and reapply the decision label to retry.';
    fs.writeFileSync(path,reason+next);
  }
  console.error(error.message);
  process.exitCode=1;
});
