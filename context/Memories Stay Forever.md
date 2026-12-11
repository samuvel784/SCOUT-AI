# Memories Stay Forever (Album)

> "From strangers to unforgettable stories."

A premium, members-only digital yearbook for the Computer Applications batch of 2023-2026. Built as a fully static React app: no database, no server, no accounts. Member passes are verified on the device and every archive stays local.

## At a glance

| Item | Detail |
|------|--------|
| **Live site** | https://memory-albums.vercel.app |
| **GitHub repo** | https://github.com/samuvel784/Album |
| **Type** | Static React single-page app (PWA) |
| **Role** | Solo designer and developer (Samuvel) |
| **Batch** | Computer Applications, 2023-2026 |
| **Content** | 38 student profiles, 5 themed albums, photo gallery, 4 videos |
| **Status** | Live and maintained |

## The problem it solves

Most yearbooks are either printed once and lost, or shared as a messy folder of photos. Memories Stay Forever turns the whole batch into one polished, searchable, installable website that classmates can revisit for years. It keeps the emotional side (quotes, best moments, messages to the class) alongside the media library.

## Who it is for

- Students of the 2023-2026 Computer Applications batch.
- Anyone commissioning a yearbook for a school, college, team or company.
- Visitors who want to preview the template through the public Guest pass.
- People who prefer a private, offline-capable archive over a social network.

## Feature highlights

### Access and privacy
| Feature | What it does |
|---------|--------------|
| Members-only gate | Per-member passes hashed with PBKDF2-SHA256 (150,000 iterations) via Web Crypto. No plaintext passwords ship. |
| Session | IndexedDB session with a 7-day expiry. |
| Attempt throttle | Light throttle on the login screen. |
| Encrypted backups | Optional AES-GCM encryption for exported backups. |
| Guest demo | A single public Guest pass is shown on the login screen so anyone can preview the template. |

### The archive
| Feature | What it does |
|---------|--------------|
| Albums | College life, Tours and trips, Workplace, Events and farewell, Candid and friends. |
| Gallery | Masonry photos, landscape video grid, search, lightbox with zoom, timeline view. |
| Play yearbook | Full-screen slideshow of the whole archive. |
| Students | Searchable grid and carousel, sortable, with personal favourites. |
| Profiles | Per-student bio, tagline, quote, best moment and message to the class. |
| Memory book | Save favourite students privately on the device. |
| Share cards | Export a 1080x1350 PNG keepsake for any student, generated on-device. |
| Print yearbook | Print-optimised page for the entire batch, ready for "Save as PDF". |
| Command palette | Ctrl/Cmd + K searches names, bios, quotes, albums and pages. |
| Settings | Theme, accent, session details, backup/restore, clear local data. |

### Design and delivery
| Feature | What it does |
|---------|--------------|
| Design system | Token-based styling, light and dark themes, four accent presets, aurora glass, fluid type. |
| Hero | Custom lightweight canvas constellation, no Three.js or external CDN. |
| Imagery | Masonry gallery plus a landscape video grid with posters. |
| Fonts | Self-hosted Cormorant Garamond, DM Sans and Playfair Display, no Google Fonts requests. |
| Motion | Framer Motion with reduced-motion support. |
| Installable | Web manifest and service worker caching the app shell and assets for offline use. |
| Freelance section | Packages, process and FAQ for commissioning a yearbook for any group. |

## How it works

1. A visitor opens the login gate and enters a member pass.
2. The passphrase is hashed in the browser with PBKDF2 and compared with the hashes in `frontend/src/data/access.js`.
3. On success, a session record is written to IndexedDB with a 7-day expiry.
4. Routes load lazily: home, students, gallery, profile, favourites, settings, print.
5. Student data comes from `students.js`; albums and media come from `media.json`.
6. Favourites and the optional encrypted backup never leave the device.
7. In production a service worker caches the shell so the archive works offline.

## Project structure (abridged)

```
frontend/
  index.html              app shell, self-hosted fonts
  public/                 manifest, sw.js, icons, og-image, assets
  src/
    App.jsx               lazy routes, error boundary, providers
    index.css             design tokens, themes, print styles
    context/              Auth, Theme, Favorites
    storage/              db.js, crypto.js, store.js
    data/                 students.js, media.json, access.js, site.js
    components/           Navbar, Hero, Gallery, CommandPalette, ui
    pages/                Home, Students, Gallery, Favorites, Profile,
                          Settings, Print, Login
    utils/                avatar, share card, page meta, focus trap
scripts/generate-pass.js  creates hashed member passes
```

## Tech stack

- React 18 + React Router 6 (lazy routes)
- Vite 8
- Framer Motion (respects reduced motion)
- Tailwind-based token design system
- IndexedDB for local persistence
- Web Crypto: PBKDF2-SHA256 and AES-GCM
- Canvas for on-device share cards
- Service worker + web manifest for PWA/offline
- Vercel for hosting; CI runs install, lint, test and build

## Security boundary (important)

A browser-only app can never make media truly private. This project provides passphrase hashing, a locally stored session, optional encrypted backups and no third-party trackers. It does not stop someone who has the device, guesses a pass, or opens a direct media URL, because files under `public/assets` are served like any static asset. For real access control, put the deployment behind Vercel Password Protection, Cloudflare Access, Netlify password protection or HTTP basic auth.

## Links

- Live: https://memory-albums.vercel.app
- Repository: https://github.com/samuvel784/Album
- Creator portfolio: https://samuvel-portfolio.vercel.app

## Quick answers

**What is Memories Stay Forever?** A members-only digital yearbook website for the 2023-2026 Computer Applications batch, built as a static React PWA.

**Does it use a database or backend?** No. It is fully static and stores sessions, favourites and backups on the device.

**How many students are in it?** 38 student profiles, organised into five themed albums with photos and four videos.

**Can it be used for other batches or groups?** Yes. It has a freelance section and the data lives in editable files, so the template can be rebranded for any group.

**Is the media really private?** No browser-only app can guarantee that. The passphrase gate discourages casual access, but direct asset URLs still work. Use host-level protection for true privacy.

## Keywords

digital yearbook, class memories, college batch 2023-2026, photo gallery, video gallery, members-only, PBKDF2, IndexedDB, PWA, offline, React, Vite, Vercel, share cards, print yearbook, Samuvel, Album.
