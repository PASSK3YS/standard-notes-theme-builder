const test=require('node:test');
const assert=require('node:assert/strict');
const shelf=require('../assets/saved-themes.js');
const fs=require('node:fs');
const vm=require('node:vm');
class Store extends Map {
  get length(){return this.size}
  key(i){return [...this.keys()][i]}
  getItem(k){return this.get(k)??null}
  setItem(k,v){this.set(k,String(v))}
  removeItem(k){this.delete(k)}
}
const browser=()=>({localStorage:new Store(),sessionStorage:new Store(),crypto});
const draft={name:'Ink',customCSS:'p { color: red; }',layers:{custom:{syntax:'scss',code:'$a: red;',on:true}},size:16};
test('edits restore across browser sessions, without using the old tab',()=>{
  const w=browser(), a=shelf(w,JSON.parse);
  assert.equal(a.enabled(),true);
  assert.equal(a.hasDraft(),false);
  a.write(draft);
  w.sessionStorage=new Store();
  assert.deepEqual(shelf(w,JSON.parse).restore(),draft);
});
test('separate copies, including equal names, do not track later draft edits',()=>{
  const s=shelf(browser(),JSON.parse);
  s.save(draft,'  Ink  '); s.save(draft,'Ink'); s.write({...draft,size:21});
  assert.equal(s.count(),2);
  assert.deepEqual(s.list()[0].state,draft);
  s.remove(s.list()[0].key);
  assert.equal(s.count(),1);
  assert.equal(s.restore().size,21);
  assert.throws(()=>s.remove('other'));
});
test('disabled auto-save deletes only the draft and remains off',()=>{
  const w=browser(),s=shelf(w,JSON.parse);
  s.write(draft); s.save(draft,'Winter'); s.toggle(false,draft);
  const n=shelf(w,JSON.parse);
  assert.equal(n.write(draft),false); assert.equal(n.restore(),undefined);
  assert.equal(n.count(),1); n.save(draft,'Spring'); assert.equal(n.count(),2);
  n.toggle(true,draft); assert.deepEqual(n.restore(),draft);
});
test('clear removes all copies and draft but leaves preferences intact',()=>{
  const w=browser(),s=shelf(w,JSON.parse);
  w.localStorage.setItem('sn-builder-mode','dark');
  s.save(draft,'One');s.save(draft,'Two');s.write(draft);s.clear();
  assert.equal(s.restore(),undefined); assert.equal(s.count(),0);
  assert.equal(w.localStorage.getItem('sn-builder-mode'),'dark');
});
test('migrate old session once, and retain it when persistent storage is full',()=>{
  const w=browser(),s=shelf(w,JSON.parse);
  w.sessionStorage.setItem('sn-builder-v2:draft',JSON.stringify(draft));
  w.localStorage.setItem=()=>{throw Error('QuotaExceeded')};
  assert.deepEqual(s.restore(),draft);assert.equal(w.sessionStorage.size,1);
  delete w.localStorage.setItem;
  assert.deepEqual(s.restore(),draft);assert.equal(w.sessionStorage.size,0);
  assert.deepEqual(s.restore(),draft);
});
test('malformed copies are removable and never mask good copies',()=>{
  const w=browser(),s=shelf(w,JSON.parse);
  w.localStorage.setItem(s.scope+'copy:bad','{');
  s.save(draft,'OK');
  const rows=s.list();
  assert.equal(rows[0].state.name,'OK');assert.equal(rows[1].state,undefined);
  s.remove(rows[1].key); assert.equal(s.count(),1);
});
function ui(w=browser()) {
  const nodes={};
  const node=()=>({children:[],classList:{toggle(){}},style:{},setAttribute(){},focus(){},select(){},
    append(...values){this.children.push(...values)},replaceChildren(){this.children=[]},
    showModal(){this.open=true},close(){this.open=false}});
  const el=id=>nodes[id]??=node();
  w.addEventListener=(type,f)=>w.receive=f;
  const init=vm.runInNewContext(fs.readFileSync('assets/saved-themes.js','utf8')+'\nsetupSavedThemes',{window:w,document:{createElement:node},setTimeout:fn=>{w.dismiss=fn},clearTimeout:()=>{w.dismiss=null}});
  let state={...draft};
  const ctrl=init(el,JSON.parse,()=>state,s=>{state=s;ctrl.changed()},()=>true);
  ctrl.restore();
  return {el,ctrl,w};
}
test('save, open, cancel delete, confirm delete and clear all',()=>{
  const {el,ctrl,w}=ui();
  ctrl.changed();
  el('show-saved').onclick();
  el('copy-name').value='Summer'; el('save-copy-form').onsubmit({preventDefault(){}});
  assert.equal(el('saved-count').textContent,1);
  el('saved-list').children[0].children[1].onclick();
  assert.equal(shelf(w,JSON.parse).restore().name,'Summer');
  el('show-saved').onclick();
  const del=el('saved-list').children[0].children[2];
  del.onclick();el('cancel-delete').onclick();
  assert.equal(shelf(w,JSON.parse).count(),1);
  del.onclick();el('confirm-delete').onclick();assert.equal(shelf(w,JSON.parse).count(),0);
  el('clear-saved').onclick();el('confirm-delete').onclick();
  assert.equal(shelf(w,JSON.parse).hasDraft(),false);
});
test('blocked storage does not claim to save or prevent editing',()=>{
  const w=browser();
  Object.defineProperty(w,'localStorage',{get(){throw Error('blocked')}});
  const {el,ctrl}=ui(w); ctrl.changed();
  assert.match(el('save-status').textContent,/Couldn’t save/);
});
test('another tab clearing a draft stops stale writes',()=>{
  const {el,ctrl,w}=ui();ctrl.changed();
  const s=shelf(w,JSON.parse);
  s.clear();w.receive({key:s.draftKey});ctrl.changed();
  assert.equal(s.hasDraft(),false); assert.match(el('save-status').textContent,/another tab/);
});
test('a previous tab draft cannot reappear after clearing a newer draft',()=>{
  const w=browser(),s=shelf(w,JSON.parse);
  s.write(draft);
  w.sessionStorage.setItem('sn-builder-v2:draft',JSON.stringify({...draft,name:'Older'}));
  assert.equal(s.restore().name,'Ink');
  w.localStorage.removeItem(s.draftKey);
  assert.equal(s.restore(),undefined);
});
test('show feedback only after a successful write, and dismiss after the last edit',()=>{
  const {el,ctrl,w}=ui();
  const feedback=el('save-feedback');
  assert.equal(feedback.hidden,true);
  ctrl.changed();
  assert.equal(feedback.hidden,false);
  assert.match(feedback.textContent,/Draft saved/);
  assert.match(el('save-status').textContent,/Draft saved at/);
  assert.deepEqual(shelf(w,JSON.parse).restore(),draft);
  w.dismiss();
  assert.equal(feedback.hidden,true);
  ctrl.changed();
  ctrl.incomplete();
  assert.equal(feedback.hidden,true);
  assert.match(el('save-status').textContent,/Incomplete colour/);
  ctrl.changed();
  w.localStorage.setItem=()=>{throw Error('full')};
  ctrl.changed();
  assert.match(feedback.textContent,/Couldn’t save/);
  delete w.localStorage.setItem;
  el('auto-save').checked=false;
  el('auto-save').onchange();
  ctrl.changed();
  assert.equal(feedback.hidden,true);
  assert.equal(shelf(w,JSON.parse).hasDraft(),false);
});
test('dialog distinguishes the draft from saved copies and names what will be deleted',()=>{
  const {el,ctrl}=ui();
  el('show-saved').onclick();
  const clear=el('clear-saved');
  assert.equal(clear.hidden,true);
  assert.match(el('shelf-help').textContent,/one draft/);
  ctrl.changed();
  el('show-saved').onclick();
  assert.equal(clear.textContent,'Delete draft');
  el('copy-name').value='Sea';
  el('save-copy-form').onsubmit({preventDefault(){}});
  assert.equal(clear.textContent,'Delete draft and copies');
  el('auto-save').checked=false;
  el('auto-save').onchange();
  assert.match(el('shelf-help').textContent,/off/);
  assert.equal(clear.textContent,'Delete all copies');
  clear.onclick();
  assert.equal(el('confirm-title').textContent,'Delete all copies?');
  el('confirm-delete').onclick();
  assert.equal(clear.hidden,true);
});
test('dialog explains blocked storage and does not offer unusable actions',()=>{
  const w=browser();
  Object.defineProperty(w,'localStorage',{get(){throw Error('blocked')}});
  const {el}=ui(w);
  el('show-saved').onclick();
  assert.match(el('shelf-help').textContent,/unavailable/);
  assert.equal(el('save-copy-form').hidden,true);
  assert.equal(el('clear-saved').hidden,true);
});
test('a draft edit in another tab cancels deletion and explains the pause',()=>{
  const {el,w,ctrl}=ui();
  ctrl.changed();
  el('show-saved').onclick();
  el('clear-saved').onclick();
  w.receive({key:shelf(w,JSON.parse).draftKey});
  assert.equal(el('saved-confirm').open,false);
  assert.match(el('shelf-help').textContent,/paused/);
  assert.equal(shelf(w,JSON.parse).hasDraft(),true);
});
