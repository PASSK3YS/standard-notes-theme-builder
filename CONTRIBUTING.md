# Contributing

## Share a theme

[Open the theme submission form](https://github.com/PASSK3YS/standard-notes-theme-builder/issues/new?template=theme.yml).

1. In **Add a title**, enter just your theme’s name, for example `Midnight Blue`. GitHub adds the `theme submission` label automatically.
2. Give the original creator’s display name and GitHub username.
3. Choose **Light** or **Dark** and describe the theme in a sentence or two. If you have both versions, submit them separately with distinct names, such as `Coast Light` and `Coast Dark`.
4. Link to the public GitHub repository, the CSS file and its licence. To let visitors install the theme, include a public HTTPS link to your `ext.json` file. You can leave this blank for a preview-only listing.
5. Confirm you have permission to share the theme and submit the form. The issue will be public, so use sample notes in screenshots and leave out personal information.

A maintainer reviews each submission before it appears on Spotlight. To correct a credit or request removal, open an issue with a link to the listing.

## Review a submission

1. Check the source, authorship, permission to redistribute and licence. Keep the copyright notices and include the licence text. Check any optional install link against the source.
2. Read the CSS before trying it. Check for remote requests, concealed controls, misleading overlays and dependencies on another stylesheet. The preview blocks remote resources. A theme installed in Standard Notes may behave differently.
3. Import the stylesheet in the builder. Check the selected note, text contrast, editor menu and both preview sizes. Try the theme in Standard Notes with sample notes as well.
4. Copy the reviewed CSS into `themes/` using a short lower-case filename such as `blue-hour.css`. Add an entry in [catalogue.json](themes/catalogue.json) using the filename without its extension as the ID. Use the original creator’s name and GitHub username. The source should point to the public GitHub repository. Omit `install` if there’s no hosted manifest.
5. Run the tests, check both filters, then open the Spotlight preview and check the install link if supplied. Link the pull request to the submission.

## Work on the site

The builder is in `builder/index.html` and `assets/builder.js`. The gallery is in `index.html` and `assets/spotlight.js`. Both use the same header, typeface and colour scheme. Keep imported CSS inside the sandboxed previews.

Run `node --test tests/*.test.cjs` with Node.js 24. The optional browser check needs Playwright Core and the path to a Chromium executable in `CHROME_BIN`. To try a change locally, run `python3 -m http.server 8080` from the repository folder.

GitHub Pages serves the root of `main`. Changes go live when they’re merged. For UI changes, please include a desktop and a mobile screenshot in your pull request.

## Link previews

When you add a theme or change its colours, name or credits, regenerate the share cards from the repository root with Node.js 24.

```sh
npm install --no-save --package-lock=false @napi-rs/canvas@1.2.1
node scripts/share.cjs
node --test tests/spotlight.test.cjs
```

Check the PNG in `assets/share/` against the live preview. The image uses the theme’s colour variables and sample notes. It won’t show every custom effect. Commit the new images and generated HTML together. The page at `preview/<id>/` is the link to share. Edit `preview/index.html` to change the shared template.
