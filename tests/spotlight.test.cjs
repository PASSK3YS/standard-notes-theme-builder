const test = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { runInNewContext } = require("node:vm");
const catalogue = require("../themes/catalogue.json");
const read = name => readFileSync(require.resolve("../_site/" + name), "utf8");
const valid = runInNewContext(read("assets/catalogue.js") + "\nvalidEntry");
test("each Directory entry has a unique ID, attribution and a local stylesheet", () => {
  assert.equal(new Set(catalogue.map(t => t.id)).size, catalogue.length);
  for (const entry of catalogue) {
    assert.ok(valid(entry), entry.id);
    const css = read("themes/" + entry.id + ".css");
    assert.ok(css.trim() && css.length <= 65536);
    assert.doesNotMatch(css, /@import\b|url\(\s*['"]?https?:/i);
  }
});
test("reject invalid paths, broken credits and unsafe URLs", () => {
  for (const patch of [{ id: "../index" }, { creator: "" }, { install: "javascript:alert()" },
    { source: "https://example.com" }, {appearance: "unknown"}]) {
    assert.equal(valid({ ...catalogue[0], ...patch }), false);
  }
});
test("all pages have local assets and all inline scripts parse", () => {
  for (const page of ["index.html", "directory/index.html", "builder/index.html", "preview/index.html"]) {
    const html = read(page);
    for (const [,file] of html.matchAll(/(?:src|href)="(assets\/[^"]+)"/g)) assert.ok(read(file.split("?")[0]));
    for (const [,code] of html.matchAll(/<script>([\s\S]*?)<\/script>/g)) new Function(code);
  }
});

test("Homepage, Directory and builder links work on both domain and project URLs", () => {
  const home = read("index.html");
  const builder = read("builder/index.html");
  assert.match(home, /<title>Standard Notes Themes &amp; Free Theme Builder \| SN Themes<\/title>/);
  const spotlight = read("directory/index.html");
  assert.match(spotlight, /<h1>Theme Directory<\/h1>/);
  assert.ok(spotlight.includes('<base href="../">'));
  assert.ok(home.includes('href="directory/">Browse themes'));
  assert.match(home, /<iframe[^>]* inert tabindex="-1"/);
  assert.ok(read("spotlight.html").includes("location.replace('directory/'"));
  for (const path of ["preview/index.html", ...catalogue.map(t => "preview/" + t.id + "/index.html")]) {
    assert.ok(read(path).includes('href="directory/" aria-label="Theme Directory"'));
  }
  assert.match(builder, /<base href="\.\.\/">/);
  for (const page of [home, spotlight, builder, read("privacy/index.html")]) {
    assert.ok(page.includes('href="directory/"'));
    assert.match(page, /class="site-logo" href="\.\/".*SN Themes<\/a>/);
    assert.doesNotMatch(page, /href="[^"]*\.html[?#"]?/);
    assert.match(page, /href="builder\/"/);
  }
  assert.ok(read("assets/spotlight.js").includes('"preview/" + item.id + "/"'));
  for (const legacy of ['spotlight.html', 'spotlight/index.html']) {
    const html = read(legacy);
    const script = html.match(/<script>(.*?)<\/script>/)[1];
    for (const base of ['https://example.org/', 'https://example.org/project/']) {
      const url = new URL(legacy+'?ref=test#listing-aqua-light', base);
      runInNewContext(script, { location: { search:url.search, hash:url.hash,
        replace: target => assert.equal(new URL(target,url).href,base+'directory/'+url.search+url.hash) } });
      assert.equal(new URL(html.match(/url=([^"]+)/)[1],url).href,base+'directory/');
    }
  }
  for (const root of ["https://example.org/", "https://example.org/project/"]) {
    const base = new URL("../", new URL("preview/?theme=coffee", root));
    assert.equal(new URL("themes/coffee.css", base).href, root + "themes/coffee.css");
  }
});

test("Directory previews cannot open a theme in the editor", () => {
  const page = read("preview/index.html");
  assert.match(page, /sandbox="allow-same-origin"/);
  assert.doesNotMatch(page, /builder\.js|custom-css|id="studio"/);
  assert.doesNotMatch(read("assets/builder.js"), /themeCSS\(|catalogue\(/);
  assert.doesNotMatch(read("assets/spotlight.js"), /Download CSS|builder\//);
  for (const file of ["index.html", "builder/index.html"]) {
    const script = read(file).match(/<script>([\s\S]*?)<\/script>/)[1];
    const baseURI = "https://example.org/project/";
    let target;
    const location = { search: "?theme=coffee", hash: "", replace: url => target = new URL(url, baseURI) };
    runInNewContext(script, { location, document: { baseURI }, URL, URLSearchParams });
    assert.equal(target.href, baseURI + "preview/?theme=coffee");
  }
});

test("Install offers the selected theme link and handles preview-only submissions", async () => {
  const controls = {};
  const document = {
    createElement: () => ({
      setAttribute() {}, showModal() {}, focus() {},
      querySelector(key) { return controls[key] ??= document.createElement(); },
    }),
    body: { append() {} }
  };
  let copied;
  const navigator = { clipboard: { writeText: text => copied = text } };
  const install = runInNewContext(read("assets/install.js") + "\ninstallButton", { document, navigator });
  assert.equal(install({}).disabled, true);
  for (const item of catalogue.flatMap(t => [t,...(t.layers || [])]).filter(t => t.install)) {
    const button = install(item, !item.appearance);
    assert.equal(button.textContent, "Install");
    button.onclick();
    assert.equal(controls.input.value, item.install);
    await controls[".preview"].onclick();
    assert.equal(copied, item.install);
  }
});

test("each shared page has a unique 1200 × 630 card in the original HTML", () => {
  const origin = "https://snthemes.colfer.net/";
  const seen = new Set();
  for (const item of [null, null, null, ...catalogue]) {
    const path = item ? "preview/" + item.id + "/" : ["", "builder/", "directory/"][seen.size];
    const html = read(path + "index.html");
    const tags = Object.fromEntries([...html.matchAll(/<meta (?:property|name)="([^"]+)" content="([^"]+)"/g)].map(m => [m[1],m[2]]));
    assert.equal(tags["og:url"], origin + path);
    assert.equal(tags["twitter:card"], "summary_large_image");
    for (const key of ["title","description","image","image:alt"]) {
      assert.ok(tags["og:"+key]);
      assert.equal(tags["og:"+key],tags["twitter:"+key]);
    }
    if (item) {
      assert.ok(html.includes('data-preview="' + item.id + '"'));
      assert.ok(html.includes('<base href="../../">'));
      assert.ok(tags["og:title"].startsWith(item.name.replaceAll("&", "&amp;").replaceAll('"',"&quot;").replaceAll("<","&lt;").replaceAll(">","&gt;")));
    }
    const image = tags["og:image"];
    assert.ok(image.startsWith(origin + "assets/share/"));
    const [file,version] = image.split("?v=");
    assert.ok(!seen.has(file));
    seen.add(file);
    const png = readFileSync(require.resolve("../_site/" + file.slice(origin.length)));
    assert.equal(version, require("node:crypto").createHash("sha256").update(png).digest("hex").slice(0,16));
    assert.equal(png.toString("ascii",1,4),"PNG");
    assert.deepEqual([png.readUInt32BE(16),png.readUInt32BE(20)],[1200,630]);
  }
  const files = require("node:fs").readdirSync(__dirname + "/../_site/assets/share");
  assert.equal(files.length, seen.size, "Only referenced thumbnails belong in the deployment");
});

test("the preview template and every theme keep the Directory footer", () => {
  const footer = read("index.html").match(/<footer>[\s\S]*?<\/footer>/)[0];
  for (const path of ["preview/index.html", ...catalogue.map(t => "preview/" + t.id + "/index.html")]) {
    const html = read(path);
    assert.ok(html.includes(footer), path);
    const base = new URL(html.match(/<base href="([^"]+)"/)[1], "https://example.org/" + path);
    assert.equal(new URL("privacy/", base).pathname, "/privacy/");
  }
});

test("Home stack uses four built-in palettes and separate directory links", () => {
  const home = read("index.html");
  const hero = home.slice(home.indexOf('class="hero-track"'), home.indexOf('id="discover"'));
  assert.doesNotMatch(home, /assets\/catalogue|data-preset=/);
  assert.doesNotMatch(hero, /href="preview\//);
  assert.ok(home.includes("assets/palettes.js"));
  assert.ok(read("builder/index.html").includes("assets/palettes.js"));
  assert.match(hero, /sandbox="allow-same-origin"/);
  const palettes = runInNewContext(read("assets/palettes.js")+"\nbuilderPalettes");
  const stops = [...hero.matchAll(/class="hero-stop" style="--slot:(\d+)"/g)];
  assert.deepEqual(stops.map(m => Number(m[1])), [0, 1, 2, 3]);
  for (const name of ["Porcelain", "Linen", "Dusk", "Lagoon"]) {
    assert.ok(palettes.themes.some(theme => theme.name === name));
  }
  const cards = [...home.matchAll(/class="theme" href="preview\/([^/]+)\/"/g)];
  assert.deepEqual(cards.map(m => m[1]), ["nord", "paper", "overcast", "dracula"]);
  for (const [, id] of cards) assert.ok(read("preview/" + id + "/index.html"));
});

test("Homepage links to four accessible FAQ disclosures below the intro", () => {
  const home = read("index.html");
  const intro = home.indexOf('class="home-intro"');
  const jump = home.indexOf('href="#faq"');
  const faq = home.indexOf('id="faq"');
  assert.ok(intro > 0 && intro < jump && jump < faq);
  assert.equal(home.match(/id="faq"/g).length, 1);
  const block = home.slice(faq, home.indexOf("</section>", faq));
  assert.match(block, /tabindex="-1".*aria-labelledby="faq-heading"/);
  assert.ok(block.includes('id="faq-heading"'));
  const rows = [...block.matchAll(/<details>\s*<summary>([^<]+)<span aria-hidden="true"><\/span><\/summary>\s*<p>(.*?)<\/p>\s*<\/details>/gs)];
  assert.equal(new Set(rows.map(row => row[1])).size, 4);
  assert.ok(rows.every(row => row[2].trim()));
  assert.match(block, /SN Themes is an independent project\./);
  assert.ok(block.includes('href="directory/"') && block.includes('href="builder/"'));
});

test("each canonical page is in the sitemap with matching search and share metadata", () => {
  const origin = 'https://snthemes.colfer.net/';
  const paths = ['', 'directory/', 'builder/', ...catalogue.map(t=>'preview/'+t.id+'/')];
  const urls = [...read('sitemap.xml').matchAll(/<loc>(.*?)<\/loc>/g)].map(m=>m[1]);
  assert.deepEqual(urls,paths.map(p=>origin+p));
  const gallery = read('directory/index.html');
  const titles = new Set(), descriptions = new Set();
  for (const path of paths) {
    const html = read(path+'index.html');
    const title = html.match(/<title>(.*?)<\/title>/)[1];
    const desc = html.match(/<meta name="description" content="([^"]+)"/)[1];
    assert.match(title,/Standard Notes/);
    assert.ok(html.includes('<link rel="canonical" href="'+origin+path+'">'));
    assert.ok(html.includes('property="og:title" content="'+title+'"'));
    assert.ok(html.includes('property="og:description" content="'+desc+'"'));
    titles.add(title);
    descriptions.add(desc);
    if (path.startsWith('preview/')) {
      assert.ok(gallery.includes('<h2><a href="'+path+'">'));
      assert.match(html,/<h1>[^<]+<\/h1>/);
      assert.match(html,/<details class="theme-info"[ >]/);
    }
  }
  assert.equal(titles.size,paths.length);
  assert.equal(descriptions.size,paths.length);
});

test("only valid reviewed files can be requested as layers", async () => {
  const item=catalogue.find(t=>t.id==="cypherpunk");
  assert.deepEqual(item.layers.map(l=>l.name),["Digital Rain","Scanlines"]);
  const requests=[];
  const css=runInNewContext(read("assets/catalogue.js")+"\nthemeCSS",{
    fetch:async path=>{requests.push(path);return {ok:true,text:()=>read(path)};}
  });
  await assert.rejects(css(item,{id:"../other"}));
  assert.equal(requests.length,0);
  for(const patch of [{id:"../other"},{id:""},{name:""},{install:"http://example.org/a.json"},{install:item.install}])
    assert.equal(valid({...item,layers:[{...item.layers[0],...patch}]}),false);
  for (const theme of catalogue) for (const l of theme.layers||[]) {
    const source=await css(theme,l);
    assert.doesNotMatch(source,/@import\b|url\(\s*['"]?(?:https?:|inline:|\/\/)/i);
    assert.equal(requests.at(-1),"themes/layers/"+theme.id+"/"+l.id+".css");
  }
  const rain=await css(item,item.layers[0]);
  assert.equal(rain.match(/url\("data:image\/svg\+xml,/g).length,2);
  assert.match(rain,/prefers-reduced-motion/);
});
test("layers toggle independently in stable order on desktop and phone, with retry after failure",async()=>{
  const item=catalogue.find(t=>t.id==="cypherpunk");
  for(const width of [1280,360]){
    const elements=[],styles=[],classes=new Set();
    const element=(tag,textContent,className)=>{
      const el={tag,textContent,className,append(){},setAttribute(k,v){this[k]=v;}};
      elements.push(el);return el;
    };
    const app={ownerDocument:{createElement:()=>({textContent:""}),head:{append:s=>styles.push(s)}},
      classList:{add:n=>classes.add(n),remove:n=>classes.delete(n)},querySelector:()=>null};
    const frame={clientWidth:width,before(){}};
    let resolve,attempts=0;
    const themeCSS=async (theme,layer)=>{
      if(layer.id==="rain")return new Promise(r=>{resolve=r;});
      if(!attempts++)throw Error("offline");
      return layer.id;
    };
    const code=read("assets/preview.js").replace("\nshowPreview();","\n");
    runInNewContext(code+"\nshowLayers",{themeCSS,element,installButton:()=>({})})(item,frame,app,{prepend(){}});
    const [rain,lines]=elements.filter(e=>e.className==="layer-toggle");
    assert.deepEqual(styles.map(s=>s.textContent),["",""]);
    const pending=rain.onclick();
    await rain.onclick();
    resolve("rain"); await pending;
    assert.equal(styles[0].textContent,"");
    await lines.onclick(); assert.equal(lines["aria-pressed"],"false");
    await lines.onclick(); await rain.onclick();
    assert.deepEqual(styles.map(s=>s.textContent),["rain","scanlines"]);
    assert.equal(classes.has("showlist"),width===360);
    await rain.onclick(); assert.deepEqual(styles.map(s=>s.textContent),["","scanlines"]);
    await lines.onclick(); assert.deepEqual(styles.map(s=>s.textContent),["",""]);
  }
});

test('catalogue accepts extensionless HTTPS install links for base and layers',()=>{
  const install='https://themes.example.org/p/AbC123';
  const item={...catalogue[0],install,layers:[{id:'paper',name:'Paper',install:install+'-paper'}]};
  assert.ok(valid(item));
  assert.ok(!valid({...item,install:install+'-paper'}));
  assert.ok(!valid({...item,install:'https://themes.example.org/index.html'}));
});

test("each dedicated preview has a palette, source and licence without site mode controls",()=>{
  for(const item of catalogue) {
    const page=read("preview/"+item.id+"/index.html");
    assert.ok(page.includes('href="'+item.source+'"'));
    assert.ok(page.includes('Licence · '+item.licence));
    const path=page.match(/href="([^"]+)"[^>]*>Licence · /)[1];
    if (path.startsWith('themes/')) assert.ok(read(path).trim().length>0);
    const chips=[...page.matchAll(/data-hex="(#[A-F0-9]{6}(?:[A-F0-9]{2})?)"/g)].map(m=>m[1]);
    assert.ok(chips.length>=1 && chips.length<=6);
    assert.equal(chips.length,new Set(chips).size);
    assert.doesNotMatch(page,/class="mode"|<select/);
    for (const id of ['desktop','mobile','full']) assert.ok(page.includes('id="'+id+'"'));
  }
});

test('link-only listings show the disclaimer and repository without preview assets',()=>{
  const fs=require('node:fs');
  const listings=require('../themes/listings.json');
  const html=read('directory/index.html');
  assert.ok(html.includes('template=listing.yml'));
  assert.ok(html.includes('template=theme.yml'));
  const cards=html.match(/<article class="listing-only".*?<\/article>/gs)||[];
  assert.equal(cards.length,listings.length);
  for(const item of listings) {
    const card=cards.find(c=>c.includes('data-listing="'+item.id+'"'));
    assert.ok(card.includes('No licence specified'));
    assert.ok(card.includes('SN Themes can’t show a live preview of the theme'));
    assert.ok(card.includes('href="'+item.source+'"'));
    assert.doesNotMatch(card,/<iframe|<img|href="preview\/|>Install/);
    assert.ok(!catalogue.some(t=>t.id===item.id));
    for(const file of ['preview/'+item.id,'themes/'+item.id+'.css','themes/'+item.id+'.LICENSE.txt'])
      assert.ok(!fs.existsSync(__dirname+'/../_site/'+file));
    assert.ok(!read('sitemap.xml').includes('/preview/'+item.id+'/'));
  }
});

test('description links preserve punctuation and reject non-web targets and images',()=>{
  const parts=require('../assets/description.js');
  const text='See [A & B](https://example.org/a_(b)?x=1&y=2), then [C](https://example.org/#c).';
  assert.equal(parts(text).map(p=>p.text).join(''),'See A & B, then C.');
  assert.deepEqual(parts(text).filter(p=>p.href).map(p=>p.href),['https://example.org/a_(b)?x=1&y=2','https://example.org/#c']);
  for (const value of ['[x](javascript:alert(1))','[x](data:text/html,test)','[x](//example.org)',
    '[x](https://user@example.org)','![photo](https://example.org/file.png)','[x](https://)','plain text'])
    assert.deepEqual(parts(value),[{text:value}]);
});
test('static directory and theme pages use linked labels and plain metadata',()=>{
  const parts=require('../assets/description.js');
  for(const item of catalogue) {
    const preview=read('preview/'+item.id+'/index.html');
    for(const {href} of parts(item.description).filter(p=>p.href)) {
      const attr='href="'+href.replaceAll('&','&amp;')+'" target="_blank" rel="noopener noreferrer"';
      assert.ok(read('directory/index.html').includes(attr));
      assert.ok(preview.includes(attr));
      assert.doesNotMatch(preview.match(/<meta name="description" content="([^"]+)"/)[1],/\]\(https?:/);
    }
  }
});

test("paired entries offer one alternate stylesheet and two reviewed palettes", () => {
  const item = catalogue.find(t => t.id === "flexoki");
  const [other] = item.layers;
  assert.ok(valid(item));
  for (const patch of [{appearance:"light"}, {appearance:"auto"}, {target:"list"}])
    assert.equal(valid({...item,layers:[{...other,...patch}]}), false);
  assert.equal(valid({...item,layers:[other,{...other,id:"second",name:"Second",install:undefined}]}),false);
  assert.match(read("directory/index.html"), /data-kind="both"[^]*?Flexoki<\/a><\/h2><span class="badge">Light \+ Dark/);
  const html = read("preview/flexoki/index.html");
  const colours = JSON.parse(html.match(/data-palettes="([^"]+)"/)[1].replaceAll("&quot;", '"'));
  const {palette} = require("../scripts/colour.cjs");
  assert.deepEqual(colours.light, palette(read("themes/flexoki.css"),item.id).swatches);
  assert.deepEqual(colours.dark, palette(read("themes/layers/flexoki/"+other.id+".css"),item.id).swatches);
});

test('The licence page covers site code and dependencies while previews retain theme notices', () => {
  const page = read('licence/index.html');
  const base = 'https://github.com/PASSK3YS/standard-notes-theme-builder/';
  assert.match(page, /AGPL-3\.0-only/);
  assert.match(read('LICENSE'), /GNU AFFERO GENERAL PUBLIC LICENSE\s+Version 3, 19 November 2007/);
  assert.equal(read('LICENSE'), readFileSync(require.resolve('../LICENSE'), 'utf8'));
  const ref = page.match(/\/tree\/(main|[0-9a-f]{40})"/)[1];
  const prefix = base + 'blob/' + ref + '/';
  for (const file of ['LICENSE', 'assets/fflate-LICENSE.txt', 'assets/sass-LICENSE.txt',
    'assets/libsass-LICENSE.txt', 'assets/fonts/OFL.txt']) {
    assert.ok(page.includes('href="' + prefix + file + '"'));
    assert.equal(read(file), readFileSync(require.resolve('../' + file), 'utf8'));
  }
  for (const theme of catalogue) {
    const file = 'themes/' + theme.id + '.LICENSE.txt';
    const notice = require('node:fs').existsSync(require('node:path').join(__dirname, '..', file))
      ? file : 'themes/GPL-3.0.txt';
    assert.ok(!page.includes(prefix + notice), theme.id);
    assert.ok(read('preview/' + theme.id + '/index.html').includes('href="' + notice + '"'), theme.id);
    assert.equal(read(notice), readFileSync(require.resolve('../' + notice), 'utf8'));
  }
  for (const path of ['', 'builder/', 'directory/', 'help/', 'privacy/', 'changelog/', 'licence/',
    'preview/', ...catalogue.map(t => 'preview/' + t.id + '/')]) {
    const html = read(path + 'index.html');
    const root = 'https://snthemes.colfer.net/';
    const url = new URL(html.match(/<base href="([^"]+)"/)?.[1] || './', root + path);
    const href = html.match(/<footer>[\s\S]*?<a href="([^"]+)"[^>]*>Licence<\/a>/)[1];
    assert.equal(new URL(href, url).href, root + 'licence/');
  }
});
