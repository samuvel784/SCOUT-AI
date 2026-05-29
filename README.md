# AVEY AI

<div align="center">

![AVEY AI](https://img.shields.io/badge/AVEY-AI-000?style=for-the-badge&logo=robot&logoColor=white)
![React](https://img.shields.io/badge/React-19-61DAFB?style=flat-square&logo=react&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-6-646CFF?style=flat-square&logo=vite&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5.8-3178C6?style=flat-square&logo=typescript&logoColor=white)
![Gemini](https://img.shields.io/badge/Gemini-2.5%20Flash-4285F4?style=flat-square&logo=google&logoColor=white)
![Vercel](https://img.shields.io/badge/Vercel-Deploy-black?style=flat-square&logo=vercel&logoColor=white)

**A warm, gentle personal assistant powered by Google's Gemini AI — with live knowledge fetched from GitHub**

</div>

---

## How Knowledge Works

AVEY doesn't hardcode project details. Instead, it reads markdown files from a public GitHub repo:

```
samuvel784/AI-Contexts/
└── context/
    ├── special-wishes.md
    ├── greeting-cards.md
    └── ...any .md files you want
```

### Data Flow

```
User asks "What projects has Sam built?"
        │
        ▼
lib/fetchContext.ts — fetches file list from GitHub API
        │
        ▼
Downloads every .md file (raw content)
        │
        ▼
Combines into system prompt:
  === special-wishes.md ===
  (full markdown content)

  === greeting-cards.md ===
  (full markdown content)
        │
        ▼
Gemini generates answer using the context
```

**Add or edit `.md` files in the repo — AVEY picks up changes automatically (cached for 5 minutes).**

---

## Quick Start

### Prerequisites

- Node.js 18+
- npm or yarn

### Installation

```bash
git clone <your-repo-url>
cd avey-ai
npm install
cp .env.example .env
```

### Run Development Server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

---

## Architecture

### Dual-Mode Design

```
LOCAL DEVELOPMENT:
  Browser → geminiService.ts → fetchGitHubContext() → @google/genai SDK → Gemini
                                (GitHub API, public repo)
                                (API key in .env)

PRODUCTION (Vercel):
  Browser → geminiService.ts → /api/chat → fetchGitHubContext() → Gemini API
                                (GitHub API, server-side)
                                (API key in Vercel env vars)
```

### Environment Variables

| Variable | Description | Local (.env) | Vercel |
|----------|-------------|-------------|--------|
| `GEMINI_API_KEY` | Gemini AI API key | `VITE_GEMINI_API_KEY` | `GEMINI_API_KEY` |
| `GITHUB_USERNAME` | GitHub username for context repo | `VITE_GITHUB_USERNAME` | `GITHUB_USERNAME` |
| `GITHUB_REPO` | GitHub repo name | `VITE_GITHUB_REPO` | `GITHUB_REPO` |
| `CONTEXT_FOLDER` | Folder path inside repo | `VITE_CONTEXT_FOLDER` | `CONTEXT_FOLDER` |

---

## Project Structure

```
avey-ai/
├── lib/
│   └── fetchContext.ts        # GitHub context fetcher (shared)
├── api/
│   └── chat.ts                # Serverless API (production only)
├── src/
│   ├── components/            # React UI components
│   ├── config/
│   │   └── prompts.ts         # AI persona & dynamic instruction builder
│   ├── services/
│   │   └── geminiService.ts   # Dual-mode Gemini + context integration
│   ├── store/
│   │   └── useChatStore.ts    # Zustand state management
│   └── utils.ts               # Utility functions
├── index.tsx                  # App entry (home page)
├── .env.example               # Environment template
├── vercel.json                # Vercel deployment config
└── package.json
```

---

## Available Scripts

```bash
npm run dev         # Start development server
npm run build       # Build for production
npm run preview     # Preview production build
npm run lint        # TypeScript check
```

---

## Deploy to Vercel

1. Push to GitHub
2. Connect repo in Vercel dashboard
3. Add environment variables (without `VITE_` prefix):
   - `GEMINI_API_KEY`
   - `GITHUB_USERNAME` = `samuvel784`
   - `GITHUB_REPO` = `AI-Contexts`
   - `CONTEXT_FOLDER` = `context`
4. Deploy

---

## Adding Knowledge

Create `.md` files in `samuvel784/AI-Contexts/context/`:

```markdown
# Project Name

**Stack:** Next.js, Tailwind, Gemini API
**Repo:** samuvel784/project-name
**Live:** project-name.vercel.app

## Overview
A brief description of the project...

## Features
- Feature 1
- Feature 2
```

The filename becomes the label Gemini sees: `=== special-wishes.md ===`.
