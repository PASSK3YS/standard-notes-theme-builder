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

const {screenStyles}=require('../scripts/theme-css.cjs');
const base=':root {--sn-stylekit-background-color:#111;--sn-stylekit-foreground-color:#afa;}';
test('accept decorative styles and check declarations inside conditional blocks',()=>{
  const advanced=base+'\n@supports (caret-shape: block) { :where(input) {caret-shape:block;} }\n'+
    'label:has(> input[type="checkbox"]) > div {outline:1px solid #aff; text-shadow:0 0 4px green;}';
  screen(advanced);
  assert.throws(()=>screen(advanced+'\n@media print {\nbutton {display:none;}}'),/Blocked at CSS line 5: display/);
  assert.throws(()=>screen(base+'\n/* note\n*/\nbody{animation:fade 1s}'),/Manual review required at CSS line 4: Unsupported property animation/);
  assert.throws(()=>screen(base+'\n@keyframes rain{}'),/Manual review required.*@keyframes/);
  assert.throws(()=>screen(base+'\n@media print {a{color:red}'),/Incomplete CSS block/);
  assert.throws(()=>screen('@media print{'+base+'}'),/unconditional/);
});
test('keep print colours out of the card, including nested rules and later screen overrides',()=>{
  const print='@MEDIA print { :root { --sn-stylekit-background-color:white; } @supports (color: red) {p {color:black}} }';
  const later=':root{--accent:#abc}';
  screen(base+print+later);
  assert.equal(screenStyles(base+print+later),base+later);
  assert.equal(screenStyles(base+print+print),base);
});
test('accept a static path icon only and reject external resources',()=>{
  const svg="<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 10 10'><path d='M1 1L2 2' fill='none' stroke='#aaa'/></svg>";
  const icon=s=>base+'\n.tick {background-image:url("data:image/svg+xml,'+encodeURIComponent(s)+'");}';
  screen(icon(svg));
  for(const s of [svg.replace('path','image'),svg.replace('fill','onload'),svg.replace('none','url(other)'),'<svg/>'])
    assert.throws(()=>screen(icon(s)),/Manual review required.*SVG/);
  for(const rule of ['a{background-image:url(https://example.org/a)}','a{--icon:url(other)}',
    'a{background:image-set("other" 1x)}','@supports (color: red){a{background:url(other)}}',
    'a{position:fixed}', 'a{opacity:0}', 'a{pointer-events:none}', 'a{visibility:hidden}'])
    assert.throws(()=>screen(base+rule));
});

const withLayers = rows => ({...issue,body:issue.body.replace('### Permission',
  '### Optional layers\n\n'+rows+'\n\n### Permission')});
const glow = 'Glow | https://github.com/alex/theme/blob/main/glow.css | https://example.org/glow/ext.json';
const grain = 'Grain | https://github.com/alex/theme/blob/main/grain.css';
test('layer rows are optional and have independent sources and manifests',()=>{
  assert.deepEqual(parse(withLayers('_No response_')),parse(issue));
  const {entry,layerPaths}=parse(withLayers(glow+'\n'+grain));
  assert.deepEqual(entry.layers.map(l=>l.name),['Glow','Grain']);
  assert.equal(entry.layers[0].install,'https://example.org/glow/ext.json');
  assert.equal(entry.layers[1].install,undefined);
  assert.deepEqual(layerPaths,['glow','grain'].map(n=>'https://raw.githubusercontent.com/alex/theme/main/'+n+'.css'));
  for (const row of [glow.replace('alex','other'),glow.replace('glow.css','../glow.css'),
      glow.replace('glow.css','theme.css'),glow.replace('https://example','http://example'),
      glow+'\n'+grain.replace('Grain','Glow'),glow+'\n'+grain.replace('grain.css','glow.css'),
      glow+'\n'+grain+' | https://example.org/glow/ext.json',grain+' | | extra',Array(8).fill(grain).join('\n')])
    assert.throws(()=>parse(withLayers(row)));
});
test('layers need no base palette but still require independent CSS review',()=>{
  const style='h2 {text-shadow:0 0 2px #abc}';
  screen(style,{layer:true});
  assert.throws(()=>screen(style),/foreground/);
  const {entry}=parse(withLayers(glow+'\n'+grain));
  assert.throws(()=>stage(entry,base,'MIT',4,[],[style, 'a {background:url(other)}']),/Layer 2/);
  assert.throws(()=>stage(entry,base,'MIT',4,[],[style]),/layer stylesheets/);
  assert.throws(()=>screen('@keyframes rain {from {opacity:1}}',{layer:true}),/Manual review/);
});

