Vencord Android 16 — device-measured floating-window shell fix

• Address the real Honor device layout report: a 494px window had a 92px page beginning at y=402 and a zero-height message list.
• Replace compact desktop grid placement with a bounded vertical flex shell, with temporary important inline geometry to withstand competing desktop/theme rules.
• Prefer the actual in-flow subtitleContainer over fixed overlays when detecting the channel header.
• Restore original inline geometry when returning to fullscreen or replacing the shell.
• Add a regression at 617×494 CSS pixels with competing important styles, five desktop grid rows and a fixed overlay. Keep local privacy-safe diagnostics.

Physical-device confirmation is still required. Permanent release signing is unchanged.
