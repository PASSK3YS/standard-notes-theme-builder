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
copy('experimental/preview.css',out/'preview.css')
copy('experimental/host.js' ,out/'host.js')
copy('node_modules/fake-indexeddb/LICENSE',out/'indexeddb-licence.txt')
def sub(text,old,new):
    assert text.count(old)==1, old
    return text.replace(old,new)
html = Path('builder/index.html').read_text()
html = re.sub('<title>.*?</title>','<title>Experimental Theme Builder | SN Themes</title><meta name="robots" content="noindex,nofollow">',html)
html = sub(html,'<iframe id="snKC" title="Interactive Standard Notes theme preview" sandbox="allow-same-origin" referrerpolicy="no-referrer"></iframe>','''<iframe hidden id="measure" sandbox="allow-same-origin" title="Palette measurement"></iframe>
      <div class="app-window"><iframe id="snKC" sandbox="allow-scripts" referrerpolicy="no-referrer" title="Experimental Standard Notes web preview"></iframe></div>''')
html = sub(html,'</head>','<link rel="stylesheet" href="builder-experimental/preview.css">\n</head>')
html = sub(html,'snthemes.colfer.net%2Fbuilder%2F','snthemes.colfer.net%2Fbuilder-experimental%2F')
html = sub(html,'<div class="workbar"><h1>Theme Builder</h1>', '''<aside class="trial" aria-label="Experimental preview">
  <svg class="flask" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 3h8m-6 0v7L4 19q-1 2 2 2h12q3 0 2-2l-6-9V3M7 15q3-2 5 0t5 0"/></svg>
  <div class="trial-title"><strong>Experimental preview</strong>
    <span id="preview-state" role="status">Loading…</span>
  </div>
  <p>Sample notes reset on reload. Theme drafts stay in this browser.</p>
  <a class="standard" href="builder/">Standard builder <span aria-hidden="true">↗</span></a>
  <details>
    <summary>Source code &amp; licences <span>Standard Notes modified by SN Themes on 31 December 2026 · AGPL-3.0</span></summary>
    <div class="sources">
      <a download href="builder-experimental/changes.tar.gz">Changes &amp; build scripts</a>
      <a href="https://github.com/standardnotes/app/archive/9cd8ddcf6aca08cca504310ad3b3aa144dc93079.tar.gz">Original source</a>
      <a href="https://github.com/PASSK3YS/standard-notes-theme-builder/tree/REVISION/experimental">Build guide</a>
      <a href="builder-experimental/LICENSE.txt">AGPL-3.0 licence</a>
      <a href="builder-experimental/indexeddb-licence.txt">fake-indexeddb licence</a>
    </div>
  </details>
</aside>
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
# Keep sizing logic and styles in sync across Pages deployments.
for asset in ('preview.css', 'host.js'):
    url = 'builder-experimental/' + asset
    html = sub(html, url, url + '?v=' + os.environ['GITHUB_SHA'])
(out/'index.html').write_text(html)
