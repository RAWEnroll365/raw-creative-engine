# RAW Creative Engine

AI-powered ad creative production system for charter school enrollment marketing. Internal tool for teams of 6-8 people.

## What It Does

1. Enter school enrollment data (name, grades, deadline, USPs, branding)
2. Upload school photos and reference ads
3. AI analyzes reference ads for visual style (OpenAI GPT-4o Vision)
4. Provide ad copy or optionally generate with Claude
5. Choose from 8 template layouts, customize typography and colors
6. Batch-render all variations as PNG files → download as ZIP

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

## Deploy to Railway

1. Push this repo to GitHub
2. Create new project on [Railway](https://railway.app)
3. Connect your GitHub repo
4. Add environment variables in Railway dashboard:
   - `OPENAI_API_KEY`
   - `ANTHROPIC_API_KEY`
5. Railway auto-deploys on push

The `railway.json` config is already included.

## Templates

8 built-in layouts, each works in all ad sizes:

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

## Tech Stack

- **Frontend**: Vanilla HTML/CSS/JS (no framework)
- **Backend**: Node.js + Express
- **Rendering**: HTML5 Canvas (node-canvas server-side, browser canvas for previews)
- **APIs**: OpenAI GPT-4o Vision, Anthropic Claude Sonnet
- **Export**: archiver for ZIP generation