test('custom domains and extensionless manifest paths work for themes and layers',()=>{
  const url='https://blog.yuggoth.space/p/QElhOTJ7gH';
  const submission=withLayers(grain+' | '+url+'-extra');
  const {entry}=parse({...submission,body:submission.body.replace('_No response_',url)});
  assert.equal(entry.install,url);
  assert.equal(entry.layers[0].install,url+'-extra');
  for(const bad of ['http://example.org/p/theme','https://user@example.org/foo',
    'https://localhost/foo','https://127.0.0.1/p','https://example.org/../theme',
    'https://example.org/','https://example.org/file.zip','https://example.org/theme.html',
    'https://example.org/foo#bar','https://example.org/foo bar','https://example.org/foo\nextra']){
    assert.throws(()=>parse({...issue,body:issue.body.replace('_No response_',bad)}),/HTTPS/);
    assert.throws(()=>parse(withLayers(grain+' | '+bad)));
  }
});

test('unclassified Slate licence requires all notices and exact reviewed terms',()=>{
  const {resolveLicence}=require('../scripts/submission.cjs');
  const bytes=require('node:fs').readFileSync('scripts/reviewed-licences/yithian-slate-theme.txt');
  const slug='yithian/slate-theme';
  const file={path:'LICENSE',license:{spdx_id:'NOASSERTION'},content:bytes.toString('base64')};
  assert.deepEqual(resolveLicence(slug,file),{code:'MIT',bytes});
  for(const patch of [{path:'other'},{content:''},{content:Buffer.from('MIT License').toString('base64')},
    {content:Buffer.from(bytes+'Additional conditions').toString('base64')},
    {content:Buffer.from(bytes.toString().replace(/Copyright.*Sven.*\n/,'')).toString('base64')}])
    assert.throws(()=>resolveLicence(slug,{...file,...patch}),/Licence review required/);
  assert.throws(()=>resolveLicence('someone/else',file),/Licence review required/);
  assert.equal(resolveLicence('someone/else',{...file,license:{spdx_id:'GPL-3.0-only'}}).code,'GPL-3.0-only');
});

test('listing-only requests require separate confirmation and exclude hosted assets',()=>{
  const form=require('node:fs').readFileSync('.github/ISSUE_TEMPLATE/listing.yml','utf8');
  const label=form.split('id: listing')[1].match(/- label: (.+)/)[1];
  const body=issue.body.split('### Link to the CSS file')[0]+'### Listing only\n\n- [x] '+label;
  const request=parse({...issue,body});
  assert.equal(request.listingOnly,true);
  assert.equal(request.entry.source,'https://github.com/alex/theme');
  assert.equal(request.path,undefined);
  for(const bad of [body.replace('[x]','[ ]'),body.replace(label,'Yes'),body.replace('github.com','example.org'),
    body+'\n\n### Licence\n\nMIT',body.replace('Deep blue.','![image](https://example.org/image.png)')])
    assert.throws(()=>parse({...issue,body:bad}));
  const {validListing,gallery}=require('../scripts/listings.cjs');
  for(const key of ['install','layers','css','licence','thumbnail','screenshot'])
    assert.equal(validListing({...request.entry,[key]:'forbidden'}),false);
  assert.throws(()=>gallery([request.entry],[request.entry]),/duplicate/);
  assert.equal(gallery([],[request.entry])[0].listingOnly,true);
  assert.throws(()=>require('../scripts/submission.cjs').stageListing(request.entry,42,[request.entry],[]),/already exists/);
});

