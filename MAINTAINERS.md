# Maintaining SN Themes

For submissions, bug reports and website contributions, see [Contributing](CONTRIBUTING.md).

## Review a submission

1. Check the source, authorship, permission to redistribute and licence. Keep the copyright notices and include the licence text. If there’s an install link, open the hosted manifest and check its CSS and ZIP against the reviewed source.
2. Read the CSS before trying it. Check for remote requests, concealed controls, misleading overlays and dependencies on another stylesheet. The preview blocks remote resources. A theme installed in Standard Notes may behave differently.
3. Import the stylesheet in the builder. Check the selected note, text contrast, editor menu and both preview sizes. Try the theme in Standard Notes with sample notes as well.
4. Copy the reviewed CSS into `themes/` using a short lower-case filename such as `blue-hour.css`. Add an entry in [catalogue.json](themes/catalogue.json) using the filename without its extension as the ID. The site loads a local copy, so repeat the review when the author updates the theme.

Check the entry against [the catalogue loader](assets/catalogue.js). One invalid entry can stop the whole catalogue loading.

- Use a unique `id` starting with a lower-case letter or digit. Use only lower-case letters, digits and hyphens. The CSS must be non-empty and no longer than 65,536 characters as measured by JavaScript.
- Set `name` to the issue title (up to 64 characters), `creator` to the original creator’s display name and `github` to their username without the @ sign.
- Include a short `description`, set `appearance` to `light` or `dark` and use the licence name for `licence`. Check the licence link in the issue.
- Set `source` to the public repository URL, such as `https://github.com/username/theme`. Use a public HTTPS URL ending in `.json` for `install`. Omit it for preview-only listings.

## Link previews

When you add a theme, change its details or colours, or edit the preview template, regenerate the share cards from the repository root with Node.js 24.

```sh
npm install --no-save --package-lock=false @napi-rs/canvas@1.2.1
node scripts/share.cjs
node --test tests/spotlight.test.cjs
```

The script reads the site domain from `CNAME`. It needs the theme’s `--sn-stylekit-foreground-color` and `--sn-stylekit-background-color` to resolve to six-digit hex colours. Check the PNG in `assets/share/` against the live preview. The image uses the theme’s colour variables and sample notes. It won’t show every custom effect. Commit the new images and generated HTML together. The page at `preview/<id>/` is the link to share. Edit `preview/index.html` to change the shared template.

## Publish and check

1. Run `node --test tests/*.test.cjs` with Node.js 24. Start the [local site](CONTRIBUTING.md#contribute-to-the-website) and check that the theme appears under the correct light or dark filter.
2. Check the creator, source and licence on the Spotlight card. Open **Preview** and check the creator credit and sample notes. If there’s an install link, check that **Install** offers the correct link. Otherwise, the card should say **Preview only**.
3. Link the pull request to the submission. GitHub Pages publishes from the root of `main`, so merging the pull request starts deployment.
4. After deployment, open the theme from [Spotlight](https://snthemes.colfer.net/) and share its permanent preview link in the submission issue.

## Review from GitHub Issues

Keep Pages on main, root. The Spotlight submissions workflow creates missing labels on installation. Run it manually on main to restore missing labels. Only PASSK3YS can trigger decisions on issues labelled `theme submission`.

- Add **changes requested** after leaving specific feedback. The issue stays open or reopens.
- Add **rejected** to decline and close without publication.
- Add **approved** after the source, permission, licence, install and visual checks above. This authorises a direct push to main. No pull request is needed for this route.

Use the compiled GitHub CSS link and the repository's detected licence. The workflow accepts basic palette and typography rules and saves the repository licence alongside the stylesheet. Use the manual route for complex CSS or custom licences. The checks cannot verify ownership, visual quality or the behaviour of an external install link.

The workflow tests before pushing, requests a Pages build and checks the public catalogue, stylesheet and preview before commenting and closing. If it fails, inspect the linked run, correct the problem and remove and reapply the decision label. If a commit already landed, retrying approval requests a rebuild without adding another entry. A concurrent push can require a retry. Removing a label does not roll back a published commit.
