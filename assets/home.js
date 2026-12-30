// The live stack uses built-in palettes only. Directory cards link to reviewed previews.
(() => {
function prepare(frame,index,name,colours){
 mountSample(frame,app=>{
 const doc=app.ownerDocument;
 doc.body.inert=true;
 app.querySelector('.foot').childNodes.forEach(n=>{if(n.nodeType===3)n.textContent=' Sample notes'});
 app.querySelectorAll('input,textarea').forEach(field=>field.readOnly=true);
 const sheet=doc.createElement('style');
  const layout = doc.createElement("style");
  layout.textContent = `.app * {scrollbar-width:none!important}
#note-text-editor {padding-right:var(--gutter,16px)}
/* The home sample cannot scroll. Keep its text readable on short screens. */
@media(max-height:445px) {
  #note-text-editor {font-size:14px;line-height:1.4;padding-block:10px}
  .content-title-bar {padding-block:7px}
  .heading {flex-wrap:nowrap}
  .tools {display:none}
  .title {min-width:0}
  .category {margin-top:2px}
}
@media(max-width:370px) {
  .tools {display:none}
  #note-text-editor {padding-inline:10px;font-size:14px;line-height:1.4}
}`;
  doc.head.append(sheet, layout);
  const desktop = matchMedia("(min-width:981px)");
  function adjustCrop() {
    doc.documentElement.style.setProperty("--gutter", desktop.matches ? "92px" : "16px");
  }
  desktop.addEventListener("change", adjustCrop);
  adjustCrop();

   sheet.textContent=builderPalettes.stylesheet({...builderPalettes.defaults,...colours},name.toLowerCase());
   const list=app.querySelector('.results');
   list.children[index].click();
   const active=list.querySelector('.selected');
   list.scrollTop=Math.max(0,active.offsetTop-list.firstElementChild.offsetTop-(list.clientHeight-active.offsetHeight)/2);
   // The sample is inert. Fit long notes without requiring a scrollbar.
   const text=app.querySelector('textarea');
   function fitNote(){
     text.style.lineHeight='';
     if(text.scrollHeight>text.clientHeight) text.style.lineHeight='1.28';
     if(text.scrollHeight>text.clientHeight) text.style.lineHeight='1.16';
   }
   new ResizeObserver(fitNote).observe(text);
   fitNote();
   frame.title=name+' preview · '+app.querySelector('.title').value;
 });
}
const reduced=matchMedia('(prefers-reduced-motion:reduce)');
const pin=document.querySelector('.home-intro');
const header=document.querySelector('.site-header');
const q=s=>document.querySelector(s);
const stops=[...document.querySelectorAll('.hero-stop')];
const heroPalettes=['Porcelain','Linen','Dusk','Lagoon'];
const template=document.querySelector('.hero-deck iframe');
const blankFrame=template.cloneNode(false);
const frames=heroPalettes.map((name,index)=>{
 const frame=index ? blankFrame.cloneNode(false) : template;
 if(index)template.parentElement.append(frame);
 const colours=builderPalettes.palette(name);
 frame.style.setProperty('--depth',index);
 prepare(frame,index,name,colours);
 return frame;
});
let front=-1;
function syncHero(){
 const distance=header.offsetHeight-stops[0].getBoundingClientRect().top;
 const stride=stops[2].offsetTop-stops[1].offsetTop;
 const index=Math.max(0,Math.min(frames.length-1,1+Math.round((distance-stops[1].offsetTop)/stride)));
 if(front===index)return;
 const last=front;
 front=index;
 frames.forEach((frame,i)=>{
   frame.getAnimations().filter(a=>a.id==='turn').forEach(a=>a.cancel());
   frame.style.setProperty('--depth',(i-index+frames.length)%frames.length);
 });
 if(last>=0&&!reduced.matches){
   const forward=index>last;
   const top={transform:'none',zIndex:6,opacity:1};
   const away={transform:'translateY(17%) scale(.98)',zIndex:6,opacity:0};
   frames[forward?last:index].animate(forward?[top,away]:[away,top],{id:'turn',duration:420,easing:'cubic-bezier(.25,.65,.3,1)'});
 }
 const name=heroPalettes[index];
 document.querySelector('#palette-name').textContent=name;
 pin.querySelector('figure').style.setProperty('--accentNote',builderPalettes.palette(name).tone);
}
function sizeHero(){
 pin.parentElement.style.setProperty('--extra',Math.max(0,pin.offsetHeight+header.offsetHeight-innerHeight)+'px');
 pin.style.setProperty('--pin-top',Math.min(header.offsetHeight,innerHeight-pin.offsetHeight)+'px');
 syncHero();
}
new ResizeObserver(sizeHero).observe(pin);
window.addEventListener('scroll',syncHero,{passive:true});
window.addEventListener('resize',sizeHero);
sizeHero();

new ResizeObserver(()=>{
 const height=header.offsetHeight+'px';
 document.documentElement.style.setProperty('--nav-height',height);
 q('.home-intro').style.setProperty('--header-height',height);
}).observe(header);

const builder=q('#customise'), sticky=q('.builder-pin');
const targets=[...builder.querySelectorAll('.tool-stop')];
const links=[...builder.querySelectorAll('.tools-list a')];
const panels=[...builder.querySelectorAll('.demo')];
const descriptions=[...builder.querySelectorAll('.tool-copy p')];
let active=-1;
function updateTool(){
 const y=header.offsetHeight-targets[0].getBoundingClientRect().top;
 const step=targets[2].offsetTop-targets[1].offsetTop;
 const next=y<targets[1].offsetTop-step/2?0:y<targets[2].offsetTop-step/2?1:2;
 if(next===active)return;
 const previous=active;
 active=next;
 panels.forEach((panel,i)=>{
   panel.inert=i!==next;
   descriptions[i].hidden=i!==next;
   if(i===next)links[i].setAttribute('aria-current','step');
   else links[i].removeAttribute('aria-current');
 });
 if(previous>=0&&!reduced.matches){
   const offset=next>previous?36:-36;
   panels[next].animate([{opacity:0,transform:'translateY('+offset+'px)'},{opacity:1,transform:'none'}],{duration:450,easing:'cubic-bezier(.2,.7,.25,1)'});
   descriptions[next].animate([{opacity:0},{opacity:1}],{duration:350});
 }
}
function measureBuilder(){
 builder.style.setProperty('--extra',Math.max(0,sticky.offsetHeight+header.offsetHeight-innerHeight)+'px');
 updateTool();
}
new ResizeObserver(measureBuilder).observe(sticky);
window.addEventListener('resize',measureBuilder);
window.addEventListener('scroll',updateTool,{passive:true});
measureBuilder();
})();
