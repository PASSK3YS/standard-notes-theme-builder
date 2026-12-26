// Build a clean Pages artifact without writing generated files into the source tree.
const { cpSync, rmSync } = require('node:fs');
const { resolve } = require('node:path');
const root = resolve(__dirname, '..');
const output = resolve(root, '_site');
rmSync(output, {recursive:true, force:true});
for (const path of ['CNAME','LICENSE','index.html','spotlight.html','builder','privacy',
                    'spotlight','themes','preview/index.html','assets']) {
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
  "spotlight/": "39b67a5a14e02874"
};
const digest = value => createHash('sha256').update(value).digest('hex').slice(0,16);
const themes = require('../themes/catalogue.json');
const read = path => readFileSync(path, 'utf8');
const origin = 'https://' + read('CNAME').trim() + '/';
const escape = s => s.replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;').replaceAll('>','&gt;');
if (!GlobalFonts.registerFromPath('assets/fonts/AtkinsonHyperlegibleNext[wght].ttf', 'Atkinson')) throw Error('Missing font');

function palette(item) {
  const css = read('themes/' + item.id + '.css').replace(/\/\*[\s\S]*?\*\//g,'');
  const vars = new Map([...css.matchAll(/(--[\w-]+)\s*:\s*([^;}]+)/g)].map(m => [m[1],m[2].trim()]));
  function colour(key, fallback) {
    let value = vars.get('--sn-stylekit-' + key + '-color');
    for (let i=0; i<12 && value?.startsWith('var('); i++) value = vars.get(value.slice(4,-1).split(',')[0].trim());
    if (value && /^#[a-f0-9]{6}$/i.test(value)) return value;
    if (fallback) return fallback;
    throw Error(item.id + ': check the card colour for ' + key);
  }
  const fg = colour('foreground'), bg = colour('background');
  return {bg, fg, side:colour('secondary-background',bg), accent:colour('info',fg),
    line:colour('border',fg+'33'), selected:colour('contrast-background',bg),
    editor:colour('editor-background',bg), ink:colour('editor-foreground',fg)};
}

function card(logo, title, item, builder) {
  const canvas = createCanvas(1200,630), c = canvas.getContext('2d');
  const p = palette(item || themes.find(t => t.id === 'standard-blue'));
  const base = [16,23,36];
  const tint = (item ? p.accent : '#368bec').slice(1).match(/../g).map(hex=>parseInt(hex,16));
  for (let x=0; x<1200; x++) {
    const rgb = base.map((v,i)=>Math.round(v+(tint[i]-v)*0.4*x/1200));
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
      rect(77,260,174,51,selected,10);
      rect(96,274,19,23,accent,3); rect(100,280,11,2,side);rect(100,286,8,2,side);
      text('Notes',130,294,25,accent,700);
      text('Pinned',96,353,24,fg); text('Archived',96,401,24,fg);
      text('TAGS',96,471,18,fg,700);text('#  Travel',96,519,24,accent,600);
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

function listing(item) {
  const url = 'preview/'+item.id+'/';
  return '<article data-kind="'+escape(item.appearance)+'">'+
    '<div class="theme-title"><h2><a href="'+url+'">'+escape(item.name)+'</a></h2>'+
    '<span class="badge">'+escape(item.appearance)+'</span></div>'+credit(item)+
    '<p>'+escape(item.description)+'</p><div class="meta"><a href="'+escape(item.source)+'">Source ↗</a>'+
    '<span>'+escape(item.licence)+'</span></div></article>';
}

function info(item) {
  return '<details class="theme-info"><summary>About this theme</summary>'+
    '<p>'+escape(item.name)+' is a '+escape(item.appearance)+' theme for Standard Notes. '+escape(item.description)+'</p>'+
    '<a href="'+escape(item.source)+'">View source</a> · '+escape(item.licence)+'</details>';
}

async function generate() {
  const urls = [];
  for (const item of themes) {
    if (!/^[a-z0-9][a-z0-9-]*$/.test(item.id) || !/^https:\/\/github\.com\/[\w.-]+\/[\w.-]+\/?$/.test(item.source))
      throw Error('Invalid theme ID or repository');
  }
  const logo = await loadImage(Buffer.from(read('assets/favicon.svg').replace('<svg ', '<svg width="112" height="112" ')));
  mkdirSync('assets/share',{recursive:true});
  const template = read('preview/index.html');
  function page(path,html,title,description,heading,item) {
    const url = origin+path;
    urls.push(url);
    const png = card(logo,heading,item,path==='builder/');
    const file = 'assets/share/'+(existingCards[path] || digest(path))+'.png';
    writeFileSync(file,png);
    const alt = item ? item.name+' by '+item.creator+' shown on sample notes in a '+item.appearance+' theme.' : heading+' · SN Themes';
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
  for (const [path,heading] of [['','Make Standard Notes your own.'],['spotlight/','Theme Spotlight'],['builder/','Theme Builder']]) {
    let html = read(path+'index.html');
    if (path === 'spotlight/') {
      html = html.replace('<div class="collection" id="cards"></div>', () =>
        '<div class="collection" id="cards">'+[...themes].reverse().map(listing).join('')+'</div>')
        .replace('Loading themes…', themes.length+(themes.length===1?' theme':' themes'));
    }
    const title = html.match(/<title>(.*?)<\/title>/)[1].replaceAll('&amp;', '&');
    page(path,html,title,html.match(/<meta name="description" content="([^"]+)"/)[1],heading);
  }
  for (const item of themes) {
    const kind = item.appearance === 'dark' ? 'Dark' : 'Light';
    const qualifier = item.id === 'lights-out' ? 'Black ' : new RegExp('\\b'+kind+'\\b','i').test(item.name) ? '' : kind+' ';
    const title = item.name+' '+qualifier+'Theme for Standard Notes | SN Themes';
    const action = item.install ? 'Preview and install ' : 'Preview ';
    const description = action+item.name+', a '+item.appearance+' theme for Standard Notes by '+item.creator+'. '+item.description;
    const html = template.replace('<base href="../">','<base href="../../">')
      .replace(/<title>.*?<\/title>/,()=>'<title>'+escape(title)+'</title>\n  <meta name="description" content="'+escape(description)+'">')
      .replace('class="showcase"', 'class="showcase" data-preview="'+item.id+'"')
      .replace('Loading preview…',()=>'<h1>'+escape(item.name)+'</h1>'+credit(item))
      .replace('  <noscript>',()=> '  '+info(item)+'\n  <noscript>');
    page('preview/'+item.id+'/',html,title,description,item.name,item);
  }
  writeFileSync('sitemap.xml', '<?xml version="1.0" encoding="UTF-8"?>\n'+
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+
    urls.map(url=>'  <url><loc>'+escape(url)+'</loc></url>').join('\n')+'\n</urlset>\n');
}
generate();
