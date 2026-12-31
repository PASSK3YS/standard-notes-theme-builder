// Build a clean Pages artifact without writing generated files into the source tree.
const { cpSync, rmSync } = require('node:fs');
const { resolve } = require('node:path');
const root = resolve(__dirname, '..');
const output = resolve(root, '_site');
rmSync(output, {recursive:true, force:true});
for (const path of ['CNAME','LICENSE','licence','index.html','spotlight.html','builder','privacy','changelog','help',
                    'spotlight','directory','themes','preview/index.html','assets']) {
  cpSync(resolve(root, path), resolve(output, path), {
    recursive:true,
    filter: file => file !== resolve(root, 'assets/share')
  });
}
process.chdir(output);
const { createCanvas, GlobalFonts, loadImage } = require('@napi-rs/canvas');
const { readFileSync, writeFileSync, mkdirSync } = require('node:fs');
const { createHash } = require('node:crypto');
// Preserve paths already cached by link unfurlers. New pages use a stable
// path derived from their URL. Only currently published cards get rendered.
const existingCards = {
  "": "04aeff2cd383b568",
  "builder/": "9acb1bdd151fbc88",
  "preview/coffee/": "91ca7dbb5e93c9df",
  "preview/dark-mint-theme/": "6b385f1934287ed4",
  "preview/dracula/": "086a4cbfcfedddf2",
  "preview/lights-out/": "b3265e81dcd5cb40",
  "preview/standard-blue-dark/": "ab02a7d38a304833",
  "preview/standard-blue/": "0c0f5dbb96783bb5",
  "preview/standard-notes-obsidian-glass/": "95b7403f67f7c1dc",
  "preview/standard-notes-terminal/": "dae1db7f640b39c2",
  "directory/": "39b67a5a14e02874"
};
const digest = value => createHash('sha256').update(value).digest('hex').slice(0,16);
const themes = require('../themes/catalogue.json');
const read = path => readFileSync(path, 'utf8');
const origin = 'https://' + read('CNAME').trim() + '/';
const escape = s => s.replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;').replaceAll('>','&gt;');
if (!GlobalFonts.registerFromPath('assets/fonts/AtkinsonHyperlegibleNext[wght].ttf', 'Atkinson')) throw Error('Missing font');

const {palette:parsePalette}=require('./colour.cjs');
const {previewCSS,alternate,validEntry}=require('node:vm').runInNewContext(
  read('assets/catalogue.js')+'\n({previewCSS,alternate,validEntry})');
function palette(item) {
  return parsePalette(previewCSS(read('themes/'+item.id+'.css'),item.appearance),item.id);
}

