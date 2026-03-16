# RAW Creative Engine v2

AI-powered ad creative production system for charter school enrollment marketing. Internal tool for teams of 6-8 people.

## What It Does

1. Enter school enrollment data (name, grades, deadline, USPs, branding)
2. Upload school photos, logo, and reference ads
3. AI analyzes reference ads for visual style (OpenAI GPT-4o Vision)
4. Provide ad copy (from your copywriting system) or optionally generate with Claude
5. Browse and select from your professionally-designed Templated.io templates
6. Batch-render all variations as PNG files → download as ZIP

## Architecture: Triple-Mode Rendering

**FAL.ai Mode** (highest priority) — When `FAL_KEY` is set, the system uses FLUX Kontext AI to generate ad creatives. Your Templated.io templates serve as visual style references — the AI understands each template's layout, colors, and composition, then generates new variations with your school's content (photos, copy, brand colors). Your team never writes prompts; everything is automated from the form data.

**Templated.io Mode** — When only `TEMPLATED_API_KEY` is configured, the app renders creatives by swapping dynamic layers (photos, text, logo, colors) on your editor-designed templates. Pixel-perfect, predictable output.

**Canvas Fallback Mode** — When no API keys are configured, the app uses 8 built-in server-side Canvas templates. Useful for testing.

The mode is auto-detected on startup (FAL.ai > Templated.io > Canvas) and displayed as a badge in the UI.

## Quick Start

```bash
# Install dependencies
npm install

# Copy env file and add your API keys
cp .env.example .env

# Start the server
npm start

# Open http://localhost:3000
```

## Environment Variables

Set these in Railway dashboard or in your `.env` file:

| Variable | Required | Description |
|----------|----------|-------------|
| `PORT` | No | Server port (Railway sets automatically, defaults to 3000) |
| `OPENAI_API_KEY` | For style analysis | GPT-4o Vision API key for analyzing reference ads |
| `ANTHROPIC_API_KEY` | For copy generation | Claude API key for optional ad copy generation |
| `TEMPLATED_API_KEY` | For pro templates | Templated.io API key — enables professional template rendering |
| `FAL_KEY` | For AI generation | FAL.ai API key — enables FLUX AI creative generation (~$0.04/image) |

## FAL.ai Setup (Recommended)

1. Sign up at [fal.ai](https://fal.ai)
2. Get your API key from the dashboard
3. Add it to your `.env` file as `FAL_KEY`
4. Also add your `TEMPLATED_API_KEY` so your templates serve as style references
5. Restart the server — the mode badge will switch to purple "FAL.ai (FLUX)"

**How it works**: Your Templated.io templates become the visual style guide. When generating, FLUX Kontext takes each template image and re-creates it with the school's specific content (photos, headline, CTA, brand colors). No prompt engineering needed — your team just fills in the form and clicks Generate.

**Cost**: ~$0.04 per image. At 300 creatives/week = ~$50/month.

## Templated.io Setup

1. Sign up at [app.templated.io](https://app.templated.io) ($29/mo plan)
2. Create your templates using their visual editor
3. **Name your layers** using the convention below so the app can swap content:
4. Copy your API key from Settings → API
5. Add it to your `.env` file as `TEMPLATED_API_KEY`
6. Restart the server — the mode badge will switch to green "Templated.io"

### Layer Naming Convention

Your Templated.io templates should use these layer names for dynamic content:

| Layer Purpose | Accepted Names | Type |
|---------------|----------------|------|
| Hero photo | `photo`, `hero_photo` | Image |
| Headline text | `headline` | Text |
| Description text | `description`, `body` | Text |
| CTA button text | `cta`, `cta_text` | Text |
| School logo | `logo`, `school_logo` | Image |
| Background color | `background`, `bg`, `bg_color` | Shape/Color |
| Accent color | `accent`, `accent_color` | Shape/Color |

The app will try all accepted name variants, so use whichever feels natural. Any layers not listed above remain unchanged from your template design.

## Canvas Fallback Templates

8 built-in layouts (active when Templated.io is not configured):

1. **Full-Bleed Overlay** — Photo fills ad, dark gradient, white text
2. **Split Layout** — Photo one side, colored text panel other side
3. **Card / Floating** — Photo in rounded card on solid background
4. **Bold Typography** — Huge text dominates, small circular photo
5. **Gradient Duo-Tone** — Photo with brand color gradient overlay
6. **Minimal Strip** — Light background, photo strip, clean text
7. **Testimonial Quote** — Quote-style layout with decorative elements
8. **Info Banner** — Dark photo background with info panel overlay

## Ad Sizes

- 1080×1080 (Meta Feed / Square)
- 1080×1920 (Story / Reels)
- 1200×628 (Link Ad)
- Custom dimensions

## Deploy to Railway

1. Push this repo to GitHub
2. Create new project on [Railway](https://railway.app)
3. Connect your GitHub repo
4. Add environment variables in Railway dashboard:
   - `FAL_KEY`
   - `TEMPLATED_API_KEY`
   - `OPENAI_API_KEY`
   - `ANTHROPIC_API_KEY`
5. Railway auto-deploys on push

The `railway.json` config is already included.

## Tech Stack

- **Frontend**: Vanilla HTML/CSS/JS (no framework)
- **Backend**: Node.js + Express
- **Rendering**: FAL.ai FLUX Kontext (primary) / Templated.io API / HTML5 Canvas fallback
- **AI**: OpenAI GPT-4o Vision (style analysis), Anthropic Claude Sonnet (copy)
- **Export**: archiver for ZIP generation

## API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/api/health` | Health check — returns `{status, mode}` |
| `GET` | `/api/templates` | List templates (Templated.io or Canvas fallback) |
| `POST` | `/api/analyze-style` | Upload reference ads for AI style analysis |
| `POST` | `/api/generate-copy` | Generate ad copy with Claude |
| `POST` | `/api/render` | Batch render creatives → ZIP download |
