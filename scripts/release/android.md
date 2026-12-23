### Vencord Android 6 · Plugin settings fix

- Fix the missing SearchableSelect error when opening the Plugins tab. Android uses Discord’s searchable combo box for tag filters and single-choice pickers. A standard selection control keeps choices available if Discord changes its components again.
- Keep the desktop interface, existing settings and browser sign-in behavior. Discord will continue to show web presence. This release leaves the experimental Android identification disabled after the build 4 login issue.
- Install over the existing app to keep local data. If you installed the signed build 6 test APK, you already have this exact version.

### Validation and limits

The build 5 error reproduced with cached public Discord assets. The updated tab rendered 152 cards. Touch and keyboard selection, clearing both tags and filtering after resizing to 600 × 480 passed in Chromium. Automated tests cover the missing-component fallback, settings persistence, browser identification, navigation, voice recording fixtures, latency tooltips and in-place upgrade behavior.

A live Discord login, remote platform status and physical MagicPad behavior still need device testing. The source archive includes the plugin assessment in android/AUDIT.md and reproduction details in android/PORTING.md.
