# Contributing

## Share a theme

[Open the theme submission form](https://github.com/PASSK3YS/standard-notes-theme-builder/issues/new?template=theme.yml).

1. In **Add a title**, leave `[Theme]` in place and type your theme’s name after it. For example, the full title would be `[Theme] Midnight Blue`. You can leave the green dropdown on the left as it is.
2. In **Theme name**, enter just the name, for example `Midnight Blue`.
3. Include a link to the CSS, a short description, the licence and the name of the original creator. If you’ve adapted someone else’s work, please say what you changed and link to the original.

If you have both light and dark versions, submit each one separately so people can find them with the filters. You can submit a stylesheet without hosting an install link.

The form opens a public issue. A maintainer checks the theme before adding it to the site. If you spot an incorrect credit or want a listing removed, please open an issue with a link to the listing.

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
