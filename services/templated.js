/**
 * Templated.io API integration
 * Handles template listing, rendering, and image downloading
 */

const API_BASE = 'https://api.templated.io/v1';

function getHeaders() {
  return {
    Authorization: `Bearer ${process.env.TEMPLATED_API_KEY}`,
    'Content-Type': 'application/json',
  };
}

function isConfigured() {
  return !!process.env.TEMPLATED_API_KEY;
}

// ── List all templates from your Templated.io account ─────────────

async function listTemplates() {
  const res = await fetch(`${API_BASE}/templates`, {
    headers: getHeaders(),
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Templated API error ${res.status}: ${text}`);
  }
  const data = await res.json();
  // API returns array of template objects or { items: [...] }
  return Array.isArray(data) ? data : data.items || data.templates || [];
}

// ── Get single template details (layer info) ─────────────────────

async function getTemplate(templateId) {
  const res = await fetch(`${API_BASE}/templates/${templateId}`, {
    headers: getHeaders(),
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Templated API error ${res.status}: ${text}`);
  }
  return res.json();
}

// ── Build layer overrides from school data ────────────────────────
//
// Expected layer names in Templated.io templates:
//   photo / hero_photo   → school photo (image)
//   headline             → headline text
//   description / body   → description text
//   cta / cta_text       → CTA button text
//   logo / school_logo   → school logo (image)
//   background / bg      → background shape (color)
//   accent               → accent element (color)
//   overlay              → overlay element (color)

function buildLayers(data) {
  const layers = {};

  // Text layers
  if (data.headline) {
    layers.headline = { text: data.headline };
    if (data.headlineColor) layers.headline.color = data.headlineColor;
  }
  if (data.description) {
    layers.description = { text: data.description };
    layers.body = { text: data.description };
  }
  if (data.cta) {
    layers.cta = { text: data.cta };
    layers.cta_text = { text: data.cta };
  }

  // Image layers — use base64 data URIs (no external hosting needed)
  if (data.photoBase64) {
    const uri = `data:image/png;base64,${data.photoBase64}`;
    layers.photo = { image_url: uri };
    layers.hero_photo = { image_url: uri };
  } else if (data.photoUrl) {
    layers.photo = { image_url: data.photoUrl };
    layers.hero_photo = { image_url: data.photoUrl };
  }

  if (data.logoBase64) {
    const uri = `data:image/png;base64,${data.logoBase64}`;
    layers.logo = { image_url: uri };
    layers.school_logo = { image_url: uri };
  } else if (data.logoUrl) {
    layers.logo = { image_url: data.logoUrl };
    layers.school_logo = { image_url: data.logoUrl };
  }

  // Color layers — brand adaptation
  if (data.brandPrimary) {
    layers.background = { color: data.brandPrimary };
    layers.bg = { color: data.brandPrimary };
    layers.bg_color = { color: data.brandPrimary };
  }
  if (data.brandSecondary) {
    layers.accent = { color: data.brandSecondary };
    layers.accent_color = { color: data.brandSecondary };
  }

  return layers;
}

// ── Render a single creative ──────────────────────────────────────

async function renderCreative(templateId, layerData, format = 'png') {
  const layers = buildLayers(layerData);

  const body = {
    template: templateId,
    layers,
    format,
  };

  const res = await fetch(`${API_BASE}/render`, {
    method: 'POST',
    headers: getHeaders(),
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Templated render error ${res.status}: ${text}`);
  }

  const result = await res.json();

  // result should contain render_url or url
  const imageUrl = result.render_url || result.url || result.download_url;
  if (!imageUrl) {
    throw new Error('No render URL returned from Templated.io');
  }

  return { url: imageUrl, result };
}

// ── Download rendered image as Buffer ─────────────────────────────

async function downloadImage(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Failed to download image: ${res.status}`);
  return Buffer.from(await res.arrayBuffer());
}

// ── Batch render with concurrency control ─────────────────────────

async function batchRender(configs, concurrency = 5) {
  const results = [];
  const queue = [...configs];

  async function processNext() {
    while (queue.length > 0) {
      const config = queue.shift();
      try {
        const { url } = await renderCreative(
          config.templateId,
          config.layerData,
          config.format || 'png'
        );
        const buffer = await downloadImage(url);
        results.push({
          buffer,
          filename: config.filename,
          success: true,
        });
      } catch (err) {
        console.error(`Render failed for ${config.filename}:`, err.message);
        results.push({
          buffer: null,
          filename: config.filename,
          success: false,
          error: err.message,
        });
      }
    }
  }

  // Run workers in parallel
  const workers = Array.from({ length: Math.min(concurrency, configs.length) }, () => processNext());
  await Promise.all(workers);

  return results;
}

module.exports = {
  isConfigured,
  listTemplates,
  getTemplate,
  buildLayers,
  renderCreative,
  downloadImage,
  batchRender,
};