// The homepage shows only built-in examples. Use the same computed colours as the builder.
const homePresets = ['Dusk','Porcelain','Bramble','Linen','Lagoon'];
function homeCard() {
  const { Path2D } = require('@napi-rs/canvas');
  const { palette } = require('node:vm').runInNewContext(read('assets/palettes.js')+'\nbuilderPalettes');
  const canvas = createCanvas(1200,630), c = canvas.getContext('2d');
  const box = (x,y,w,h,colour,r=0) => {
    c.beginPath(); c.roundRect(x,y,w,h,r); c.fillStyle=colour; c.fill();
  };
  function label(str,x,y,size,ink,weight=500) {
    c.font=weight+' '+size+'px Atkinson'; c.fillStyle=ink; c.fillText(str,x,y);
  }
  box(0,0,1200,630,'white');
  const blue='#086dd6', first='Make Standard Notes ', last='your own.';
  c.letterSpacing='-3px';
  let size=86;
  do { c.font='700 '+size--+'px Atkinson'; } while (c.measureText(first+last).width>1080);
  const start=(1200-c.measureText(first+last).width)/2;
  const split=start+c.measureText(first).width;
  c.fillStyle='#181818'; c.fillText(first,start,97);
  c.fillStyle=blue; c.fillText(last,split,97);
  c.save(); c.translate(split,107); c.scale(c.measureText(last).width/300,1);
  c.fill(new Path2D('M2 16Q119 -5 294 11Q302 13 295 16Q144 7 5 21Q0 21 2 16'));
  c.restore(); c.letterSpacing='0px';
  const icons=[
    'M5 3h15v18H5zM3 7h4M3 12h4M3 17h4','M2 6V4h7l2 2h11v14H2z',
    'm12 2 3 7 7 .5-5.5 5 2 7-6.5-4-6.5 4 2-7-5.5-5L9 9Z',
    'M2 4h20v4H2zM4 8v13h16V8M10 12h4','M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7M14 10v7',
    'M3 3h9l10 10-9 9L3 12zM8 8h.5'
  ].map(d=>new Path2D(d));
  c.lineJoin='round'; c.lineCap='round';
  function search(x,y,w,str,p) {
    box(x,y,w,32,p.line,16); box(x+1,y+1,w-2,30,p.bg,15);
    c.strokeStyle=p.muted; c.lineWidth=1.6; c.beginPath();
    c.arc(x+15,y+15,5,0,Math.PI*2); c.moveTo(x+19,y+19); c.lineTo(x+23,y+23); c.stroke();
    label(str,x+30,y+21,15,p.muted);
  }
  homePresets.forEach((name,i)=>{
    const p=palette(name), front=i===homePresets.length-1;
    const side=front?153:134;
    c.save(); c.translate(22+i*128,210-i*13);
    c.shadowColor='#10152445'; c.shadowBlur=18; c.shadowOffsetX=-3;
    box(0,0,648,510,p.line,20); c.shadowColor='transparent';
    c.beginPath(); c.roundRect(1,1,646,508,19); c.clip();
    box(0,0,648,510,p.bg); box(0,0,side,510,p.side);
    search(8,22,side-16,'Search tags',p);
    label('Views',14,86,18,p.fg,700);
    box(7,97,side-14,35,p.sel,6);
    ['Notes','Files','Starred','Archived','Trash','Untagged','Travel','Projects','Personal'].forEach((str,j)=>{
      const y=120+j*34+(j>=6?50:0);
      c.save(); c.translate(14,y-14); c.scale(.74,.74);
      c.strokeStyle=j===0?p.tone:j===2?p.warning:p.fg; c.lineWidth=2;
      c.stroke(icons[Math.min(j,5)]); c.restore();
      label(str,front?39:36,y,front?16:15,p.fg,j===0?700:500);
      if(j<6) label(String([7,0,2,0,0,1][j]),side-23,y,14,p.muted);
    });
    box(13,310,side-26,1,p.line); label('Favourites',14,341,18,p.fg,700);
    if(front) {
      box(side,0,1,510,p.line); box(360,0,1,510,p.line);
      label('Notes',169,60,26,p.fg,700);
      box(315,32,31,31,p.tone,16); box(323,46,15,3,p.bg); box(329,40,3,15,p.bg);
      search(166,78,181,'Search notes',p);
      box(154,127,206,80,p.sel); box(154,127,4,80,p.tone);
      ['Weekend in Cork','Website ideas','Reading list'].forEach((str,j)=>{
        label(str,170,159+j*80,19,p.fg,700);
        label(['Travel · Today','Projects · Yesterday','Personal · 14 Dec'][j],170,186+j*80,16,p.muted);
        box(170,206+j*80,176,1,p.line);
      });
      label('Weekend in Cork',380,96,28,p.fg,700);
      label('#  Travel',381,129,19,p.tone,700);
      ['Take the early train and leave','the afternoon free for a walk','along the river.'].forEach((s,j)=>label(s,381,171+j*27,18,p.body));
      ['Book train tickets','Coffee on MacCurtain Street','Visit the English Market'].forEach((s,j)=>{
        box(382,258+j*34,16,16,p.body,3); box(384,260+j*34,12,12,p.bg,2);
        label(s,408,272+j*34,17,p.body);
      });
    }
    c.restore();
  });
  return canvas.toBuffer('image/png');
}