const {palette}=require('../scripts/colour.cjs');
test('CSS colours convert to sRGB and preserve alpha',()=>{
  for (const [input,expected] of [
    ['#abc','#aabbcc'],['#abc8','#aabbcc88'],['#12345678','#12345678'],
    ['rgb(255, 0, 0)','#ff0000'],['rgba(255,0,0,0.5)','#ff000080'],
    ['rgb(237 222 22 / 35%)','#edde1659'],['rgb(100% 0% 0%)','#ff0000'],
    ['hsl(36, 5%, 20%)','#363430'],['hsla(120,100%,50%,0.5)','#00ff0080'],
    ['hsl(.5turn 100% 50% / 40%)','#00ffff66'],['rebeccapurple','#663399'],
    ['transparent','#00000000'],['hwb(240 0% 0%)','#0000ff'],
    ['color(display-p3 1 0 0)','#ff0000'],['color(srgb 0 1 0)','#00ff00'],
    ['lab(100% 0 0)','#ffffff'],['lch(0% 0 0)','#000000'],
    ['oklab(0 0 0)','#000000'],['oklch(100% 0 0)','#ffffff'],
    ['color-mix(in srgb, red 100%, blue)','#ff0000']
  ]) {
    const css=':root{--sn-stylekit-background-color:white;--sn-stylekit-foreground-color:'+input+';}';
    screen(css);
    assert.equal(palette(css,'test').fg,expected,input);
  }
});
test('palette resolves aliases, channels, fallbacks and ignores print colours',()=>{
  const p=palette(':root{--ink:hsl(36,5%,20%);--channels:10 20 30;--sn-stylekit-foreground-color:var(--ink);--sn-stylekit-background-color:var(--missing, white);--sn-stylekit-info-color:rgb(var(--channels) / 50%)} @media print{ :root{--ink:black} }','sample');
  assert.equal(p.fg,'#363430');
  assert.equal(p.bg,'#ffffff');
  assert.equal(p.accent,'#0a141e80');
  assert.ok(p.swatches.some(s=>s.value==='#0A141E80'));
});
test('invalid required colours produce actionable, safe review errors',()=>{
  const {ReviewError}=require('../scripts/theme-css.cjs');
  for(const value of ['not-a-colour','var(--missing)','var(--loop)','currentColor','#12345','red"><img>']){
    assert.throws(()=>palette(':root{--loop:var(--loop);--sn-stylekit-background-color:white;--sn-stylekit-foreground-color:'+value+'}','sample'),e=>
      e instanceof ReviewError && e.message.includes('--sn-stylekit-foreground-color') && !e.message.includes('<'));
  }
  assert.throws(()=>palette(':root{--sn-stylekit-foreground-color:white;--sn-stylekit-background-color:var(--missing)}','sample'),/background-color.*--missing/);
});
test('jsDelivr theme and layer branches resolve to the reviewed repository',()=>{
  const light='https://cdn.jsdelivr.net/gh/alex/theme@main/ext.light.json';
  const dark=light.replace('light','dark');
  const request=withLayers('Dark | https://cdn.jsdelivr.net/gh/alex/theme@dark/theme.dark.css | '+dark);
  request.body=request.body.replace('https://github.com/alex/theme/blob/main/theme.css',
    'https://cdn.jsdelivr.net/gh/alex/theme@light/theme.light.css').replace('_No response_',light);
  const {path,layerPaths,entry}=parse(request);
  assert.equal(path,'https://raw.githubusercontent.com/alex/theme/light/theme.light.css');
  assert.deepEqual(layerPaths,['https://raw.githubusercontent.com/alex/theme/dark/theme.dark.css']);
  assert.equal(entry.install,light);
  assert.equal(entry.layers[0].install,dark);
  assert.throws(()=>parse({...request,body:request.body.replace(light,dark)}),/Layer 1: this install link/);
});
test('reject ambiguous sources and compare equivalent CSS links across providers',()=>{
  const cdn='https://cdn.jsdelivr.net/gh/alex/theme@';
  const base='https://github.com/alex/theme/blob/main/theme.css';
  const theme=url=>parse({...issue,body:issue.body.replace(base,url)});
  assert.equal(theme(cdn+'v1.2.0/dist/style.css').path,'https://raw.githubusercontent.com/alex/theme/v1.2.0/dist/style.css');
  for(const url of [cdn+'main/foo.scss',cdn+'main/../a.css',cdn+'main/./a.css',cdn+'main//a.css',
    cdn+'main/a.css?x',cdn+'main/a.css#x',cdn+'main/%2e%2e/a.css',cdn+'./a.css',
    cdn.replace('alex','other')+'main/a.css',cdn.replace('theme@','theme/')+'a.css',
    cdn.replace('.net/','.net.example/')+'main/a.css']){
    assert.throws(()=>theme(url),/Theme CSS:/);
    assert.throws(()=>parse(withLayers('Layer | '+url)),/Layer 1 CSS:/);
  }
  assert.throws(()=>parse(withLayers('Copy | '+cdn+'main/theme.css')),/different CSS/);
  assert.throws(()=>parse(withLayers(glow+'\nCopy | '+cdn+'main/glow.css')),/different CSS/);
});

