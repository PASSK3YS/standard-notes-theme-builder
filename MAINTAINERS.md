# Maintaining SN Themes

For submissions, bug reports and website contributions, see [Contributing](CONTRIBUTING.md).

## Review a listing-only submission

Check that the public GitHub repository belongs to the credited creator or documents their authorship, and that it really is a Standard Notes theme. Check the repository, README, package metadata and stylesheet for licence terms. If the licence is ambiguous, request clarification. Confirm that the description is original and contains no links or media. Apply the usual decision labels. Approval for this form adds metadata to themes/listings.json only. The bot checks the live entry and Directory card before closing the issue.

A listing has no preview page, stylesheet, share image or installation link. If a licence is added later, review a full submission and remove the old listing as part of a manual upgrade.

## Review a light and dark pair

The optional **Other appearance** field adds one complete theme alongside the default. Review both CSS files independently and verify each install link matches its appearance. Test both directory filters, switch versions in the preview and try any optional effects with both versions.

For a manual pair, mark exactly one entry in `layers` with `"appearance": "dark"` or `"appearance": "light"`, opposite the default. The file replaces the base stylesheet. Keep the same reviewed path and upstream tracking conventions as layers. Up to six additional effects may be enabled alongside either version.

## Review a submission with optional layers

Check each layer’s licence, CSS, install manifest and package independently. Try the base alone, each layer separately and the combination on desktop and mobile. Verify that effects do not cover controls or ignore reduced motion. Reject external assets. The automatic checks allow decorative rules without a full base palette. Animations, overlays and complex graphics still need manual review.

For manual listings, add a layers array to the theme in themes/catalogue.json. Each object needs a short unique id and display name, with an optional HTTPS install link. Save the reviewed files under themes/layers/THEME-ID/LAYER-ID.css. Keep each file below 65,536 characters. The optional target value "list" opens the notes list when enabled on narrow phones. The catalogue order is also the CSS order.

Cypherpunk uses Nicholas Truglia’s MIT-licensed layers from nickstruglia/standard-notes-cypherpunk at 37d86e72ed579c7c8c9c47fc80c8896331b9ce83. The rain preview embeds the two tiles from scripts/rain-svg.mjs and adapts stacking and the mobile pause selector for the sample. Preserve themes/cypherpunk.LICENSE.txt. The install links point to the author’s original packages.

## Review a submission

1. Check the source, authorship, permission to redistribute and licence. Keep the copyright notices and include the licence text. If there’s an install link, open the hosted manifest and check its CSS and ZIP against the reviewed source.
2. Read the CSS before trying it. Check for remote requests, concealed controls, misleading overlays and dependencies on another stylesheet. The preview blocks remote resources. A theme installed in Standard Notes may behave differently.
3. Import the stylesheet in the builder. Check the selected note, text contrast, editor menu and both preview sizes. Try the theme in Standard Notes with sample notes as well.
4. Copy the reviewed CSS into `themes/` using a short lower-case filename such as `blue-hour.css`. Add an entry in [catalogue.json](themes/catalogue.json) using the filename without its extension as the ID. The site loads a local copy, so repeat the review when the author updates the theme.

Check the entry against [the catalogue loader](assets/catalogue.js). One invalid entry can stop the whole catalogue loading.

- Use a unique `id` starting with a lower-case letter or digit. Use only lower-case letters, digits and hyphens. The CSS must be non-empty and no longer than 65,536 characters as measured by JavaScript.
- Set `name` to the issue title (up to 64 characters), `creator` to the original creator’s display name and `github` to their username without the @ sign.
- Include a short `description`, set `appearance` to `light` or `dark` and use the licence name for `licence`. Check the licence link in the issue.
- Set `source` to the public repository URL, such as `https://github.com/username/theme`. Use the maintainer’s public HTTPS manifest link for themes and layers. Custom domains and extensionless paths are allowed. The bot checks the URL format only. Confirm the exact link in the upstream installation instructions and verify it returns a Standard Notes manifest before approving. Omit it for preview-only listings.

## Review theme updates

**Theme updates** runs on Mondays at 09:17 UTC. Run it from Actions on main for an extra check. A request through **Submit a theme → Request a theme update** also checks the matching hosted theme. The scanner can open issues but cannot push changes.

