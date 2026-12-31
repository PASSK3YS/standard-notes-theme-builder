"""SN Themes, 31 December 2026. Add an offline sample workspace to the upstream client."""
from pathlib import Path

view = Path('upstream/packages/web/src/javascripts/Components/ApplicationView/ApplicationView.tsx')
original = view.read_text()
hook = 'void application.launch()'
assert original.count(hook) == 1
view.write_text(original.replace(hook, """void application.launch(true).then(async () => {
    if (window.parent !== window && !document.documentElement.dataset.preview) {
      document.documentElement.dataset.preview = 'loading'
      try {
        if (localStorage.getItem('sn-preview-seeded')) {
          document.documentElement.dataset.preview = 'ready'
          return
        }
        const app = application as any
        const editor = app.componentManager.getDefaultEditorIdentifier()
        for (const [tagName, title, body] of [
          ['Films', 'Cinema list', 'Friday at 7 pm · Screen 4. Meet outside the foyer.'],
          ['Projects', 'A new palette', 'Compare the accent, sidebar, note list and editor. Try changing the theme while this note is open.'],
          ['Travel', 'Weekend in Cork', 'Take the early train on Saturday. Walk along the river, visit the English Market and stop for coffee.'],
        ]) {
          const note = await app.notesController.createNoteWithContent(editor, title, body)
          const tag = await app.mutator.createTagOrSmartView(tagName, undefined)
          await app.mutator.addTagToNote(note, tag)
          await app.itemListController.selectItem(note.uuid, true)
        }
        document.documentElement.dataset.preview = 'ready'
        localStorage.setItem('sn-preview-seeded', 'yes')
      } catch (error) { console.error(error); document.documentElement.dataset.preview = 'failed' }
    }
  }).catch(console.error)"""))

# Keep the upstream components available for type checking but unmounted.
import re
for component, names in [('ApplicationView',['LocalizationLabsSpotlightModal']),
                         ('ContentListView',['NoAccountWarning']),
                         ('Footer',['AccountMenuButton','UpgradeNow'])]:
    path = view.parent.parent/component/(component+'.tsx')
    code = path.read_text()
    for name in names:
        code, count = re.subn(r'<'+name+r'\b.*?/>',lambda m:'{Boolean(false) && '+m[0]+'}',code,flags=re.S)
        assert count == 1, name
    path.write_text(code)

# The embedded client has no account. Do not mount credential forms, even
# when opened through preferences, shortcuts or alternate menu paths.
for module, component in [
    ('Preferences/Panes/Account/Authentication','Authentication'),
    ('Preferences/Panes/HomeServer/HomeServer','HomeServer'),
    ('AccountMenu/AccountMenu','AccountMenu'),
    ('AccountMenu/SignIn','SignInPane'),
    ('AccountMenu/CreateAccount','CreateAccount'),
    ('Footer/UpgradeNow','UpgradeNow'),
]:
    path = view.parent.parent/(module+'.tsx')
    code = path.read_text()
    marker = next(line for line in code.splitlines()
                  if line.startswith('const '+component) and line.endswith('=> {'))
    path.write_text(code.replace(marker,marker+"""
  if (window.parent !== window) {
    return <p>Accounts and sync are disabled in this sample preview.</p>
  }""",1))

navigation = view.parent.parent/'Tags/Navigation.tsx'
code = navigation.read_text()
account = code.index('application.accountMenuController.toggleShow()')
start = code.rindex('<RoundIconButton',0,account)
end = code.index('/>',account)+2
assert 'Go to account menu' in code[start:end]
navigation.write_text(code[:start]+code[end:])
