# Special Wishes

> Express emotions through music, animation and storytelling.

A modern, interactive greeting-card platform. Users build a personalised greeting page with a 3D envelope, photo slideshow, background music and up to five heartfelt letters, then share it as a link. Built by Samuvel as a solo project.

## At a glance

| Item | Detail |
|------|--------|
| **Live site** | https://special-wishes-kohl.vercel.app |
| **GitHub repo** | https://github.com/samuvel784/Special-Wishes |
| **Type** | Full-stack web app (React front end + Supabase) |
| **Stack** | React 18, TypeScript, Vite, Tailwind CSS, Radix UI, Framer Motion, Supabase |
| **Occasions** | 24 occasion types, 12 featured on the homepage |
| **Version** | 1.1.0 (production ready) |
| **Role** | Solo designer and developer |

## The problem it solves

Digital greetings are usually plain text or a static e-card. Special Wishes turns a message into a full multimedia experience: an animated envelope, a Ken Burns photo slideshow, background music, several animated letters and a rotating final card, all delivered through one shareable link.

## Who it is for

- Anyone sending a birthday, anniversary, Valentine's, wedding or festival greeting.
- People who want photos, music and motion instead of a plain message.
- Users who want optional password protection and automatic expiry.
- Anyone who wants a memorable, personalised card in a few minutes.

## Creation flow

1. Choose an occasion (Birthday, Valentine's, Anniversary, Diwali, and more).
2. Add recipient and sender names.
3. Write up to five message boxes plus a short final message for the card back.
4. Upload up to five images and optionally add background music.
5. Set an optional password and an expiry date.
6. Generate the greeting and share the link or QR code.

## Viewing experience

1. Interactive 3D envelope opening with wax seal and particle effects.
2. Password screen if the greeting is protected.
3. Music gate so the visitor can enable audio.
4. Cinematic 3-2-1 countdown.
5. Ken Burns image slideshow with swipe navigation.
6. Animated letter cards (up to five messages).
7. Final rotating 3D card with word-by-word reveal.
8. Celebration effects, confetti and a thank-you state.

## Feature highlights

### Creation and management
| Feature | What it does |
|---------|--------------|
| Greeting wizard | Guided multi-step builder with preview. |
| 24 occasion types | Birthday, Valentine's, Mother's/Father's Day, anniversary, wedding, Diwali, Christmas, graduation, baby shower and more. |
| Multiple messages | Up to five letter boxes plus one final message. |
| Images | Up to five photos with a slideshow. |
| Music | Upload a track or pick from five pre-made Pixabay-licensed tracks. |
| Password protection | Optional passphrase before the greeting opens. |
| Auto-expiry | Set a date after which the greeting and its files are deleted. |
| Auto-save drafts | Saves progress to localStorage every few seconds with a 24-hour restore window. |
| Dashboard | View, search, filter, edit and delete greetings; view counts. |
| Token system | Pay-as-you-go tokens for creating and editing; tokens do not expire. |

### Sharing and discovery
| Feature | What it does |
|---------|--------------|
| Shareable link | Every greeting gets a unique short link. |
| QR code | Downloadable QR code for physical or digital sharing. |
| Swipe-to-copy | Interactive slider that copies the link. |
| Social sharing | WhatsApp, Facebook, Twitter, Telegram and email. |
| Multi-language | English, Hindi and Tamil. |
| View tracking | Counts how many times a greeting was opened. |

### Presentation and polish
| Feature | What it does |
|---------|--------------|
| Animated backgrounds | Five types (nebula, party, moon, nature, snow) plus starfield and cinematic modes. |
| Sound effects | Synthesised envelope crack and celebration chord via Web Audio API, no extra files. |
| HeartStorm game | A small interactive physics game before the thank-you page. |
| Error boundary | Catches React errors and offers a retry instead of a blank page. |
| Heart loader | Full-screen loading overlay with floating hearts. |
| Responsive design | Mobile, tablet and desktop layouts. |

## How it works

- The React front end is built with Vite and TypeScript.
- Supabase stores greeting records (occasion, names, messages, images, music, password hash, expiry, views).
- A greeting is addressed by a code in the URL, for example `/g/:code`.
- If a password is set, the viewer must unlock it before the animation plays.
- Images and music are loaded only when the greeting opens.
- Expired greetings and their files are removed so they cannot be recovered.
- Environment variables: `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`. An optional `VITE_API_BASE` points at a backend.

## Project structure (abridged)

```
src/
  components/      reusable UI: envelope, slideshow, letters, cards
  pages/           home, create, greeting view, dashboard, premium
  types/           greeting and occasion types
  integrations/    Supabase client
public/            logo, audio tracks, static assets
backend/           optional Express backend
DEPLOYMENT_GUIDE.md
GOOGLE_AUTH_SETUP.md
database-migration.sql
```

## Tech stack

- React 18 + TypeScript + Vite
- Tailwind CSS with Radix UI primitives
- Framer Motion for animation
- Supabase (Postgres, storage, optional auth)
- html2canvas and qrcode.react for sharing
- Optional Express backend
- Deployed on Vercel; also works on Netlify or any static host with the Supabase config

## Privacy and limits

- Never commit `.env` files; keys are configured through environment variables.
- Enable Row Level Security on Supabase tables.
- A browser-based password gate is a deterrent, not military-grade secrecy; treat shared links as semi-public.
- Expiry is permanent: once a greeting expires, it and its files are deleted with no recovery.
- Uploading large images or audio affects load time; keep media reasonably sized.

## Links

- Live: https://special-wishes-kohl.vercel.app
- Repository: https://github.com/samuvel784/Special-Wishes
- Creator portfolio: https://samuvel-portfolio.vercel.app

## Quick answers

**What is Special Wishes?** An interactive greeting-card platform for building animated, musical, photo-filled greeting pages and sharing them by link.

**How many occasions are supported?** 24 occasion types, with 12 featured on the homepage.

**Can greetings be private?** Yes, each greeting can have an optional password and an expiry date.

**Where is the data stored?** In Supabase, with an optional Express backend. The site itself is React and TypeScript.

**Does it cost anything to send?** The app uses a token system for creating and editing greetings; tokens do not expire.

**Who built it?** Samuvel, as a solo project.

## Keywords

greeting cards, digital cards, birthday wishes, Valentine's, anniversary, 3D envelope, Ken Burns slideshow, background music, Supabase, React, TypeScript, Vite, Tailwind, Framer Motion, QR sharing, password protection, expiry, Samuvel, Special Wishes.