1. Open the bot’s **theme update** issue. Compare the local and upstream files, review the CSS and licence, and test the preview as for a new submission. Check the original request for any other changes.
2. Only PASSK3YS can apply `approved` to the bot’s review issue to publish compatible CSS changes. Applying it to a request does nothing. The bot checks the snapshot and approval again before pushing, then verifies the published files. If files changed, run the checker again and review the new issue.
3. Close a review to decline that snapshot. The checker reuses earlier reviews, including closed ones. Reopen an earlier review and reapply approval if needed. Close any related request once resolved.
4. Review licence changes, missing or renamed files, adapted layers and CSS outside the automated checks manually. Keep all notices and adaptations. Use a reviewed pull request for those changes, new layers, metadata, installation links and listing-only entries. If a check fails, see the Actions log for the affected theme.

New approved submissions store the submitted GitHub ref and CSS path under `upstream.css`, with optional `upstream.layers` keyed by layer ID. Use a branch for ongoing updates. A pinned tag or commit stays pinned. For manually added themes, record the same paths in `scripts/theme-sources.json`. Its `adapted` map records the reviewed upstream Git blob ID of each locally modified layer. Update it only after reviewing and applying changes. The checker never downloads installation packages.

## Link previews

GitHub Actions builds the published site in `_site/` from a clean directory on each deployment. Commit only source changes. The generator builds a page at `preview/<id>/` and one PNG with a stable filename and a content-based version query per theme, plus the homepage, Directory and builder cards. It copies the public files and excludes the repository's scripts, tests and old share directory.

To check the build locally with Node.js 24, run

```sh
npm install --no-save --ignore-scripts --package-lock=false @napi-rs/canvas@1.2.1 @asamuzakjp/css-color@4.1.0
node scripts/share.cjs
node --test tests/spotlight.test.cjs
```

Check the generated PNGs in `_site/assets/share/`. The preview template is `preview/index.html`. Use static CSS colours for the StyleKit foreground and background. The generator resolves variables and converts named colours, hex, RGB, HSL, HWB, Lab, LCH, OKLab, OKLCH, color() and color-mix() to sRGB hex, keeping transparency. The cards use palette colours and sample notes, so custom CSS effects can look different.

## Publish and check

1. Run `node --test tests/*.test.cjs` with Node.js 24. Start the [local site](CONTRIBUTING.md#contribute-to-the-website) and check that the theme appears under the correct light or dark filter.
2. Check the creator, source and licence on the directory card. Open **Preview** and check the creator credit and sample notes. If there’s an install link, check that **Install** offers the correct link. Otherwise, the card should say **Preview only**.
3. Link the pull request to the submission. Merging into `main` starts the Publish SN Themes workflow. Run it manually on main to rebuild without changing source.
4. After deployment, open the theme from [Theme Directory](https://snthemes.colfer.net/directory/) and share its permanent preview link in the submission issue.

## Review from GitHub Issues

Keep the Pages source set to GitHub Actions. The Theme Directory submissions workflow creates missing labels on installation. Run it manually on main to restore missing labels. Only PASSK3YS can trigger decisions on issues labelled `theme submission`.

- Add **changes requested** after leaving specific feedback. The issue stays open or reopens.
- Add **rejected** to decline and close without publication.
- Add **approved** after the source, permission, licence, install and visual checks above. This authorises a direct push to main. No pull request is needed for this route.

Use the compiled GitHub CSS link and the repository's detected licence. The workflow saves the repository licence alongside the stylesheet. It accepts palette, typography and selected decorative properties, child selectors, :has(), simple @supports property checks, @media print and a narrow subset of embedded SVG path icons. Print overrides are excluded from share cards. Rules inside conditions still undergo screening. A blocked report identifies the line to correct. A manual review report means automatic publication stopped and a maintainer should inspect the rule before using the manual route. Use the manual route for complex CSS or custom licences. The checks cannot verify ownership, visual quality or the behaviour of an external install link.

The workflow tests before pushing, sends the `spotlight-approved` repository dispatch event and checks the public catalogue, stylesheet, preview and PNG before commenting and closing. If it fails, inspect the linked run, correct the problem and remove and reapply the decision label. If a commit already landed, retrying approval requests a rebuild without adding another entry. A concurrent push can require a retry. Removing a label does not roll back a published commit.

## Unclassified licences

When GitHub cannot classify a licence, compare the full licence text with the original terms. A heading alone is insufficient. Check and preserve all copyright notices, including those for any work the theme builds on.

The bot accepts an unclassified licence only if the repository and licence file path are explicitly approved and the file matches the reviewed copy in `scripts/reviewed-licences/` byte for byte. If the file changes, review the differences before updating the reference copy and retrying the submission.