function card(logo, title, item, builder) {
  const canvas = createCanvas(1200,630), c = canvas.getContext('2d');
  const p = palette(item || themes.find(t => t.id === 'standard-blue'));
  const base = [16,23,36];
  const tint = (item ? p.accent : '#368bec').slice(1).match(/../g).map(hex=>parseInt(hex,16));
  const opacity = (tint[3] ?? 255)/255;
  for (let x=0; x<1200; x++) {
    const rgb = base.map((v,i)=>Math.round(v+(tint[i]-v)*opacity*0.4*x/1200));
    c.fillStyle = 'rgb('+rgb.join(',')+')';
    c.fillRect(x,0,1,630);
  }
  const rect = (x,y,w,h,colour,r=0) => {
    c.beginPath(); c.roundRect(x,y,w,h,r); c.fillStyle=colour; c.fill();
  };
  const text = (str,x,y,size,colour,weight=500,width=1080) => {
    // Fit the font uniformly. Use standard font weights and measure before drawing.
    c.fillStyle = colour;
    c.font = weight+' '+size+'px Atkinson';
    const measured = c.measureText(str).width;
    if (measured > width) {
      size = Math.floor(size * width / measured);
      c.font = weight+' '+size+'px Atkinson';
      while (size > 1 && c.measureText(str).width > width)
        c.font = weight+' '+(--size)+'px Atkinson';
    }
    c.fillText(str,x,y);
  };
  c.drawImage(logo,62,50,54,54);
  text('SN Themes',132,89,36,'#ffffff',700);
  c.textAlign='right';
  text(item ? 'by '+item.creator : 'snthemes.colfer.net',1138,88,30,'#ffffff',500,740);
  c.textAlign='left';
  text(title,60,193,82,'#ffffff',700);
  rect(59,237,1082,340,'#ffffff44',23);
  c.save(); c.beginPath(); c.roundRect(61,239,1078,336,21); c.clip();
  function panes(p) {
    const {bg,fg,side,accent,line,selected,editor,ink}=p;
    rect(60,238,1080,340,bg);
    rect(60,238,210,340,side);
    rect(614,238,526,340,editor);
    rect(269,238,2,340,line); rect(612,238,2,340,line);
    if (builder) {
      text('Colours',83,286,27,fg,700);
      ['#086dd6','#7950da','#108474','#d96547','#da4686','#233756'].forEach((v,i)=>
        rect(85+i%2*85,312+Math.floor(i/2)*81,72,66,v,13));
    } else {
      rect(77,260,174,51,p.navSelected,10);
      rect(96,274,19,23,accent,3); rect(100,280,11,2,side);rect(100,286,8,2,side);
      text('Notes',130,294,25,accent,700);
      text('Pinned',96,353,24,p.navText); text('Archived',96,401,24,p.navText);
      text('TAGS',96,471,18,p.navText,700);text('#  Travel',96,519,24,accent,600);
    }
    text('Notes',296,290,31,fg,700);
    rect(549,260,38,38,accent,9);rect(558,277,20,4,bg);rect(566,269,4,20,bg);
    rect(271,316,341,95,selected);rect(271,316,6,95,accent);
    text('Weekend in Cork',298,355,26,fg,700);text('Take the early train…',298,389,22,fg);
    text('Reading list',298,456,26,fg,700);text('Books for the holidays',298,489,22,fg);
    rect(271,511,341,2,line); text('Daily journal',298,555,26,fg,700);
    text('Weekend in Cork',650,302,41,ink,700);
    text('#  Travel',652,346,23,accent,600);
    text('Take the early train on Saturday.',652,402,25,ink);
    ['Book train tickets','Visit the English Market'].forEach((str,i)=>{
      const y=461+i*49;
      rect(654,y-20,23,23,accent,5);
      if (i) rect(657,y-17,17,17,editor,3);
      else {c.beginPath();c.moveTo(659,y-9);c.lineTo(664,y-4);c.lineTo(672,y-14);c.strokeStyle=editor;c.lineWidth=3;c.stroke();}
      text(str,692,y,24,ink);
    });
  }
  panes(p);
  if (!item && !builder) {
    c.beginPath(); c.rect(613,230,550,350); c.clip();
    panes(palette(themes.find(t=>t.id==='standard-notes-obsidian-glass')));
  }
  c.restore();
  return canvas.toBuffer('image/png');
}

function credit(item) {
  return '<div class="author">By <a href="https://github.com/'+escape(item.github)+'">'+escape(item.creator)+'</a>'+
    (item.experimental ? ' · Experimental' : '')+'</div>';
}

const gallery = require('./listings.cjs').gallery(themes,require('../themes/listings.json'));
writeFileSync("themes/vote-ids.json", JSON.stringify(gallery.map(item => item.id)));
const descriptionParts = require('../assets/description.js');
function descriptionHTML(value) {
  return descriptionParts(value).map(({text,href}) => href
    ? '<a class="description-link" href="'+escape(href)+'" target="_blank" rel="noopener noreferrer">'+escape(text)+'</a>'
    : escape(text)).join('');
}
function listing(item) {
  if (item.listingOnly) {
    return '<article class="listing-only" data-kind="'+item.appearance+'" id="listing-'+item.id+'" data-listing="'+item.id+'">'+
      '<div class="repo-mark"><svg aria-hidden="true" viewBox="0 0 48 48"><path d="M12 5h26v36H12a5 5 0 0 1-5-5V10a5 5 0 0 1 5-5Zm-5 31a5 5 0 0 1 5-5h26M19 13l-5 5 5 5m8-10 5 5-5 5"/></svg><span>Without a stated licence, SN Themes can’t show a live preview of the theme. Visit the original GitHub repository to learn more.</span></div>'+
      '<div class="theme-title"><h2>'+escape(item.name)+'</h2><span class="badge">'+item.appearance+'</span></div>'+
      credit(item)+'<p>'+descriptionHTML(item.description)+'</p>'+
      '<div class="card-actions"><a class="repository" href="'+escape(item.source)+'" target="_blank" rel="noopener noreferrer">View on GitHub ↗</a></div>'+
      '<div class="meta"><span class="badge">No licence specified</span></div></article>';
  }
  const url = 'preview/'+item.id+'/';
  const paired = alternate(item);
  return '<article data-kind="'+(paired?'both':escape(item.appearance))+'">'+
    '<div class="theme-title"><h2><a href="'+url+'">'+escape(item.name)+'</a></h2>'+
    '<span class="badge">'+(paired?'Light + Dark':escape(item.appearance))+'</span></div>'+credit(item)+
    '<p>'+descriptionHTML(item.description)+'</p><div class="meta"><a href="'+escape(item.source)+'">Source ↗</a>'+
    '<span>'+escape(item.licence)+'</span></div></article>';
}

