# Maintaining SN Themes

For submissions, bug reports and website contributions, see [Contributing](CONTRIBUTING.md).

## Review a submission

1. Check the source, authorship, permission to redistribute and licence. Keep the copyright notices and include the licence text. Check any optional install link against the source.
2. Read the CSS before trying it. Check for remote requests, concealed controls, misleading overlays and dependencies on another stylesheet. The preview blocks remote resources. A theme installed in Standard Notes may behave differently.
3. Import the stylesheet in the builder. Check the selected note, text contrast, editor menu and both preview sizes. Try the theme in Standard Notes with sample notes as well.
4. Copy the reviewed CSS into `themes/` using a short lower-case filename such as `blue-hour.css`. Add an entry in [catalogue.json](themes/catalogue.json) using the filename without its extension as the ID. Use the original creator’s name and GitHub username. The source should point to the public GitHub repository. Omit `install` if there’s no hosted manifest.

## Link previews

When you add a theme or change its colours, name or credits, regenerate the share cards from the repository root with Node.js 24.

```sh
npm install --no-save --package-lock=false @napi-rs/canvas@1.2.1
node scripts/share.cjs
node --test tests/spotlight.test.cjs
```

Check the PNG in `assets/share/` against the live preview. The image uses the theme’s colour variables and sample notes. It won’t show every custom effect. Commit the new images and generated HTML together. The page at `preview/<id>/` is the link to share. Edit `preview/index.html` to change the shared template.

## Publish and check

1. Run `node --test tests/*.test.cjs` with Node.js 24. Start the [local site](CONTRIBUTING.md#contribute-to-the-website) and check that the theme appears under the correct light or dark filter.
2. Open the preview and check the creator credit, source and licence. If there’s an install link, check that **Install** offers the correct link. Otherwise, the card should say **Preview only**.
3. Link the pull request to the submission. GitHub Pages publishes from the root of `main`, so merging the pull request starts deployment.
4. After deployment, open the theme from [Spotlight](https://snthemes.colfer.net/) and share its permanent preview link in the submission issue.
