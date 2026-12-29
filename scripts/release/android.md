Vencord Android 13 — compact title bar height

• Fix the oversized blank header that still pushed Friends and chat pages down in floating windows.
• Explicitly constrain the compact shell to a 40 CSS-pixel title row, a real notice row and a flexible remaining content row.
• Keep visible notices, navigation, message history, the native composer and fullscreen desktop layout intact.
• Extend regression tests to catch oversized title bars themselves, not just the relative position of chat headers; cover Friends, notices, direct and nested layouts and keyboard-height changes.

Physical-device confirmation remains necessary. Uses the same permanent signing certificate.
