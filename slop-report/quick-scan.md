# Quick scan

2026-12-20 · URL: http://localhost:3000 · Code: .

**0 P0 · 1 P1 · 6 P2 · 8 P3**  (P0 blocks release, P1 obvious to visitors, P2 noticeable, P3 polish)

| Sev | Area | Finding | Where | Fix |
|---|---|---|---|---|
| P1 | Share preview | Missing og:title, og:description, og:image | http://localhost:3000 | Add Open Graph tags; og:image 1200x630 per page or post. |
| P2 | Accessibility | Heading level skips from h1 to h3 | http://localhost:3000 | Don't skip heading levels. |
| P2 | First impression | 404 page is the framework or server default |  | Design a 404 page: what happened, and a way back. |
| P2 | SEO | No canonical link | http://localhost:3000 | Add a canonical URL to every page. |
| P2 | SEO | No robots.txt | http://localhost:3000/robots.txt | Serve robots.txt that points to the sitemap. |
| P2 | SEO | No sitemap.xml | http://localhost:3000/sitemap.xml | Generate a sitemap and submit it in Search Console. |
| P2 | Speed | About 3788 KB of first-party JavaScript (uncompressed) on load | http://localhost:3000 | Split heavy parts, remove unused dependencies; aim for under about 200 KB compressed on public pages. |
| P3 | Motion | transition: all | src/components/ui/button.tsx | Transition only transform and opacity (and colours where needed). |
| P3 | Quality | 1 console.log message(s) left in: [HMR] connected | http://localhost:3000 @ 1440px | Remove debug logging from production. |
| P3 | Quality | 2 console.log/debug calls in app code | screenshot.mjs | Remove them or use a logger that is silent in production. |
| P3 | SEO | No JSON-LD structured data | http://localhost:3000 | Add Organization (home) and Product/Article/FAQ where they fit. |
| P3 | Share preview | No twitter:card tag | http://localhost:3000 | Add <meta name="twitter:card" content="summary_large_image">. |
| P3 | Visual | Rendered in overused font(s): Geist | http://localhost:3000 @ 1440px | Choose a distinctive typeface unless it is the brand's own. |
| P3 | Visual | Overused font: Geist | src/app/layout.tsx | Choose a distinctive typeface unless it is the brand's own. |
| P3 | Visual | Tiny tracked uppercase labels (eyebrows/kickers) above headings | src/app/communicator/[id]/page.tsx, src/app/login/page.tsx, src/app/verify/[id]/page.tsx, src/components/wordmark.tsx | Drop the label; let the heading carry the section. |

## Notes
- Scanned http://localhost:3000 -> 200 http://localhost:3000/
- Local URL: domain, HTTPS and header checks are informational only; rerun on the staging or live URL.
- First-party JS referenced by the HTML: 17 files, about 3788 KB uncompressed.
- Scanned code in C:\Users\Doxa\vcp-run\vcp-frontend
- 36 source files scanned.
- The quick scan reads the server HTML and code patterns. It cannot judge taste: run the guided review in SLOP_CHECKER.md for that.
