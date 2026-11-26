# GitHub testing repository setup

Repository target: https://github.com/sdsitsulthoniyahsambas/rapor-digital-desktop-testing

This development package is configured to publish testing releases only to
`rapor-digital-desktop-testing`. It does not publish to the production repository.

IMPORTANT:
- The current source package version remains 1.3.6 for the initial test installer.
- Do not create a v1.3.7 tag until the source package version has been deliberately
  changed to 1.3.7 and the update changes have been reviewed.
- The workflow publishes only when a `v*` tag is pushed (or manually dispatched).
- For the first upgrade test, install the 1.3.6 testing installer, then publish
  1.3.7 from a separately reviewed source revision.
- Never commit student databases, backups, tokens, or credentials.
- Keep the production repository `rapor-digital-desktop` untouched.
