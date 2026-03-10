const express = require('express');
const multer = require('multer');
const archiver = require('archiver');
const sharp = require('sharp');
const { analyzeStyleFromImages } = require('../services/openai');
const { generateAdCopy } = require('../services/claude');
const { TEMPLATES, renderCreative } = require('../services/renderer');

const router = express.Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 20 * 1024 * 1024 } });

// ── Health check ──────────────────────────────────────────────────

router.get('/health', (req, res) => {
  res.json({ status: 'ok', templates: Object.keys(TEMPLATES) });
});

// ── List available templates ──────────────────────────────────────

router.get('/templates', (req, res) => {
  const list = Object.entries(TEMPLATES).map(([id, t]) => ({ id, name: t.name }));
  res.json(list);
});

// ── Analyze reference ads with OpenAI Vision ──────────────────────

router.post('/analyze-style', upload.array('references', 5), async (req, res) => {
  try {
    if (!req.files || req.files.length === 0) {
      return res.status(400).json({ error: 'No reference images uploaded' });
    }

    if (!process.env.OPENAI_API_KEY) {
      return res.status(500).json({ error: 'OpenAI API key not configured' });
    }

    const buffers = req.files.map((f) => f.buffer);
    const analysis = await analyzeStyleFromImages(buffers);
    res.json(analysis);
  } catch (err) {
    console.error('Style analysis error:', err.message);
    res.status(500).json({ error: 'Style analysis failed: ' + err.message });
  }
});

// ── Generate ad copy with Claude ──────────────────────────────────

router.post('/generate-copy', async (req, res) => {
  try {
    const { schoolData, instructions, count } = req.body;

    if (!process.env.ANTHROPIC_API_KEY) {
      return res.status(500).json({ error: 'Anthropic API key not configured' });
    }

    const copies = await generateAdCopy(schoolData || {}, instructions || '', count || 6);
    res.json(copies);
  } catch (err) {
    console.error('Copy generation error:', err.message);
    res.status(500).json({ error: 'Copy generation failed: ' + err.message });
  }
});

// ── Preview a single creative (returns PNG) ───────────────────────

router.post('/preview', upload.fields([
  { name: 'photo', maxCount: 1 },
  { name: 'logo', maxCount: 1 },
]), async (req, res) => {
  try {
    const { templateId, width, height, headline, description, cta, brandPrimary, brandSecondary, headlineFont, bodyFont, overlayOpacity } = req.body;

    const w = parseInt(width) || 1080;
    const h = parseInt(height) || 1080;

    const data = {
      headline: headline || 'Your Headline Here',
      description: description || '',
      cta: cta || '',
      brandPrimary: brandPrimary || '#1a1a2e',
      brandSecondary: brandSecondary || '#e94560',
      fonts: {
        headline: headlineFont || 'Arial Black, Arial',
        body: bodyFont || 'Arial, sans-serif',
      },
      overlayOpacity: overlayOpacity ? parseFloat(overlayOpacity) : 0.55,
    };

    if (req.files?.photo?.[0]) {
      data.photoBuffer = req.files.photo[0].buffer;
    }
    if (req.files?.logo?.[0]) {
      data.logoBuffer = req.files.logo[0].buffer;
    }

    const pngBuffer = await renderCreative(templateId || 'overlay', w, h, data);

    res.set('Content-Type', 'image/png');
    res.send(pngBuffer);
  } catch (err) {
    console.error('Preview error:', err.message);
    res.status(500).json({ error: 'Preview failed: ' + err.message });
  }
});

// ── Batch render all creatives → ZIP download ─────────────────────

router.post('/render', upload.fields([
  { name: 'photos', maxCount: 5 },
  { name: 'logo', maxCount: 1 },
]), async (req, res) => {
  try {
    const body = typeof req.body.config === 'string' ? JSON.parse(req.body.config) : req.body.config || req.body;

    const {
      templates = ['overlay'],
      sizes = [{ w: 1080, h: 1080, label: 'feed' }, { w: 1080, h: 1920, label: 'story' }],
      copyVariations = [{ headline: 'Your Headline', description: '', cta: 'Learn More' }],
      brandPrimary = '#1a1a2e',
      brandSecondary = '#e94560',
      headlineFont = 'Arial Black, Arial',
      bodyFont = 'Arial, sans-serif',
      overlayOpacity = 0.55,
      schoolName = 'School',
    } = body;

    const photoBuffers = (req.files?.photos || []).map((f) => f.buffer);
    const logoBuffer = req.files?.logo?.[0]?.buffer || null;

    // Set up ZIP archive
    res.set('Content-Type', 'application/zip');
    res.set('Content-Disposition', `attachment; filename="${schoolName.replace(/[^a-zA-Z0-9]/g, '_')}_creatives.zip"`);

    const archive = archiver('zip', { zlib: { level: 6 } });
    archive.pipe(res);

    let count = 0;

    for (const templateId of templates) {
      for (const size of sizes) {
        const w = parseInt(size.w) || 1080;
        const h = parseInt(size.h) || 1080;
        const sizeLabel = size.label || `${w}x${h}`;

        for (let ci = 0; ci < copyVariations.length; ci++) {
          const copy = copyVariations[ci];
          // Rotate through photos
          const photoIdx = ci % Math.max(photoBuffers.length, 1);

          const data = {
            headline: copy.headline || '',
            description: copy.description || '',
            cta: copy.cta || '',
            brandPrimary,
            brandSecondary,
            fonts: { headline: headlineFont, body: bodyFont },
            overlayOpacity: parseFloat(overlayOpacity),
          };

          if (photoBuffers[photoIdx]) {
            data.photoBuffer = photoBuffers[photoIdx];
          }
          if (logoBuffer) {
            data.logoBuffer = logoBuffer;
          }

          const pngBuffer = await renderCreative(templateId, w, h, data);
          const filename = `${sizeLabel}/${templateId}_v${ci + 1}.png`;
          archive.append(pngBuffer, { name: filename });
          count++;
        }
      }
    }

    await archive.finalize();
    console.log(`Generated ${count} creatives for ${schoolName}`);
  } catch (err) {
    console.error('Render error:', err.message);
    if (!res.headersSent) {
      res.status(500).json({ error: 'Render failed: ' + err.message });
    }
  }
});

module.exports = router;
