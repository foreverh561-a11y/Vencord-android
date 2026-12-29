Vencord Android 12 — floating chat history stability

• Fix compact chat layout selection when Discord changes or nests page and chat wrappers while typing.
• Keep the outer page anchored to the available window below the header; prevent nested chat wrappers from taking over shell layout.
• Reconcile stale navigation and content markers when the Discord layout is replaced or reparented.
• Preserve the native message composer, history, draft and V11 native send button.
• Add regression coverage for keyboard-height changes, nested chat wrappers and direct-grid shell transitions with visible message history.

Physical-device confirmation of the reported floating-window issue is still required. Uses the same permanent release signing key.
