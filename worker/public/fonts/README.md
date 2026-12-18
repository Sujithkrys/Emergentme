# Fonts

All fonts here are licensed under the SIL Open Font License 1.1. Each family ships with its licence file.
Only these families may be used in Mintframe videos (see docs/ARCHITECTURE.md, "Audio and asset policy").
Files are latin subsets in woff2 format.

| Family (CSS name) | Files | Weights | Licence file |
|---|---|---|---|
| Inter | `inter-latin-{w}-normal.woff2` | 400, 500, 600 | `LICENSE-Inter.txt` |
| Inter Tight | `inter-tight-latin-{w}-normal.woff2` | 300, 400, 500, 600, 700, 800 | `LICENSE-InterTight.txt` |
| Geist | `geist-sans-latin-{w}-normal.woff2` | 400, 500, 600, 700 | `LICENSE-Geist.txt` |
| Geist Mono | `geist-mono-latin-{w}-normal.woff2` | 400, 500 | `LICENSE-Geist.txt` (covers Geist Sans and Geist Mono) |
| Figtree | `figtree-latin-{w}-normal.woff2` | 300, 400, 500, 600, 700, 800 | `LICENSE-Figtree.txt` |
| Sora | `sora-latin-{w}-normal.woff2` | 600, 700 | `LICENSE-Sora.txt` |

Notes:
- Geist Mono is not a `FontFamily` choice in the VideoSpec. Blocks use it for technical accents (code, ids, numbers in UI).
- The subsets do not include symbols such as the command key, arrows or emoji. Use plain text or lucide icons instead.
- No serif or italic-serif fonts anywhere (docs/ARCHITECTURE.md). Emphasis comes from weight and colour.
