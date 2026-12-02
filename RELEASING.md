# Releasing TwinStudio

## Once, when the GitHub repository exists

1. In `release-info.mjs`, set `githubRepo` to the repository, for example `'owner/TwinStudio'`. This turns on the update check and the **Continue on GitHub** feedback button. Until then, both are hidden and feedback is saved as a text file.
2. On GitHub, open **Settings → Code security** and turn on **Private vulnerability reporting**, so that [SECURITY.md](SECURITY.md) works.
3. Check that the issue forms in `.github/ISSUE_TEMPLATE` appear under **Issues → New issue**.

## Every release

1. Set the new version in `package.json`, for example `0.2.0`, or `0.2.0-beta.1` for a pre-release. TwinStudio compares versions this way, so a release is found only if its tag is newer.
2. Run the tests: `npm test`.
3. Build: `npm run package:windows`.
4. Make the download: `npm run release:zip`. It prints the zip's name and SHA-256 and saves the SHA-256 next to the zip.
5. On GitHub, create a release with the tag `v` + the version (for example `v0.2.0`), attach the zip, and paste the SHA-256 and a short "What's new" into the notes. The update card shows the first 1,500 characters of the notes. Mark it **pre-release** for betas.

Copies of TwinStudio below 1.0.0, or on a pre-release version, also see pre-releases. Copies on 1.0.0 or later see full releases only. Drafts are never shown.
