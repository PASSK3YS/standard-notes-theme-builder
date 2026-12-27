const test=require('node:test');
const assert=require('node:assert/strict');
const {parse,screen,current,stage}=require('../scripts/submission.cjs');
const issue={title:'Ocean Blue',labels:[{name:'approved'},{name:'theme submission'}],body:[
  '### Original creator','Alex (@alex)','### Appearance','Dark','### Description','Deep blue.',
  '### Public GitHub repository','https://github.com/alex/theme','### Link to the CSS file',
  'https://github.com/alex/theme/blob/main/theme.css','### Licence','https://github.com/alex/theme/blob/main/LICENSE',
  '### Install link (optional)','_No response_','### Permission',
  '- [x] I have permission to share this theme and allow SN Themes to host its CSS in the public repository for previews under the linked licence.'
].join('\n\n')};
test('parse GitHub form with optional install omitted',()=>{
  const {entry,path}=parse(issue);
  assert.equal(entry.id,'ocean-blue');
  assert.equal(entry.install,undefined);
  assert.equal(path,'https://raw.githubusercontent.com/alex/theme/main/theme.css');
  assert.equal(entry.github,'alex');
});
test('reject insecure, cross-repository and incomplete inputs',()=>{
  for (const [a,b] of [['[x]','[ ]'],['theme.css','theme.scss'],['theme.css','../file.css'],
    ['/theme/blob/main/theme','/other/blob/main/theme'],['_No response_','http://host/file.json'],['Deep blue.','<script>']])
    assert.throws(()=>parse({...issue,body:issue.body.replace(a,b)}));
});
test('ignore decisions from other users, stale forms and revoked approvals',()=>{
  const event={repository:{full_name:'PASSK3YS/standard-notes-theme-builder'},sender:{id:54213179},label:{name:'approved'},issue};
  assert.ok(current(event,issue));
  assert.ok(!current({...event,sender:{id:1}},issue));
  assert.ok(!current(event,{...issue,body:issue.body+'x'}));
  assert.ok(!current(event,{...issue,labels:[]}));
});
test('screen CSS before building',()=>{
  const css=':root {--sn-stylekit-background-color:#112233;--sn-stylekit-foreground-color:var(--text); }';
  screen(css+'textarea {font-size: 14px; line-height: 1.5;}');
  for (const suffix of ['@import "x";','body{background:url(x)}','body{background:u/**/rl(x)}',
    'body{background:u\\72l(x)}','button{display:none}','body{position:fixed}','a{opacity:0}', 'x'.repeat(65536)])
    assert.throws(()=>screen(css+suffix));
});
test('duplicate IDs cannot overwrite a theme',()=>{
  const {entry}=parse(issue);
  assert.throws(()=>stage(entry,'','','1',[entry]),/already exists/);
});

test('require the checked permission from the current GitHub form',()=>{
  const form=require('node:fs').readFileSync('.github/ISSUE_TEMPLATE/theme.yml','utf8');
  const label=form.split('id: permission')[1].match(/- label: (.+)/)[1];
  const body=issue.body.split('### Permission')[0]+'### Permission\n\n- [x] '+label;
  assert.equal(parse({...issue,body}).entry.id,'ocean-blue');
  for(const invalid of [body.replace('[x]','[ ]'),body.replace(label,'Unrelated text')])
    assert.throws(()=>parse({...issue,body:invalid}),/Confirm permission/);
});