function info(item) {
  const { swatches } = palette(item);
  const other = alternate(item);
  let palettes = "";
  if (other) {
    const css = read('themes/layers/'+item.id+'/'+other.id+'.css');
    const second = parsePalette(previewCSS(css,other.appearance),item.id).swatches;
    palettes = ' data-palettes="'+escape(JSON.stringify({[item.appearance]:swatches,[other.appearance]:second}))+'"';
  }
  const dot = ({value}) => '<i aria-hidden="true" style="background:'+value+'"></i>';
  const chips = swatches.map(s => '<button type="button" data-hex="'+s.value+
    '" title="Copy '+s.label+' colour">'+dot(s)+'<span><small>'+s.label+'</small>'+s.value+'</span></button>');
  const local = 'themes/'+item.id+'.LICENSE.txt';
  const licence = require('node:fs').existsSync(local) ? local :
    item.licence === 'GPL-3.0' ? 'themes/GPL-3.0.txt' : escape(item.source)+'?tab=license-1-ov-file';
  const icon = path => '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+path+'"/></svg>';
  return '<details class="theme-info"'+palettes+'><summary><span class="infoIcon">'+
    icon('M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 11v5m0-9v.4')+'</span>About this theme'+
    '<span class="badge">'+(item.appearance==='dark'?'Dark':'Light')+'</span>'+
    '<span class="miniPalette">'+swatches.map(dot).join('')+'</span>'+icon('m6 9 6 6 6-6')+'</summary>'+
    '<div class="unfold"><section><h2>'+escape(item.name)+'</h2><p>'+descriptionHTML(item.description)+'</p>'+
    '<div class="sources"><a href="'+escape(item.source)+'" target="_blank" rel="noopener noreferrer">'+
    icon('M9 7l-5 5 5 5m6-10 5 5-5 5M14 4l-4 16')+'View source</a>'+
    '<a href="'+licence+'" target="_blank" rel="noopener noreferrer">Licence · '+escape(item.licence)+
    icon('M14 4h6v6m0-6L10 14M9 5H4v15h15v-5')+'</a></div></section>'+
    '<section class="palette"><h2>Colour palette</h2><div class="chips">'+chips.join('')+
    '</div><div role="status" id="copied"></div></section></div></details>';
}

// Publish the exact source revision and derive credits from the reviewed catalogue.
// A listing-only entry has no hosted CSS or licence file.
function licencePage() {
  const repository = 'https://github.com/PASSK3YS/standard-notes-theme-builder';
  const revision = process.env.GITHUB_ACTIONS === 'true'
    ? require('node:child_process').execFileSync('git', ['rev-parse', 'HEAD'], {cwd: root, encoding: 'utf8'}).trim()
    : 'main';
  const rows = [...themes].sort((a,b) => a.name.localeCompare(b.name, 'en')).map(item => {
    const notice = 'themes/' + item.id + '.LICENSE.txt';
    const file = require('node:fs').existsSync(notice) ? notice : 'themes/GPL-3.0.txt';
    if (file !== notice && item.licence !== 'GPL-3.0') throw Error('Missing licence for ' + item.id);
    return '<li><a href="' + repository + '/blob/main/' + file + '">' + escape(item.name) +
      ' ↗</a><span>' + escape(item.creator) + ' · ' + escape(item.licence) + '</span></li>';
  });
  const page = read('licence/index.html')
    .replace(/<!-- theme licences -->[\s\S]*?<!-- end theme licences -->/, () => '<ul>' + rows.join('\n') + '</ul>')
    .replaceAll(repository + '/tree/main', repository + '/tree/' + revision)
    .replaceAll(repository + '/blob/main/', repository + '/blob/' + revision + '/');
  writeFileSync('licence/index.html', page);
}

