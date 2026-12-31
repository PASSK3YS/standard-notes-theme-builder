# Experimental Standard Notes integration

Original SN Themes integration code is licensed under [AGPL-3.0-only](../LICENSE). The modified Standard Notes client retains its [upstream AGPL v3 terms](https://github.com/standardnotes/app/blob/9cd8ddcf6aca08cca504310ad3b3aa144dc93079/LICENSE). Standard Notes is an independent upstream project. This is not an official release.

The experimental page links the complete upstream archive, all modified client source files, integration code, build scripts and licence. Its sample notes and tags live in volatile storage. The regular builder and experimental builder have separate draft and save keys. The experimental frame is intentionally sandboxed without same-origin access. It accepts only CSS on a dedicated message port. The hidden local sample supports palette measurements.

## Rebuild

Use the repository revision linked in the page and check out standardnotes/app at 9cd8ddcf6aca08cca504310ad3b3aa144dc93079 as upstream. Use Node 22.14.0 with Corepack and Python 3. Run the compilation steps in [experimental.yml](../.github/workflows/experimental.yml) to patch and compile the app, or extract the changes archive over the upstream directory from the repository root and skip patch.py. Use the assembly and test steps in [pages.yml](../.github/workflows/pages.yml) to build the experimental page. The temporary IndexedDB adapter is built from fake-indexeddb 6.2.4 (Apache-2.0).

Use only sample data. This browser preview cannot reproduce native device chrome or guarantee installed app behaviour.
