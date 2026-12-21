# Quick scan

2026-12-21 · URL: http://localhost:3000 · Code: .

**0 P0 · 0 P1 · 2 P2 · 4 P3**  (P0 blocks release, P1 obvious to visitors, P2 noticeable, P3 polish)

| Sev | Area | Finding | Where | Fix |
|---|---|---|---|---|
| P2 | Security | Raw HTML injection without a sanitiser | src/app/page.tsx | Sanitise with DOMPurify or render as text. |
| P2 | Visual | 5 text elements under 12px | http://localhost:3000 @ 1440px, 390px, 320px | Body 16px; small UI text 12px minimum. |
| P3 | Quality | 2 console.log/debug calls in app code | screenshot.mjs | Remove them or use a logger that is silent in production. |
| P3 | Visual | Rendered in overused font(s): Geist | http://localhost:3000 @ 1440px | Choose a distinctive typeface unless it is the brand's own. |
| P3 | Visual | Overused font: Geist | src/app/layout.tsx, src/app/opengraph-image.tsx, src/server/render.tsx | Choose a distinctive typeface unless it is the brand's own. |
| P3 | Visual | Tiny tracked uppercase labels (eyebrows/kickers) above headings | src/app/communicator/security/two-factor-panel.tsx, src/components/brand.tsx | Drop the label; let the heading carry the section. |

## Notes
- Scanned http://localhost:3000 -> 200 http://localhost:3000/
- Local URL: domain, HTTPS and header checks are informational only; rerun on the staging or live URL.
- First-party JS referenced by the HTML: 11 files, about 613 KB uncompressed.
- Scanned code in C:\Users\Doxa\vcp-run\vcp-frontend
- 69 source files scanned.
- The quick scan reads the server HTML and code patterns. It cannot judge taste: run the guided review in SLOP_CHECKER.md for that.
