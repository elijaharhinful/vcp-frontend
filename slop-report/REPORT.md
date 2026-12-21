# Slop report: NPP Verified Communications Platform (vcp-frontend + vcp-backend)

2026-12-20 · Scanned: production build at http://localhost:3100 (frontend) and http://localhost:5001 (API) · Repos: vcp-frontend, vcp-backend · Key pages: home, /verify, /verify/[id] (verified, revoked, no record), /login, 404 · Market: Ghana, English

**Verdict:** Not ready to deploy: 2 P0s (Next.js remote-code-execution holes, no login rate limit) and 6 P1s. Fix those, then ship. The core product (verify flow, copy, result screens) is solid and should be kept.

Local scan, so domain, HTTPS and live-header checks are pending until the Vercel deploy. Lighthouse ran with a backend, a dev server and a build running at the same time, so the blocking-time numbers are probably worse than real: re-measure on Vercel.

## Scores

| Area | Result | Biggest issue |
|---|---|---|
| Visual | Fix | Generic shadcn look, not NPP's: no party logo, shield icon tile, three identical icon cards |
| Copy | Pass | Plain, specific, no slop words or fake numbers |
| UX | Fix | Two equally loud blue buttons (header login vs hero verify); default black 404 |
| Motion | Pass | Almost no motion; one `transition: all` |
| Mobile | Pass | No sideways scroll at 390; layout holds |
| SEO | Fix | No share preview (og:image), robots, sitemap, canonical |
| Speed | Fix | Lighthouse mobile: Perf 70-75 · A11y 96-100 · BP 100 · SEO 100. LCP 0.8-1.0 s, CLS 0, blocking time 1.4-4.9 s |
| Security | Fail | Next.js 16.2.10 has critical RCE advisories; login has no rate limit; session tokens in localStorage |
| Legal | Fix | No privacy notice for communicators' personal data (Ghana Data Protection Act 843) |

## Top five fixes

1. **Update dependencies.** Next 16.2.10 to 16.4.1 or later (7 critical advisories, 4 of them unauthenticated remote code execution), axios to 1.20+, backend express/multer/body-parser/sharp/js-yaml. Must happen before any deploy.
2. **Rate-limit and lock login.** `@nestjs/throttler` is installed but never used. 8 wrong passwords in a row all returned 401 with no slowdown. A guessed admin password lets an attacker publish fake "VERIFIED GENUINE" party notices, which is the exact harm this platform exists to stop.
3. **Restyle to NPP's own look** (see "NPP design direction" below): the real NPP logo, heavy uppercase headlines, the Ghana colours strip, the red brush underline, the navy `#0B1220` footer. Replace the three icon-tile cards.
4. **Move session tokens out of localStorage** into HttpOnly, Secure, SameSite cookies, and turn on MFA for admin accounts (the seed admin has MFA off and a password written in the milestones doc).
5. **Share preview + SEO plumbing**: og:title/description/image (1200x630) and twitter:card on every page, `robots.ts`, `sitemap.ts`, canonical, `noindex` on /login, /communicator and individual /verify/[id] results, and a designed 404.

## All findings

