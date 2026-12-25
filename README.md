# Standard Notes Theme Builder

I originally made this for [my docs site](https://docs.colfer.net/). I wanted to see what a theme would look like on a few notes without having to package and install it every time I changed a colour.

I’ve given the builder its own home so other people can share their themes and help improve it.

[Open the builder](https://kieran.colfer.net/standard-notes-theme-builder/) · [Browse Theme Spotlight](https://kieran.colfer.net/standard-notes-theme-builder/spotlight.html)

## Making a theme

Pick a starting palette and try changing the accent colour. You can switch between the desktop and phone previews, open a different note, or use the editor menu to see how rich text looks.

If you’ve already written some CSS, choose **Import**. You can paste a few rules or open a stylesheet. Imported rules come after the palette, so if changing a colour seems to have no effect, check the **CSS** tab for an override.

The builder works in your browser. Before you close the tab, choose **Export → Export project**. That gives you a JSON file you can open again later. If you want to install the theme in Standard Notes, the **Files** tab explains how to prepare and host it.

## Sharing a theme

[Submit your theme on GitHub](https://github.com/PASSK3YS/standard-notes-theme-builder/issues/new?template=theme.yml). I’ll check the stylesheet and the credits before it goes on Spotlight. You don’t need to open a pull request to submit a theme.

Found a bug? [Open an issue](https://github.com/PASSK3YS/standard-notes-theme-builder/issues/new) and let me know which browser you used and what happened. If you include a screenshot, please use sample notes.

## Running it locally

From the repository folder, run `python3 -m http.server 8080` and open [localhost:8080](http://localhost:8080/). Spotlight loads its catalogue and stylesheets over HTTP, so opening the HTML file directly won’t load the gallery.

There’s no build step. See [Contributing](CONTRIBUTING.md) for the tests and how to add a theme.

## Credits and licences

This is an independent community project. It isn’t affiliated with Standard Notes.

The builder is [MIT licensed](LICENSE). The themes keep their original licences. See [the catalogue](themes/catalogue.json) for individual credits and source links. The seven original themes use the [GNU GPL v3](themes/GPL-3.0.txt).

The site uses [Atkinson Hyperlegible Next](assets/fonts/OFL.txt) and [fflate](assets/fflate-LICENSE.txt).
