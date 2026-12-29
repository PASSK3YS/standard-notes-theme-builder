const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {files,blob,snapshot,authorised,validate,requested,propose,report}=require('../scripts/updates.cjs');
const themes=require('../themes/catalogue.json');
const css=':root{--sn-stylekit-foreground-color:black;--sn-stylekit-background-color:white}';
const theme={...themes[0],id:'new-theme',upstream:{css:'main/dist/new.css',layers:{dots:'main/dots.css'}},layers:[{id:'dots'}]};
const read=path=>Buffer.from(path.endsWith('.txt')?'licence':path.includes('/layers/')?':root{--dots:0}':css);
function remote(text) {
  const bytes=Buffer.from(text);
  return {bytes,sha:blob(bytes),url:'https://github.com/example/theme/blob/sha/theme.css'};
}
const inspect=(updates={},t=theme)=>snapshot(t,f=>remote(updates[f.local]??read(f.local)),read);
const update=inspect({'themes/new-theme.css':css.replace('black','red')});

test('all hosted entries and newly registered sources are tracked',()=>{
  for(const t of [...themes,theme]) assert.equal(files(t).length,2+(t.layers?.length||0));
  assert.equal(files(theme)[0].remote,'main/dist/new.css');
  assert.equal(files(theme)[1].remote,'main/dots.css');
  assert.throws(()=>files({...theme,upstream:{css:'main/../file.css'}}));
});
test('unchanged files, rejected snapshots and repeated requests produce no duplicate',()=>{
  const history=[];
  let count=0;
  function create(data) {assert.deepEqual(data.labels,['theme update']); return {number:++count};}
  assert.equal(propose(inspect(),history,create),undefined);
  assert.equal(propose(update,history,create),1);
  assert.equal(propose(update,history,create),1);
  assert.equal(propose(inspect({'themes/new-theme.css':css.replace('black','blue')}),history,create),2);
  assert.equal(count,2);
});
test('only reviewed theme URLs can select a request target',()=>{
  const t=themes[0];
  for(const input of [t.source,'https://snthemes.colfer.net/preview/'+t.id+'/'])
    assert.deepEqual(requested('### Theme URL\r\n\r\n'+input+'\r\n\r\n### What changed?\nCSS'),[t]);
  assert.deepEqual(requested('### Theme URL\n\nhttps://untrusted.example/theme.css'),[]);
  assert.ok(fs.readFileSync('directory/index.html','utf8').includes('template=update.yml'));
});
test('approval is bound to the issue, owner, active labels and exact files',()=>{
  const issue={number:3,state:'open',user:{id:41898282},title:'Review',body:report(update),
    labels:[{name:'theme update'},{name:'approved'}]};
  const event={issue,repository:{full_name:'PASSK3YS/standard-notes-theme-builder'},action:'labeled',label:{name:'approved'},sender:{id:54213179}};
  assert.ok(authorised(event,issue));
  for(const change of [{sender:{id:1}},{action:'opened'},{label:{name:'other'}}])
    assert.ok(!authorised({...event,...change},issue));
  for(const change of [{state:'closed'},{body:'edited'},{labels:[]},{user:{id:1}},{number:4}])
    assert.ok(!authorised(event,{...issue,...change}));
  validate(update,issue.body);
  assert.throws(()=>validate(inspect({'themes/new-theme.css':css.replace('black','blue')}),issue.body));
  assert.throws(()=>validate(inspect(),issue.body));
});
test('licence, unsupported CSS, missing files and adapted layer changes require manual review',()=>{
  for(const s of [inspect({[files(theme).at(-1).local]:'changed terms'}),
    inspect({'themes/new-theme.css':'body{color:red}'}),
    snapshot(theme,()=>({sha:'missing',url:theme.source}),read),
    inspect({},themes.find(t=>t.id==='cypherpunk'))]) {
    assert.ok(s.manual);
    assert.throws(()=>validate(s,report(s)));
  }
});
test('normal layers can change independently of the base',()=>{
  const s=inspect({'themes/layers/new-theme/dots.css':':root{--dots:1}'});
  assert.equal(s.changes.length,1);
  assert.ok(s.changes[0].layer);
  validate(s,report(s));
});

test('a replacement appearance needs theme colours during updates',()=>{
  const pair={...theme,layers:[{id:'dots',appearance:'dark'}]};
  const path='themes/layers/new-theme/dots.css';
  assert.equal(inspect({[path]:'h1 {color:red}'},pair).manual,true);
  assert.equal(inspect({[path]:css},pair).manual,false);
});