| Sev | Area | What | Where | Fix | Source |
|---|---|---|---|---|---|
| P0 | Security | Next.js 16.2.10: 7 critical (unauthenticated RCE in image optimizer with AVIF/SVG, `use cache`, next/og) and 12 high advisories; frontend total 7 critical / 56 high | vcp-frontend package.json | `pnpm up next@^16.4.1 eslint-config-next@^16.4.1 axios@^1.20`; rerun `pnpm audit --prod` | pnpm audit |
| P0 | Security | Login not rate-limited, no lockout | vcp-backend src/auth/auth.controller.ts | ThrottlerModule globally + tight `@Throttle` on /auth/login and MFA verify; lock after N failures | review (tested) |
| P1 | Security | Backend deps: proxy-addr critical (IP spoofing, matters for the per-IP verify limiter), multer/body-parser DoS, sharp libvips/libheif | vcp-backend | `pnpm up @nestjs/platform-express sharp @nestjs/swagger` to patched versions | pnpm audit |
| P1 | Security | Access and refresh tokens in localStorage (any XSS steals a session that can publish signed comms) | src/lib/session.ts, src/lib/api/mutator.ts | HttpOnly Secure SameSite=Strict cookies set by the API | review |
| P1 | Security | Seed admin has MFA off; seed password is written in NPP_VCP_MILESTONES_v0.1.md | DB seed, files/ | Rotate before deploy; require MFA for ADMIN and APPROVER roles | review |
| P1 | Visual | Not in NPP's style: generic shield-in-tile logo "NPP Verify / VERIFIED COMMS", default shadcn cards; a visitor cannot tell it belongs to the party site | all pages, src/components/wordmark.tsx | Real NPP logo, NPP header/footer pattern, type treatment below | look pass + newpatrioticparty.org |
| P1 | Visual | Three identical icon-tile feature cards under the hero (the classic AI card template) | src/app/page.tsx Feature | Numbered steps in one row with the example "Verify: ID" line drawn as a real message, no icon tiles | impeccable `icon-tile-stack` |
| P1 | SEO | No og:title/description/image, no twitter:card; WhatsApp links to the portal show no preview | src/app/layout.tsx | Metadata defaults + `opengraph-image.tsx` (and a per-result image for /verify/[id]) | quick-scan |
| P2 | UX | Header "Communicator login" is a filled blue button, as loud as the hero's main action "Verify a message"; on phones it is the loudest thing on screen | src/components/site-header.tsx | Header login as a text link; verify stays the one filled button | review @390 |
| P2 | UX | 404 is the framework default: black screen, no way back | missing src/app/not-found.tsx | Designed 404 in the NPP style with a link to /verify | quick-scan, look pass |
| P2 | Security | No security headers (CSP, HSTS, X-Frame-Options/frame-ancestors, nosniff, Referrer-Policy, Permissions-Policy); `X-Powered-By` on both apps | next.config.ts, vcp-backend main.ts | `headers()` in next.config + `poweredByHeader: false`; `helmet` in Nest | probe |
| P2 | Security | Swagger docs public at /api/docs | vcp-backend main.ts | Serve docs only when NODE_ENV is not production | probe |
| P2 | SEO | No robots.txt, sitemap.xml, canonical | src/app | `robots.ts`, `sitemap.ts`, `alternates.canonical` | quick-scan |
| P2 | Speed | Main-thread blocking 1.4-4.9 s on a phone profile; JS is a reasonable 210 KB, so re-measure on Vercel first | all pages | Measure on the deployed URL; then split client-only parts (Providers, TanStack, Zustand) away from the public pages | lighthouse |
| P2 | Speed | /verify/[id] is `force-dynamic`, so results are never cached at the CDN (CLAUDE.md says this page must stay cacheable) | src/app/verify/[id]/page.tsx | `revalidate` (for example 60 s) plus on-demand revalidation on revoke | review |
| P2 | A11y | Heading skips h1 to h3 on home | src/app/page.tsx | h2 for the steps heading or make card titles h2 | quick-scan, impeccable `skipped-heading` |
| P2 | A11y | Low contrast: pink text on red in NO RECORD FOUND (4.0:1); grey code chip on /verify (4.4:1) | verify/[id] NotFoundCard, verify/page.tsx | White text on the red; darker chip text | impeccable `low-contrast` |
| P2 | Legal | No privacy notice for communicators (names, phones, emails, audit log) | missing page | Short privacy notice under Act 843 linked from login | review |
| P3 | Visual | 10px "VERIFIED COMMS" tracked uppercase label in the wordmark; small uppercase eyebrows on result cards | wordmark.tsx, verify/[id], login, communicator/[id] | Drop the wordmark label; result labels to 12px+ sentence case | impeccable `undersized-ui-text`, quick-scan |
| P3 | Visual | One-word last lines and unbalanced hero heading | home, /verify | `text-wrap: balance` on headings, `pretty` on body | impeccable `straggler`, `unbalanced-heading` |
| P3 | Visual | Reassurance paragraph runs ~105 characters a line | src/app/page.tsx | `max-w-[65ch]` | impeccable `line-length` |
| P3 | Motion | `transition: all` on buttons | src/components/ui/button.tsx | Transition colours, transform, opacity only | quick-scan |
| P3 | SEO | No JSON-LD | layout | Organization schema pointing at newpatrioticparty.org | quick-scan |
| P3 | Quality | Repo tooling: no gitleaks, no Dependabot, no PRODUCT.md / DESIGN.md, design skills not installed, no CodeGraph index | both repos | New-project-setup sections 10 and 12 | setup doc |

