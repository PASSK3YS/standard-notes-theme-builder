const test = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { runInNewContext } = require("node:vm");
const catalogue = require("../themes/catalogue.json");
const read = name => readFileSync(require.resolve("../_site/" + name), "utf8");
const valid = runInNewContext(read("assets/catalogue.js") + "\nvalidEntry");
test("each Spotlight entry has a unique ID, attribution and a local stylesheet", () => {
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
  for (const page of ["index.html", "spotlight/index.html", "builder/index.html", "preview/index.html"]) {
    const html = read(page);
    for (const [,file] of html.matchAll(/(?:src|href)="(assets\/[^"]+)"/g)) assert.ok(read(file.split("?")[0]));
    for (const [,code] of html.matchAll(/<script>([\s\S]*?)<\/script>/g)) new Function(code);
  }
});

test("Homepage, Spotlight and builder links work on both domain and project URLs", () => {
  const home = read("index.html");
  const builder = read("builder/index.html");
  assert.match(home, /<title>Standard Notes Themes &amp; Free Theme Builder \| SN Themes<\/title>/);
  const spotlight = read("spotlight/index.html");
  assert.match(spotlight, /<h1>Theme Spotlight<\/h1>/);
  assert.ok(spotlight.includes('<base href="../">'));
  assert.ok(home.includes('href="spotlight/">Browse themes'));
  assert.match(home, /<iframe[^>]* inert tabindex="-1"/);
  assert.ok(read("spotlight.html").includes("location.replace('spotlight/'"));
  for (const path of ["preview/index.html", ...catalogue.map(t => "preview/" + t.id + "/index.html")]) {
    assert.ok(read(path).includes('href="spotlight/">← Theme Spotlight'));
  }
  assert.match(builder, /<base href="\.\.\/">/);
  for (const page of [home, spotlight, builder, read("privacy/index.html")]) {
    assert.ok(page.includes('href="spotlight/"'));
    assert.match(page, /class="site-logo" href="\.\/".*SN Themes<\/a>/);
    assert.doesNotMatch(page, /href="[^"]*\.html[?#"]?/);
    assert.match(page, /href="builder\/"/);
  }
  assert.ok(read("assets/spotlight.js").includes('"preview/" + item.id + "/"'));
  assert.match(read("spotlight.html"), /location\.replace/);
  for (const root of ["https://example.org/", "https://example.org/project/"]) {
    const base = new URL("../", new URL("preview/?theme=coffee", root));
    assert.equal(new URL("themes/coffee.css", base).href, root + "themes/coffee.css");
  }
});

test("Spotlight previews cannot open a theme in the editor", () => {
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
  for (const item of catalogue.filter(t => t.install)) {
    const button = install(item);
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
    const path = item ? "preview/" + item.id + "/" : ["", "builder/", "spotlight/"][seen.size];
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

test("the preview template and every theme keep the Spotlight footer", () => {
  const footer = read("index.html").match(/<footer>[\s\S]*?<\/footer>/)[0];
  for (const path of ["preview/index.html", ...catalogue.map(t => "preview/" + t.id + "/index.html")]) {
    const html = read(path);
    assert.ok(html.includes(footer), path);
    const base = new URL(html.match(/<base href="([^"]+)"/)[1], "https://example.org/" + path);
    assert.equal(new URL("privacy/", base).pathname, "/privacy/");
  }
});

test("Home uses a static builder sample and each swatch opens the matching preview", async () => {
  const home = read("index.html");
  const buttons = [...home.matchAll(/title="([^"]+)" data-id="([^"]+)" data-palette="([^"]+)"/g)]
    .map(([,title,id,palette]) => ({ title, dataset:{ id,palette }, setAttribute(k,v){ this[k]=v; } }));
  assert.equal(buttons.length,5);
  const els = { "#sample-frame": {parentElement:{style:{setProperty(){}}}}, "#themeLink":{}, "#sample-error":{} };
  const document = { querySelector:s=>els[s], querySelectorAll:()=>buttons };
  let sheet;
  const doc = { body:{}, head:{append(s){sheet=s;}}, createElement:()=>({}),
    documentElement:{style:{setProperty(){}}} };
  const field = {};
  const snapshot = {querySelectorAll:()=>[field],querySelector:()=>({childNodes:[]})};
  const app = {ownerDocument:doc, cloneNode:()=>snapshot, replaceWith(node){assert.equal(node,snapshot);}};
  runInNewContext(read("assets/home.js"), {
    document, catalogue:async()=>catalogue, themeCSS:async item=>read("themes/"+item.id+".css"),
    matchMedia:()=>({addEventListener(){}}), mountSample:(frame,ready)=>ready(app)
  });
  assert.ok(doc.body.inert && field.readOnly);
  for (const button of buttons) {
    await button.onclick();
    assert.equal(sheet.textContent, read("themes/"+button.dataset.id+".css"));
    assert.equal(els["#themeLink"].href,"preview/"+button.dataset.id+"/");
    assert.equal(buttons.filter(b=>b["aria-pressed"]==="true").length,1);
  }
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
  assert.ok(block.includes('href="spotlight/"') && block.includes('href="builder/"'));
});

test("A delayed error cannot hide a newer selection after rapid swatch taps", async () => {
  const buttons = catalogue.slice(0,2).map(({id,name}) => ({
    dataset:{id,palette:"a b c d"},title:name,setAttribute(){}
  }));
  const frame = {parentElement:{style:{setProperty(){}}}};
  const error = {}, link = {};
  const els = {"#sample-frame":frame,"#sample-error":error,"#themeLink":link};
  const doc = {body:{}, head:{append(){}},createElement:()=>({}),documentElement:{style:{setProperty(){}}}};
  const snapshot = {querySelectorAll:()=>[],querySelector:()=>({childNodes:[]})};
  const app = {ownerDocument:doc,cloneNode:()=>snapshot,replaceWith(){}};
  let failFirst;
  const slow = new Promise((resolve,reject)=>{failFirst=reject});
  let attempts = 0;
  runInNewContext(read("assets/home.js"), {
    document:{querySelector:key=>els[key],querySelectorAll:()=>buttons},
    catalogue:async()=>catalogue, themeCSS:()=>++attempts===1?slow:"body{}",
    matchMedia:()=>({addEventListener(){}}), mountSample:(frame,ready)=>ready(app)
  });
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(attempts,1);
  await buttons[1].onclick();
  await buttons[0].onclick();
  failFirst(Error("Late network failure"));
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(frame.hidden,false);
  assert.equal(error.hidden,true);
  assert.equal(link.href,"preview/"+catalogue[0].id+"/");
});

test("each canonical page is in the sitemap with matching search and share metadata", () => {
  const origin = 'https://snthemes.colfer.net/';
  const paths = ['', 'spotlight/', 'builder/', ...catalogue.map(t=>'preview/'+t.id+'/')];
  const urls = [...read('sitemap.xml').matchAll(/<loc>(.*?)<\/loc>/g)].map(m=>m[1]);
  assert.deepEqual(urls,paths.map(p=>origin+p));
  const gallery = read('spotlight/index.html');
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
      assert.ok(html.includes('<details class="theme-info">'));
    }
  }
  assert.equal(titles.size,paths.length);
  assert.equal(descriptions.size,paths.length);
});
