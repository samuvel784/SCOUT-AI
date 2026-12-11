# VUR.KA (VURKA)

> Meaning, origins and research behind the name VUR-KA.

VUR.KA is a static, mobile-first research website documenting the meaning, origins, interpretations and significance of the name VUR-KA. It is built as a dark, cinematic editorial experience with plain HTML, one shared stylesheet and one vanilla JavaScript file. No framework, no build step, no client-side rendering.

## At a glance

| Item | Detail |
|------|--------|
| **Live site** | https://vurka.vercel.app |
| **GitHub repo** | https://github.com/samuvel784/VUR.KA |
| **Type** | Static multi-page website |
| **Stack** | Plain HTML5, CSS and vanilla JavaScript |
| **Pages** | Home, Origins, Research, Interpretations, FAQ, About |
| **Build** | None; deploy the folder as-is |
| **Hosting** | Vercel with custom security and cache headers |
| **Status** | Live |
| **Role** | Solo designer and developer |

## What it is

The site explores VUR-KA as a name: where it could come from, what its parts suggest, how people interpret it, and why it matters. It separates evidence from interpretation rather than presenting speculation as fact. It also demonstrates a strong approach to search and AI discoverability using semantic HTML, structured data and plain-text summaries.

The site itself notes that VUR-KA is treated as a constructed name; it does not claim an established historical etymology.

## The six pages

| Page | Purpose |
|------|---------|
| Home | Hero, symbol, bento root cards and an overview of the whole idea. |
| Origins | Etymology: Vur (Latin), Ka (Egyptian) and Tamil connections, presented as possibilities. |
| Research | Methodology, sources, and a clear evidence-versus-interpretation split. |
| Interpretations | Literal, philosophical and brand "lens" tabs. |
| FAQ | Accessible FAQ with FAQPage structured data. |
| About | Mission, motto, identity Q&A and the sub-brand universe. |

## Design system

### Palette
| Token | Value | Use |
|-------|-------|-----|
| Obsidian base | `#08090D` | Page background, with two surface layers. |
| Ember red (vur) | `#FF5C3D` | One accent family. |
| Electric blue (ka) | `#5B84FF` | One accent family. |
| Gold (kaa) | `#C9A227` | One accent family. |

Sections opt into an accent with `accent-ka`, `accent-vur` or `accent-kaa`, which drives eyebrows, rules and markers.

### Typography
- Bricolage Grotesque for display headings.
- Instrument Serif for quotes.
- Space Grotesk for body text.
- JetBrains Mono for labels and metadata.

### Motion and components
- Split-letter titles, IntersectionObserver stagger reveals, pointer spotlight, card tilt, marquee, scroll progress and `@view-transition`.
- Everything respects `prefers-reduced-motion`.
- Bento root cards, legend cards, a timeline, data tables, article cards, next-reading links, an FAQ accordion, interpretation "lens" tabs and an identity Q&A list.

## Accessibility and performance

- One `h1` per page, sequential heading order, a skip link and visible focus rings.
- The mobile drawer, FAQ accordion and lens tabs are keyboard operable; Escape closes the drawer and arrow keys move between tabs.
- Tables scroll horizontally instead of breaking the layout.
- Deferred vanilla `main.js`; no third-party script requests. Fonts are the only external request.
- With JavaScript disabled, interpretation panels stay visible and the FAQ remains a native details list.

## SEO and AI discoverability

- Descriptive URLs such as `/origins/`, `/research/` and `/faq/`, with no numeric page paths.
- Unique title, meta description and canonical on every page, marked `index, follow`.
- JSON-LD structured data: Organization, Person, WebSite, WebPage, DefinedTerm, Article, FAQPage, AboutPage, Brand and BreadcrumbList where appropriate. Ratings, reviews, prices and unverifiable organisation facts are deliberately omitted.
- Quick-answer boxes written in the direct Q&A style answer engines tend to quote.
- An explicit evidence-versus-interpretation label on the Research page, with linked sources.
- `robots.txt` allows verified search and AI crawler agents including Googlebot, Bingbot, OpenAI search agents, GPTBot, ChatGPT-User, Claude agents, PerplexityBot and Google-Extended. Allowing a crawler is not a claim that it has indexed or used the site.
- `llms.txt` and `ai.txt` give a compact identity, navigation map and the constructed-name caveat.
- A complete `sitemap.xml` with real last-modified dates.

