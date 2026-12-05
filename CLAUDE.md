# iconic.onl — standing rules (read before any change)

@AGENTS.md

These are Patrick's standing instructions. **His newest instruction wins.** When he changes his mind, edit this file in the same commit as the change, replacing the old rule rather than adding a conflicting one.

## Styling
- **Read [style-guide.yaml](style-guide.yaml) before any copy or design change.** It is the machine-readable style guide (logo, color, type, components, spacing, imagery, voice) and the single source: the visual guide at /preview/style-guide/ is rendered from it, and [STYLE_GUIDE.md](STYLE_GUIDE.md) is the same rules as text. If they disagree, the YAML wins. After changing color tokens, run `python3 scripts/check-style-guide.py`.
- One design system. All font sizes, colors and spacing come from shared CSS custom properties (tokens) in the shared stylesheet. Do not introduce new font-size, color or spacing values.
- No per-page `<style>` blocks and no inline `style=""` for anything visual. Fix the shared stylesheet instead of patching a page.
- Change the system, not the instance: a sitewide look change is made once, in the stylesheet.
- Known debt (2026-11-17): 4 stylesheets (styles.css, mobile-first.css overriding it, offers.css, learning-paths.css), ~121 distinct font-size declarations, 14 of 33 pages with their own `<style>`. Consolidation is NOT yet approved; do not start it unasked. Don't make it worse.

## Process
- Do only what Patrick asked. A question or complaint is not a request for work.
- The site is live: pushing to `main` publishes iconic.onl. Design or layout changes go to a preview first (e.g. /preview/) and reach the root only after Patrick approves. Factual fixes he asked for (prices, copy) may go straight to main.
- Pushing to main rebuilds gh-pages with rsync --delete: port any gh-pages-only commits first.
- Rollback: branch `rollback/pre-first-fix-2026-11-24` / tag `live-2026-11-24-before-first-fix` (homepage before the First Fix went live); `rollback/pre-golive-2026-11-18` (site before the 2026-11-18 preview went live); older: `rollback/pre-launch-2026-11-17`; old homepage at /classic/.

## Copy and offers (as of 2026-11-26)
- Homepage (live 2026-11-26): hero "Move first." with the WAC-ad knight, then the free call ("Bring one problem. I'll fix it on the call."), proof, training/build/retainer cards, "Who holds the keys?", demo. Every booking button says BOOK THE FREE CALL and opens Calendly. The $1,000 First Fix and the $1,000 Evaluation are retired; /services/evaluation/ redirects to /#first-fix. Rollback for this change: branch `rollback/pre-free-call-2026-11-26`.
- Preview (2026-12-04, from a first-time prospect's critique; Patrick approved): the free call promises "leave with a clear plan", not "fixed"; one plain line under "Move first." says what ICONIC delivers and that it is for owners from a one-lawyer practice up (no size screen); no dealership line in the hero and proof stays below the free call (Patrick: up top it made the site look built for auto dealers); an "Email me your problem" mailto sits beside booking; a six-question FAQ (#questions) replaces the repeated "intelligence stays yours" section. The 439-skill catalog stays with training, not on the main pages. No profession named in the hero (Patrick: "why the fuck you put lawyer on the top"). Pricing (#offers, "What it costs") comes right after the free call, one card per starting point. Builds are "scoped in writing" and taken "a few at a time", not "by invitation". FAQ says running costs depend on the setup and are quoted in writing; never put hardware or upkeep dollar figures on the site (Patrick: the range is too wide).
- Hero copy (Patrick wrote it, 2026-12-05; use word for word, do not edit): "I'll teach you AI." section with LEARN AI, then "AI leveled the playing field. Compounding intelligence is how you get ahead." section (#own) with OWN YOUR INTELLIGENCE.
- Value proposition (Patrick, 2026-12-04): a progression. "I can teach people AI. I can meet them where they're at. And then if they want to go deeper, I can teach them about owning their own intelligence." Lead with teaching (hero primary button LEARN AI); ownership and the compounding edge over competitors ("Know more. Move first.") are the deeper rung, not the headline. Privacy is not the pitch. The ladder (#offers) sits right under the hero.
- Look (2026-12-04): Patrick wants "buying colors, not browsing colors". /preview/ uses the green and gold look Patrick picked (`body.look-green` in offers.css). The hero knight is regraded to gold (hero-knight-gold*.webp) for this look. When it goes live, move those values into the :root tokens and drop the class.
- The full AIpocalypse + "AI you own" argument also lives at /aipocalypse/ (2026-11-24, copied word for word from the homepage). The /preview/ homepage links to it instead of carrying it. When the preview goes live, the homepage keeps a link to /aipocalypse/; never drop that content.
- Prices (2026-12-04, Patrick asked for a retainer range and a middle package; numbers chosen by Claude for him to change, preview only): retainer $1,500 to $5,000 a month; "One fix, built" $2,500 fixed. Live site until approved: the first call is free; the monthly retainer has no published price; Training $249 workshop / $1,000 private / $3,000 team (flat, no tax added); Builds from $10,000, by invitation. No small single-agent offer. Never put a company-size or "not for startups" screen on the page.
- Plain words. No "magic" or "genius". The $4,472 figure is a measured price gap, not revenue recovered.
- The homepage and preview do not link to the agent pages (/agents/…) — no menu item, section or footer link (Patrick, 2026-11-24: they confused business visitors). The agent pages stay up for AI tools via sitemap, llms.txt and manifests.
- Agent pages state only what the live catalog says is for sale (check `/mpp-catalog/offers`); no internal status notes ("checkout unavailable", "not yet verified") on public pages.
