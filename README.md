# SN Themes

![preview](https://raw.githubusercontent.com/PASSK3YS/standard-notes-theme-builder/refs/heads/main/SN-Themes-PreviewV2.png)

I originally made this for [my docs site](https://docs.colfer.net/). I wanted to see what a theme would look like on a few notes without having to package and install it every time I changed a colour.

I’ve given the builder its own home so other people can share their themes and help improve it.

[Home](https://snthemes.colfer.net/) · [Browse Theme Directory](https://snthemes.colfer.net/directory/) · [Open the builder](https://snthemes.colfer.net/builder/)

## Making a theme

Pick a starting palette and try changing the accent colour. You can switch between the desktop and phone previews, open a different note, or use the editor menu to see how rich text looks.

If you’ve already written some CSS, choose **Import**. You can paste a few rules or open a stylesheet. Imported rules come after the palette, so if changing a colour seems to have no effect, check the **CSS** tab for an override.

The builder works in your browser. Auto-save keeps your draft in this browser by default. Use **Saved themes** to keep separate copies. Turning off auto-save removes the draft and keeps those copies. For a backup, choose **Export → Export project**. That gives you a JSON file you can open again later. If you want to install the theme in Standard Notes, the **Files** tab explains how to prepare and host it.

### Start with a photo or wallpaper

In **Colours → Image to theme**, choose or drop an image. Pick a swatch to set the accent, then preview the colours before applying them. The builder adjusts colours for contrast. If you’re editing a pair, only the selected version changes. Only the colours are saved. Your image stays on your device.

### Make a light and dark pair

In **Colours**, choose **Create light version** or **Create dark version**. Preview the matching palette and choose **Edit as a pair**. Switch between **Light** and **Dark** above the preview. Each version keeps its own colours, typography, layers and custom CSS. Check both previews if your CSS overrides palette colours.

**Saved themes** keeps both versions together. In **Files**, **Export paired project** saves an editable JSON file. **Download both (ZIP)** includes that project plus `light.css` and `dark.css`. For installation, select each version and create its hosting ZIP separately using a different hosting folder for each.

## Sharing a theme

[Submit your theme on GitHub](https://github.com/PASSK3YS/standard-notes-theme-builder/issues/new?template=theme.yml). I’ll check the stylesheet and the credits before it goes in the Theme Directory. You don’t need to open a pull request to submit a theme.

Found a bug? [Open an issue](https://github.com/PASSK3YS/standard-notes-theme-builder/issues/new) and let me know which browser you used and what happened. If you include a screenshot, please use sample notes.

## Running it locally

With Node.js 24 and Python 3, run the following from the repository folder and open [localhost:8080](http://localhost:8080/).

```sh
npm install --no-save --ignore-scripts --package-lock=false @napi-rs/canvas@1.2.1 @asamuzakjp/css-color@4.1.0
node scripts/share.cjs
python3 -m http.server 8080 --bind 127.0.0.1 --directory _site
```

Rebuild after editing. GitHub Actions creates the preview HTML and images during deployment. See [Contributing](CONTRIBUTING.md) for the tests and how to add a theme.

## Credits and licences

This is an independent community project. It isn’t affiliated with Standard Notes or Proton AG.

Copyright © 2026 Kieran Colfer. The original SN Themes website, builder and project tooling are licensed under the [GNU Affero General Public License, version 3 only](LICENSE) (`AGPL-3.0-only`). You may redistribute and modify this software under those terms. It comes without warranty to the extent permitted by law.

If you run a modified version that people interact with over a network, prominently offer those users the corresponding source for your version at no charge. Include the changes and build scripts. Update the source links when hosting a fork.

The change applies to new releases. [Earlier MIT releases](https://github.com/PASSK3YS/standard-notes-theme-builder/blob/c71809f00a03992e0a4446252088e7e1f239d475/LICENSE) retain their existing permissions.

- Themes and layers retain their own licences. See the [catalogue](themes/catalogue.json), [shared GPL v3 text](themes/GPL-3.0.txt) and [theme notices](themes/).
- The bundled [Atkinson Hyperlegible Next](assets/fonts/OFL.txt), [fflate](assets/fflate-LICENSE.txt), [Sass.js](assets/sass-LICENSE.txt) and [LibSass](assets/libsass-LICENSE.txt) retain their original licences. See also the [experimental client and its dependencies](experimental/README.md).
- Using the builder does not by itself apply the AGPL to your original theme. Keep the terms of any code or themes you reuse.

[Website licences and source code](https://snthemes.colfer.net/licence/)