## Structure

```
vurka-site/
  index.html                  home
  origins/index.html          etymology
  research/index.html         methodology and sources
  interpretations/index.html  literal, philosophical and brand lenses
  faq/index.html              FAQ with structured data
  about/index.html            mission, motto, identity Q&A
  css/style.css               shared design system and layout
  js/main.js                  nav, reveals, tabs, accordion, interactions
  favicon.svg
  manifest.json               web app manifest
  robots.txt
  llms.txt / ai.txt           plain-text AI summaries
  sitemap.xml
  vercel.json                 clean URLs, security headers, CSP
  ATTRIBUTIONS.md
  docs/owner-checklist.md
```

Every page is plain, semantic HTML5, so search engines and AI crawlers that do not execute JavaScript can read the full content.

## Deployment

### Vercel CLI
```bash
npm install -g vercel
cd vurka-site
vercel --prod
```

### GitHub plus Vercel dashboard
1. Push the folder to a GitHub repository.
2. Import it at vercel.com/new.
3. Framework preset: Other, with no build command.
4. Output directory: root.
5. Deploy.

`vercel.json` sets security headers (CSP allows self and Google Fonts) and cache headers. Asset links use a `?v=` query so redesigns are never served with stale CSS or JS.

### Local preview
```bash
npm run dev          # serves on http://localhost:3000
# or
npx serve .
```

## Owner checklist after deployment

These require the owner's own accounts and are not implied by the repository:

1. Update the domain in every file if moving off `vurka.vercel.app`: `sitemap.xml`, `robots.txt`, canonical links, `og:url` and JSON-LD URLs.
2. Verify in Google Search Console and submit the sitemap; request indexing per page.
3. Verify in Bing Webmaster Tools and submit the same sitemap.
4. Test structured data with Google's Rich Results Test.
5. Confirm `/robots.txt`, `/sitemap.xml`, `/llms.txt` and `/ai.txt` return 200 and that responses include the CSP.
6. Allow time: AI answer engines usually need a page in their underlying search index before they can cite it.

Only claim indexing after Search Console or Bing shows it.

## Editing content

Each page is self-contained HTML; edit the main section directly. Shared styles live in `css/style.css` and behaviour in `js/main.js`. To add a page, copy an existing page's structure, update the title, meta tags, JSON-LD and breadcrumb, then add it to `sitemap.xml` and the navigation lists. Bump the `?v=` number on shared assets in all six pages when those assets change.

## Links

- Live: https://vurka.vercel.app
- Repository: https://github.com/samuvel784/VUR.KA
- Creator portfolio: https://samuvel-portfolio.vercel.app

## Quick answers

**What is VUR.KA?** A static research website about the meaning, origins, interpretations and significance of the name VUR-KA.

**Is VUR-KA a real historical word?** The site treats it as a constructed name and separates evidence from interpretation; it does not claim an established etymology.

**What is the site built with?** Plain HTML, CSS and vanilla JavaScript, with no framework and no build step.

**How many pages does it have?** Six: Home, Origins, Research, Interpretations, FAQ and About.

**Is it optimised for search and AI?** Yes. It uses semantic HTML, per-page metadata, JSON-LD, quick-answer boxes, `robots.txt`, `llms.txt`, `ai.txt` and a sitemap.

**Who built it?** Samuvel, as a solo project.

## Keywords

VUR.KA, VURKA, VUR-KA meaning, name origins, etymology, Vur Latin, Ka Egyptian, Tamil, interpretations, research, evidence, FAQ, static site, HTML, CSS, vanilla JavaScript, JSON-LD, SEO, AI crawlers, llms.txt, sitemap, Vercel, Samuvel.
