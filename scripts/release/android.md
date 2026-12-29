Vencord Android 14 — compact chat history layout

• Fix the remaining floating-window issue where the application title is correct but the channel/DM header and composer sit at the bottom with a blank history.
• Give the identified main chat its own bounded vertical layout, keep horizontal content panels separate, and allocate remaining height to the original message history.
• Preserve Discord's virtualized message list, native send button, drafts, navigation and fullscreen layout.
• Add regression coverage for collapsed desktop grid/subgrid tracks, nonzero scrollable history, nested body wrappers and keyboard height changes.

Physical-device confirmation remains necessary. Uses the same permanent signing certificate.
