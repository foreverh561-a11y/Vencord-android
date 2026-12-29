Vencord Android 10 — floating-window typing stability

• Keep the responsive chat layout active when Discord re-renders the message composer.
• Prevent the server/channel sidebar from appearing when the keyboard opens or text is entered.
• Use the native window width consistently instead of a second CSS viewport breakpoint.
• Preserve the original text editor, drafts, selection and Discord send behavior.
• Add regression checks for typing, keyboard-height changes and temporary layout replacement.
• Apply the bundled Unicode fallback to mention autocomplete, typing status, tooltips and nested display-name text while preserving code fonts.

• Added a native Vencord loading screen with progress, recovery actions and a fade-out.
• Added Android plugin compatibility labels, explanations and filters, plus touch controls for QuickReply.

All build 9 improvements and the permanent release signing configuration are retained.
