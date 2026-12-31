"""Generate only /builder-experimental/. Leave the normal builder intact."""
from pathlib import Path
from shutil import copy
import re, os, tarfile
out = Path('_site/builder-experimental')
out.mkdir(parents=True,exist_ok=True)
for file in ['app.css','app.js','LICENSE.txt']:
    copy('compiled/'+file,out/file)
# Supply the exact modified files alongside the pinned upstream archive.
with tarfile.open("compiled/source.tar.gz") as src, tarfile.open(out/"changes.tar.gz","w:gz") as bundle:
    files = src.getmembers()
    assert len(files) == 10 and all(m.name.startswith('packages/web/') for m in files)
    for file in files:
        stream = src.extractfile(file)
        file.name = 'upstream/'+file.name
        bundle.addfile(file,stream)
    for path in ["experimental",".github/workflows/experimental.yml",".github/workflows/pages.yml"]:
        bundle.add(path,filter=lambda m: None if "__pycache__" in m.name else m)
copy('experimental/host.js' ,out/'host.js')
copy('node_modules/fake-indexeddb/LICENSE',out/'indexeddb-licence.txt')
def sub(text,old,new):
    assert text.count(old)==1, old
    return text.replace(old,new)
html = Path('builder/index.html').read_text()
html = re.sub('<title>.*?</title>','<title>Experimental Theme Builder | SN Themes</title><meta name="robots" content="noindex,nofollow">',html)
html = sub(html,'<iframe id="snKC" title="Interactive Standard Notes theme preview" sandbox="allow-same-origin" referrerpolicy="no-referrer"></iframe>','''<iframe hidden id="measure" sandbox="allow-same-origin" title="Palette measurement"></iframe>
      <iframe id="snKC" sandbox="allow-scripts" referrerpolicy="no-referrer" title="Experimental Standard Notes web preview"></iframe>''')
html = sub(html,'<div class="workbar"><h1>Theme Builder</h1>', '''<aside class="trial">
  <div><strong>Experimental</strong> · <span id="preview-state" role="status">Loading Standard Notes…</span>
  <p>Use sample notes only. Notes reset on reload. Theme drafts are saved separately in this browser.</p></div>
  <a href="builder/">Standard builder ↗</a>
  <details><summary>Modified Standard Notes · Source &amp; AGPL</summary>
  <p>Independent web preview modified 31 December 2026. Uses temporary storage, fictional notes and a live CSS connection.
  <a href="builder-experimental/LICENSE.txt">AGPL-3.0</a> · <a href="builder-experimental/changes.tar.gz" download>Modified files and build scripts</a> · <a href="https://github.com/standardnotes/app/archive/9cd8ddcf6aca08cca504310ad3b3aa144dc93079.tar.gz">Upstream source</a> ·
  <a href="https://github.com/PASSK3YS/standard-notes-theme-builder/tree/REVISION/experimental">Integration source and build instructions</a> ·
  <a href="builder-experimental/indexeddb-licence.txt">fake-indexeddb licence</a></p></details></aside>
  <style>.trial{padding:14px 18px;margin:0 0 14px;border:1px solid #8886;border-radius:14px;display:flex;align-items:center;justify-content:space-between;gap:10px 20px;flex-wrap:wrap;font-size:14px}.trial p{margin:5px 0;line-height:1.5}.trial summary{cursor:pointer}.trial details{flex-basis:100%}.trial a{text-decoration:underline;color:inherit}</style>
  <div class="workbar"><h1>Theme Builder</h1>'''.replace('REVISION',os.environ['GITHUB_SHA']))
html = sub(html,'<script>\nmountSample(document.getElementById("snKC"), initBuilder);\n</script>','<script src="builder-experimental/host.js"></script>')
for name in ['builder','saved-themes']:
    s = Path('assets/'+name+'.js').read_text()
    if name=='builder':
        s=sub(s,'themeSheet.textContent = css;', 'themeSheet.textContent = css; window.sendTheme(css);')
    else:
        s=s.replace('sn-builder-v3:', 'sn-experiment-v1:').replace('sn-builder-v2:', 'sn-experiment-old:')
    (out/(name+'.js')).write_text(s)
    html = sub(html,'src="assets/'+name+'.js','src="builder-experimental/'+name+'.js')
(out/'index.html').write_text(html)