test('accent-only themes inherit appearance defaults without changing their source',()=>{
  const previewCSS=require('node:vm').runInNewContext(require('node:fs').readFileSync('assets/catalogue.js','utf8')+'\npreviewCSS');
  const css=':root{--accent:#ff5733;--sn-stylekit-info-color:var(--accent);--navigation-column-background-color:#1c1d1e;--navigation-item-text-color:#f5f5f5}';
  screen(css);
  const light=palette(previewCSS(css,'light'),'accent');
  assert.equal(light.bg,'#ffffff');
  assert.equal(light.fg,'#19191c');
  assert.equal(light.side,'#1c1d1e');
  assert.equal(light.navText,'#f5f5f5');
  assert.equal(light.accent,'#ff5733');
  assert.equal(palette(previewCSS(css,'dark'),'accent').bg,'#191d2c');
  assert.equal(previewCSS(base,'light'),base);
  assert.throws(()=>screen(css+'a{position:fixed}'),/Blocked/);
  assert.throws(()=>screen('@media print{'+css+'}'),/unconditional/);
  assert.throws(()=>screen(':root{--unknown-color:red}'),/StyleKit/);
});

test('paired submissions support an independent appearance and optional effects',()=>{
  const link='https://github.com/alex/theme/blob/main/light.css';
  const withPair=(value,source=withLayers(glow))=>({...source,body:source.body.replace(
    /### (Optional layers|Permission)/, '### Other appearance (optional)\n\n'+value+'\n\n$&')});
  assert.deepEqual(parse(withPair('_No response_')), parse(withLayers(glow)));
  const {entry,layerPaths}=parse(withPair(link+' | https://example.org/light/ext.json'));
  assert.equal(entry.layers[0].appearance,undefined);
  assert.equal(entry.layers[1].appearance,'light');
  assert.equal(entry.layers[1].install,'https://example.org/light/ext.json');
  assert.equal(layerPaths[1],'https://raw.githubusercontent.com/alex/theme/main/light.css');
  assert.equal(parse(withPair(link,issue)).entry.layers[0].appearance,'light');
  assert.throws(()=>stage(entry,base,'MIT',99,[],['a {color: red}', 'p {color: blue}']), /Other appearance/);
  for(const value of [link+' | http://example.org/light.json',link.replace('alex','mike'),
    link.replace('light.css','theme.css'),link.replace('light.css','glow.css'),
    link+' | https://example.org/glow/ext.json',link+' | | x'])
    assert.throws(()=>parse(withPair(value)));
});
