const express = require('express');
const multer = require('multer');
const archiver = require('archiver');
const { analyzeStyleFromImages } = require('../services/openai');
const { generateAdCopy } = require('../services/claude');
const templated = require('../services/templated');
const falai = require('../services/falai');

const router = express.Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 20 * 1024 * 1024 } });

// ── Mode detection: FAL.ai > Templated.io > Canvas ──────────────────

function getMode() {
  if (falai.isConfigured()) return 'falai';
  if (templated.isConfigured()) return 'templated';
  return 'canvas';
}

// ── Health check ──────────────────────────────────────────────────

router.get('/health', (req, res) => {
  res.json({ status: 'ok', mode: getMode() });
});

// ── List templates ────────────────────────────────────────────────
//
// FAL.ai mode: returns Templated.io templates as style references
//   (the AI uses the template IMAGE as a visual guide)
// Templated.io mode: returns templates for layer swapping
// Canvas mode: returns built-in templates

router.get('/templates', async (req, res) => {
  try {
    const mode = getMode();

    if (mode === 'falai' && templated.isConfigured()) {
      // FAL.ai + Templated.io: templates serve as AI style references
      const templates = await templated.listTemplates();
      res.json({
        mode: 'falai',
        templates: templates.map((t) => ({
          id: t.id,
          name: t.name || t.title || 'Untitled',
          thumbnail: t.thumbnail || t.preview_url || t.image || null,
          tags: t.tags || [],
          width: t.width,
          height: t.height,
        })),
      });

    } else if (mode === 'falai') {
      // FAL.ai only — no Templated.io templates, generate from scratch
      const aiStyles = [
        { id: 'ai-overlay', name: 'Bold Overlay', thumbnail: null },
        { id: 'ai-split', name: 'Split Modern', thumbnail: null },
        { id: 'ai-gradient', name: 'Gradient Glow', thumbnail: null },
        { id: 'ai-minimal', name: 'Minimal Clean', thumbnail: null },
        { id: 'ai-impact', name: 'Full Impact', thumbnail: null },
        { id: 'ai-card', name: 'Card Style', thumbnail: null },
      ];
      res.json({ mode: 'falai', templates: aiStyles });

    } else if (mode === 'templated') {
      const templates = await templated.listTemplates();
      res.json({
        mode: 'templated',
        templates: templates.map((t) => ({
          id: t.id,
          name: t.name || t.title || 'Untitled',
          thumbnail: t.thumbnail || t.preview_url || t.image || null,
          tags: t.tags || [],
          width: t.width,
          height: t.height,
        })),
      });

    } else {
      const builtIn = [
        { id: 'overlay', name: 'Full-Bleed Overlay', thumbnail: null },
        { id: 'split', name: 'Split Layout', thumbnail: null },
        { id: 'card', name: 'Card / Floating', thumbnail: null },
        { id: 'boldtype', name: 'Bold Typography', thumbnail: null },
        { id: 'gradient', name: 'Gradient Duo-Tone', thumbnail: null },
        { id: 'minimal', name: 'Minimal Strip', thumbnail: null },
        { id: 'testimonial', name: 'Testimonial Quote', thumbnail: null },
        { id: 'infobanner', name: 'Info Banner', thumbnail: null },
      ];
      res.json({ mode: 'canvas', templates: builtIn });
    }
  } catch (err) {
    console.error('Template list error:', err.message);
    res.status(500).json({ error: 'Failed to load templates: ' + err.message });
  }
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

// ── Batch render → ZIP download ───────────────────────────────────

router.post('/render', upload.fields([
  { name: 'photos', maxCount: 5 },
  { name: 'logo', maxCount: 1 },
]), async (req, res) => {
  try {
    const body = typeof req.body.config === 'string'
      ? JSON.parse(req.body.config)
      : req.body.config || req.body;

    const {
      templates: selectedTemplates = [],
      sizes = [{ w: 1080, h: 1080, label: 'feed' }, { w: 1080, h: 1920, label: 'story' }],
      copyVariations = [{ headline: 'Your Headline', description: '', cta: 'Learn More' }],
      brandPrimary = '#1a1a2e',
      brandSecondary = '#e94560',
      headlineFont = 'Arial Black, Arial',
      bodyFont = 'Arial, sans-serif',
      overlayOpacity = 0.55,
      schoolName = 'School',
      styleAnalysis = null,
      designInstructions = '',
    } = body;

    const photoBuffers = (req.files?.photos || []).map((f) => f.buffer);
    const logoBuffer = req.files?.logo?.[0]?.buffer || null;

    res.set('Content-Type', 'application/zip');
    res.set('Content-Disposition', `attachment; filename="${schoolName.replace(/[^a-zA-Z0-9]/g, '_')}_creatives.zip"`);

    const archive = archiver('zip', { zlib: { level: 6 } });
    archive.pipe(res);

    const mode = getMode();

    if (mode === 'falai') {
      // ── FAL.ai path ─────────────────────────────────────────
      //
      // Fetch template thumbnail URLs to use as style references.
      // FLUX Kontext will use each template image as the base,
      // then edit it with the school's content.

      let templateImages = {};
      if (templated.isConfigured()) {
        try {
          const allTemplates = await templated.listTemplates();
          for (const t of allTemplates) {
            const thumb = t.thumbnail || t.preview_url || t.image;
            if (thumb) templateImages[t.id] = thumb;
          }
        } catch (err) {
          console.warn('Could not fetch template images for FAL.ai:', err.message);
        }
      }

      const configs = [];

      for (const templateId of selectedTemplates) {
        for (const size of sizes) {
          const w = parseInt(size.w) || 1080;
          const h = parseInt(size.h) || 1080;
          const sizeLabel = size.label || `${w}x${h}`;

          for (let ci = 0; ci < copyVariations.length; ci++) {
            const copy = copyVariations[ci];
            const photoIdx = ci % Math.max(photoBuffers.length, 1);

            const data = {
              headline: copy.headline || '',
              description: copy.description || '',
              cta: copy.cta || '',
              brandPrimary,
              brandSecondary,
              width: w,
              height: h,
              designInstructions,
              styleAnalysis,
              templateImageUrl: templateImages[templateId] || null,
            };

            if (photoBuffers[photoIdx]) {
              data.photoBase64 = photoBuffers[photoIdx].toString('base64');
              data.hasSchoolPhoto = true;
            }

            configs.push({
              data,
              filename: `${sizeLabel}/${templateId}_v${ci + 1}.png`,
            });
          }
        }
      }

      const results = await falai.batchRender(configs, 3);
      for (const r of results) {
        if (r.success && r.buffer) {
          archive.append(r.buffer, { name: r.filename });
        }
      }

      const ok = results.filter((r) => r.success).length;
      console.log(`FAL.ai: ${ok}/${results.length} creatives for ${schoolName}`);

    } else if (mode === 'templated') {
      // ── Templated.io path ───────────────────────────────────
      const configs = [];

      for (const templateId of selectedTemplates) {
        for (const size of sizes) {
          const sizeLabel = size.label || `${size.w}x${size.h}`;
          for (let ci = 0; ci < copyVariations.length; ci++) {
            const copy = copyVariations[ci];
            const photoIdx = ci % Math.max(photoBuffers.length, 1);

            const layerData = {
              headline: copy.headline || '',
              description: copy.description || '',
              cta: copy.cta || '',
              brandPrimary,
              brandSecondary,
            };

            if (photoBuffers[photoIdx]) {
              layerData.photoBase64 = photoBuffers[photoIdx].toString('base64');
            }
            if (logoBuffer) {
              layerData.logoBase64 = logoBuffer.toString('base64');
            }

            configs.push({
              templateId,
              layerData,
              format: 'png',
              filename: `${sizeLabel}/${templateId}_v${ci + 1}.png`,
            });
          }
        }
      }

      const results = await templated.batchRender(configs, 5);
      for (const r of results) {
        if (r.success && r.buffer) {
          archive.append(r.buffer, { name: r.filename });
        }
      }

      const ok = results.filter((r) => r.success).length;
      console.log(`Templated.io: ${ok}/${results.length} creatives for ${schoolName}`);

    } else {
      // ── Canvas fallback path ────────────────────────────────
      let renderCreative;
      try {
        renderCreative = require('../services/renderer').renderCreative;
      } catch {
        archive.append(
          Buffer.from('Canvas renderer unavailable. Configure FAL_KEY or TEMPLATED_API_KEY.'),
          { name: 'ERROR.txt' }
        );
        await archive.finalize();
        return;
      }

      let count = 0;
      for (const templateId of selectedTemplates) {
        for (const size of sizes) {
          const w = parseInt(size.w) || 1080;
          const h = parseInt(size.h) || 1080;
          const sizeLabel = size.label || `${w}x${h}`;

          for (let ci = 0; ci < copyVariations.length; ci++) {
            const copy = copyVariations[ci];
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
            if (photoBuffers[photoIdx]) data.photoBuffer = photoBuffers[photoIdx];
            if (logoBuffer) data.logoBuffer = logoBuffer;

            const pngBuffer = await renderCreative(templateId, w, h, data);
            archive.append(pngBuffer, { name: `${sizeLabel}/${templateId}_v${ci + 1}.png` });
            count++;
          }
        }
      }
      console.log(`Canvas fallback: ${count} creatives for ${schoolName}`);
    }

    await archive.finalize();
  } catch (err) {
    console.error('Render error:', err.message);
    if (!res.headersSent) {
      res.status(500).json({ error: 'Render failed: ' + err.message });
    }
  }
});

module.exports = router;