async function generate() {
  const urls = [];
  for (const item of themes) {
    if (!validEntry(item)) throw Error('Invalid theme entry');
  }
  licencePage();
  const logo = await loadImage(Buffer.from(read('assets/favicon.svg').replace('<svg ', '<svg width="112" height="112" ')));
  mkdirSync('assets/share',{recursive:true});
  const template = read('preview/index.html');
  function page(path,html,title,description,heading,item) {
    const url = origin+path;
    urls.push(url);
    const png = path === "" ? homeCard() : card(logo,heading,item,path==='builder/');
    const file = 'assets/share/'+(existingCards[path] || digest(path))+'.png';
    writeFileSync(file,png);
    const alt = path === "" ? heading+" Five overlapping previews in "+homePresets.join(", ")+"."
      : item ? item.name+' by '+item.creator+' shown on sample notes in a '+item.appearance+' theme.' : heading+' · SN Themes';
    const tags = {'og:site_name':'SN Themes','og:type':'website','og:url':url,'og:image:type':'image/png',
      'og:image:width':'1200','og:image:height':'630','twitter:card':'summary_large_image'};
    for (const prefix of ['og:', 'twitter:']) {
      Object.assign(tags,{[prefix+'title']:title,[prefix+'description']:description,[prefix+'image']:origin+file+'?v='+digest(png),[prefix+'image:alt']:alt});
    }
    const metadata = ['<!-- share -->','<link rel="canonical" href="'+url+'">',
      ...Object.entries(tags).map(([key,value])=>'<meta '+(key.startsWith('og:')?'property':'name')+'="'+key+'" content="'+escape(value)+'">'),
      '<!-- /share -->'].join('\n  ');
    html = html.replace(/  <!-- share -->[\s\S]*?<!-- \/share -->\n/,'')
      .replace('  <link rel="icon"',()=> '  '+metadata+'\n  <link rel="icon"');
    if(path) mkdirSync(path,{recursive:true});
    writeFileSync(path+'index.html',html);
  }
  for (const [path,heading] of [['','Make Standard Notes your own.'],['directory/','Theme Directory'],['builder/','Theme Builder']]) {
    let html = read(path+'index.html');
    if (path === 'directory/') {
      html = html.replace('<div class="collection" id="cards"></div>', () =>
        '<div class="collection" id="cards">'+[...gallery].reverse().map(listing).join('')+'</div>')
        .replace('Loading themes…', gallery.length+(gallery.length===1?' theme':' themes'));
    }
    const title = html.match(/<title>(.*?)<\/title>/)[1].replaceAll('&amp;', '&');
    page(path,html,title,html.match(/<meta name="description" content="([^"]+)"/)[1],heading);
  }
  for (const item of themes) {
    const kind = item.appearance === 'dark' ? 'Dark' : 'Light';
    const qualifier = alternate(item) ? 'Light and Dark ' : item.id === 'lights-out' ? 'Black ' : new RegExp('\\b'+kind+'\\b','i').test(item.name) ? '' : kind+' ';
    const title = item.name+' '+qualifier+'Theme for Standard Notes | SN Themes';
    const action = item.install ? 'Preview and install ' : 'Preview ';
    const description = action+item.name+', a '+(alternate(item)?'light and dark':item.appearance)+' theme for Standard Notes by '+item.creator+'. '+descriptionParts(item.description).map(part=>part.text).join('');
    const html = template.replace('<base href="../">','<base href="../../">')
      .replace(/<title>.*?<\/title>/,()=>'<title>'+escape(title)+'</title>\n  <meta name="description" content="'+escape(description)+'">')
      .replace('class="showcase"', 'class="showcase" data-preview="'+item.id+'"')
      .replace('Loading preview…',()=>'<h1>'+escape(item.name)+'</h1>'+credit(item))
      .replace('<!-- theme details -->',()=>info(item));
    page('preview/'+item.id+'/',html,title,description,item.name,item);
  }
  writeFileSync('sitemap.xml', '<?xml version="1.0" encoding="UTF-8"?>\n'+
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+
    urls.map(url=>'  <url><loc>'+escape(url)+'</loc></url>').join('\n')+'\n</urlset>\n');
}
generate().catch(error=>{
  // Only controlled diagnostics may be displayed in a public issue.
  if (process.env.SN_REVIEW==='1' && process.env.RUNNER_TEMP &&
      error instanceof require('./theme-css.cjs').ReviewError) {
    writeFileSync(resolve(process.env.RUNNER_TEMP,'spotlight-error'),
      error.message+' Once corrected, remove and reapply the approval label to retry.');
  }
  throw error;
});