## NPP design direction (from newpatrioticparty.org)

The colours already match. The style does not. Pulled from their live CSS and HTML:

- **Fonts:** Geist (body and headings, same as VCP) plus **Brisa Pro**, a handwritten script used once per section as a red, slightly rotated note ("We will do it").
- **Colours:** blue-800 `#193CB8` (primary buttons), blue-900 `#1C398E`, red-600 `#E40014` (second button, active nav underline, accents), ink slate-900 `#0F172B`, footer `#0B1220`, Ghana flag red `#CE1126` and gold `#FCD116` in a small three-bar strip.
- **Type:** headlines in heavy (black weight) uppercase, very large ("DEVELOPMENT" at 80px) with a light italic second line ("IN FREEDOM").
- **Buttons:** uppercase, widely tracked, small text, `rounded-md`, filled blue plus filled red pair in the header.
- **Signature details:** hand-drawn red brush underline strokes under headings, a faint blue grid in the hero, the flag-colour strip, the real NPP elephant logo top left.

## Keep these

- The copy: plain, specific, no slop words, no invented numbers or testimonials.
- The NO RECORD FOUND result: bold, screenshot-ready, tells people to share it back into the group.
- The VERIFIED result: exact original text, issuer and scope, published date.
- Colour tokens already equal NPP's (`#193CB8`, `#0F172B`, red); Geist matches their site.
- Lighthouse accessibility 96-100, best practices 100, SEO 100, CLS 0, LCP under 1 s.
- Server-side org scoping on communications (non-admins only see their own org); `.env` and `.git` not served.

## Waivers

- `overused-font` Geist: waived. It is the font newpatrioticparty.org uses, so it is the brand's own. (Proposed; needs your OK.)

## Raw output

`slop-report/quick-scan.md`, `slop-report/impeccable-*.json`, `slop-report/lighthouse-*.report.html`, screenshots in `screenshots/` (shot-npp-hero.png is the reference).

## Re-check after the rewrite (2026-12-21)

The app is now one Next.js 16 app (Better Auth, Drizzle, Neon, S3-compatible storage), restyled to the
approved MagicOS design and live at https://vcp-pilot.vercel.app.

| Check | Before | After |
| --- | --- | --- |
| Quick scan | 0 P0, 1 P1, 6 P2, 8 P3 | 0 P0, 0 P1, 2 P2, 4 P3 (all waived, below) |
| Lighthouse accessibility (mobile) | 96-100 | 100 on every page |
| Lighthouse best practices | 100 | 100 |
| Total blocking time | 1.4-4.9 s | 0.6-1.8 s (local, 4x CPU throttle) |
| `pnpm audit --prod` | 7 critical, 56 high | No known vulnerabilities |
| Security headers | none, X-Powered-By leaked | CSP, HSTS, X-Frame-Options DENY, nosniff, Referrer and Permissions policies, no X-Powered-By |
| Login brute force | 8 wrong attempts, no lockout | 5 attempts per 5 minutes, then 429 |
| End-to-end test (`scripts/smoke.mjs`) | none | 24/24 locally and on production |

Waived: JSON-LD `dangerouslySetInnerHTML` (static object, `<` escaped); Geist (NPP's own font);
console.log in `screenshot.mjs` (dev tool only).
