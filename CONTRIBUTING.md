# Contributing

## Request a theme update

Choose **Submit a theme → Request a theme update** in the Theme Directory or [open the update form](https://github.com/PASSK3YS/standard-notes-theme-builder/issues/new?template=update.yml). Paste the preview or repository URL and describe what changed. Include any new file paths, layers or installation links.

We check hosted themes weekly. Use a GitHub branch link for the compiled CSS so future changes can be detected. A maintainer must approve updates before the preview changes. Listing-only entries are reviewed manually.

## Suggest a theme without a licence

Choose **Submit a theme → Listing only** in the Theme Directory or [open the listing form](https://github.com/PASSK3YS/standard-notes-theme-builder/issues/new?template=listing.yml). Use the theme name as the issue title. Credit the original creator, select Light or Dark, write your own description and link the public repository. Leave out CSS, screenshots and install links. After review the card links to GitHub and shows **No licence specified**. There is no hosted preview or direct installation.

## Share a theme with a preview

You’ll need a GitHub account and a public repository containing your CSS and its licence. If you’re using [Theme Builder](https://snthemes.colfer.net/builder/), **Publish theme → Export theme** downloads `theme.css` for you to upload. For an install link, follow the [hosting guide](https://docs.colfer.net/docs/create-a-standard-notes-theme/).

Choose **Publish theme**, check the name and enter a short description. **Submit to directory** opens GitHub in a new tab with those two fields filled in. You can also [open the theme submission form directly](https://github.com/PASSK3YS/standard-notes-theme-builder/issues/new?template=theme.yml).

1. In **Add a title**, check that you’ve entered just your theme’s name (up to 64 characters), for example `Midnight Blue`. GitHub adds the `theme submission` label automatically.
2. Give the original creator’s display name and GitHub username.
3. Choose **Light** or **Dark** under **Appearance** and describe the theme in a sentence or two. For a pair, use one name and choose the default appearance. Enter its stylesheet and install link in the main fields. In **Other appearance**, enter the other complete stylesheet and its optional install link, for example `https://github.com/username/theme/blob/main/dark.css | https://example.org/dark/ext.json`. Both versions must share a repository and licence. The builder’s **Publish theme → Export both stylesheets** creates a ZIP containing just the two CSS files. Extract them before uploading.
4. Link to the public GitHub repository, the CSS file and its licence. To let visitors install the theme, include the maintainer’s public HTTPS link to the Standard Notes manifest. Custom domains and URLs without a file extension are supported for both themes and layers. You can leave this blank for a preview-only listing.
5. If your theme includes optional layers, enter one per line in **Optional layers**. Use up to six separate compiled stylesheets from the same repository, all covered by the linked licence. For example, enter `Soft glow | https://github.com/username/theme/blob/main/glow.css | https://example.org/glow/ext.json`. Omit the last separator and install link for a preview-only layer. Leave this field blank for a standalone theme. Each layer must work on top of the base theme without requiring another layer.
6. Confirm you have permission to share the theme and let SN Themes host its CSS and any layers under the linked licence. Submit the form. The issue will be public, so leave out personal information.

The directory uses sample notes, so you don’t need screenshots or testing notes. A maintainer reviews each submission before it appears in the Theme Directory. To correct a credit or request removal, [contact me privately](https://kieran.colfer.net/contact/) with a link to the listing.

## Report a bug

[Open a bug report](https://github.com/PASSK3YS/standard-notes-theme-builder/issues/new?title=Bug%3A%20) and tell me which page you were on, what you did, what you expected and what happened instead. Include your browser and device, especially if the problem only happens on mobile.

If a particular CSS rule triggers the problem, paste the smallest example that shows it. Please leave out anything private.

## Suggest an improvement

[Share your idea](https://github.com/PASSK3YS/standard-notes-theme-builder/issues/new?title=Suggestion%3A%20). Tell me what you were trying to do and how the change would help. If someone has [already suggested it](https://github.com/PASSK3YS/standard-notes-theme-builder/issues), add your example to their issue.

## Contribute to the website

Contributions to the original SN Themes code are under [AGPL-3.0-only](LICENSE). Keep third-party notices intact and identify any code you bring in under a separate licence. Directory submissions keep the licence chosen by their authors.

Fork the repository and make your changes on a new branch. To try the site locally, run this from the repository folder and open [127.0.0.1:8080](http://127.0.0.1:8080/).

```sh
npm install --no-save --ignore-scripts --package-lock=false @napi-rs/canvas@1.2.1 @asamuzakjp/css-color@4.1.0
node scripts/share.cjs
python3 -m http.server 8080 --bind 127.0.0.1 --directory _site
```

- **Home** uses `index.html`, `assets/home.css` and `assets/home.js`.
- **Theme Directory** uses `directory/index.html` and `assets/spotlight.js`.
- **Theme Builder** uses `builder/index.html` and `assets/builder.js`.
- **Live previews** share `assets/sample.js`. Edit `preview/index.html` for the standalone preview layout and [regenerate the theme pages](MAINTAINERS.md#link-previews). Keep imported CSS inside the sandboxed preview.

Build first, then run `node --test tests/*.test.cjs` with Node.js 24. The optional browser tests need Playwright Core and the path to a Chromium executable in `CHROME_BIN`.

Open a pull request explaining what changed and how you tested it. For visual changes, please include desktop and mobile screenshots using sample notes.

If you’re reviewing a theme or updating share images, see the [maintainer guide](MAINTAINERS.md).
