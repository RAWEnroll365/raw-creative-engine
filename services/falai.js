/**
 * FAL.ai integration — AI-powered ad creative generation
 *
 * Uses FLUX Kontext (image-to-image) when a template reference + school photo
 * are available, or FLUX Dev (text-to-image) as fallback.
 *
 * The user's Templated.io templates serve as style references —
 * FAL.ai generates variations that match each template's look
 * but with the school's own content (photos, copy, brand colors).
 *
 * The team never writes prompts. Everything is auto-constructed
 * from the form data + selected template image.
 */

const { fal } = require('@fal-ai/client');

let initialized = false;

function isConfigured() {
  return !!process.env.FAL_KEY;
}

function initClient() {
  if (!initialized) {
    fal.config({ credentials: process.env.FAL_KEY });
    initialized = true;
  }
}

// ── Build a generation prompt from structured data ──────────────────
//
// The team never sees or writes these prompts.
// Everything is derived from form fields + template reference image.

function buildPrompt(data, styleAnalysis) {
  const parts = [];

  // Core instruction
  parts.push('Create a professional charter school enrollment advertisement.');

  // Dimensions
  parts.push(`The ad must be exactly ${data.width || 1080}x${data.height || 1080} pixels.`);

  // Copy / text content
  if (data.headline) {
    parts.push(`The main headline text reads: "${data.headline}".`);
  }
  if (data.description) {
    parts.push(`Supporting description text: "${data.description}".`);
  }
  if (data.cta) {
    parts.push(`Call-to-action button text: "${data.cta}".`);
  }

  // Brand colors
  if (data.brandPrimary) {
    parts.push(`Primary brand color: ${data.brandPrimary}.`);
  }
  if (data.brandSecondary) {
    parts.push(`Secondary/accent color: ${data.brandSecondary}.`);
  }

  // Style analysis from OpenAI Vision (if reference ads were analyzed)
  if (styleAnalysis) {
    const styleParts = [];
    if (styleAnalysis.layoutStyle) styleParts.push(`Layout: ${styleAnalysis.layoutStyle}.`);
    if (styleAnalysis.typographyFeel) styleParts.push(`Typography: ${styleAnalysis.typographyFeel}.`);
    if (styleAnalysis.mood) styleParts.push(`Mood: ${styleAnalysis.mood}.`);
    if (styleAnalysis.photoTreatment) styleParts.push(`Photo treatment: ${styleAnalysis.photoTreatment}.`);
    if (styleAnalysis.textPlacement) styleParts.push(`Text placement: ${styleAnalysis.textPlacement}.`);
    if (styleParts.length > 0) {
      parts.push('Match this visual style: ' + styleParts.join(' '));
    }
  }

  // Design instructions from user (Step 4 textarea)
  if (data.designInstructions) {
    parts.push(`Additional design direction: ${data.designInstructions}`);
  }

  // Quality directives
  parts.push('The text must be crisp, legible, and properly spelled.');
  parts.push('Use professional ad design composition. Clean, high-contrast, print-ready quality.');

  return parts.join(' ');
}

// ── Build the edit prompt for image-to-image (FLUX Kontext) ─────────
//
// When we have a template reference image, we tell Kontext
// exactly what to change while keeping the template's layout/style.

function buildEditPrompt(data, styleAnalysis) {
  const parts = [];

  parts.push('Edit this ad template to create a new charter school enrollment advertisement.');
  parts.push('Keep the same layout, design style, and composition.');

  // What to change
  if (data.headline) {
    parts.push(`Change the headline text to: "${data.headline}".`);
  }
  if (data.description) {
    parts.push(`Change the body/description text to: "${data.description}".`);
  }
  if (data.cta) {
    parts.push(`Change the call-to-action button text to: "${data.cta}".`);
  }

  // Brand adaptation
  if (data.brandPrimary) {
    parts.push(`Adapt the primary/background color to ${data.brandPrimary}.`);
  }
  if (data.brandSecondary) {
    parts.push(`Adapt the accent/highlight color to ${data.brandSecondary}.`);
  }

  // Photo swap instruction
  if (data.hasSchoolPhoto) {
    parts.push('Replace the existing photo with the school photo provided.');
  }

  // Style analysis enrichment
  if (styleAnalysis?.mood) {
    parts.push(`Maintain a ${styleAnalysis.mood} mood.`);
  }

  // Design instructions
  if (data.designInstructions) {
    parts.push(data.designInstructions);
  }

  parts.push('Keep text crisp and legible. Maintain professional ad quality.');

  return parts.join(' ');
}

// ── Render a single creative ────────────────────────────────────────

async function renderCreative(data) {
  initClient();

  const hasTemplate = !!data.templateImageUrl;
  const hasSchoolPhoto = !!data.photoBase64;

  let result;

  if (hasTemplate) {
    // ── Image-to-image: use template as reference, edit with school data ──
    //
    // FLUX Kontext takes the template image and edits it
    // to match the school's content while keeping the layout.
    const prompt = buildEditPrompt(data, data.styleAnalysis);

    const input = {
      prompt,
      image_url: data.templateImageUrl,
    };

    // If we have a school photo, include it as a second reference
    // so Kontext can blend it into the template's photo area
    if (hasSchoolPhoto) {
      // Kontext's primary image_url is the template.
      // We reference the school photo in the prompt.
      // For best results, we could use the school photo as the base
      // and the template as style reference — but Kontext works better
      // with the template as the base image to preserve layout.
      input.prompt += ` Use this school scene as reference for the photo area: the main image shows students in a charter school setting.`;
    }

    result = await fal.subscribe('fal-ai/flux-pro/kontext', { input });

  } else if (hasSchoolPhoto) {
    // ── School photo as base, no template reference ──
    const prompt = buildEditPrompt(
      { ...data, hasSchoolPhoto: true },
      data.styleAnalysis
    );
    result = await fal.subscribe('fal-ai/flux-pro/kontext', {
      input: {
        prompt,
        image_url: `data:image/png;base64,${data.photoBase64}`,
      },
    });

  } else {
    // ── Pure text-to-image: no template, no photo ──
    const prompt = buildPrompt(data, data.styleAnalysis);
    result = await fal.subscribe('fal-ai/flux/dev', {
      input: {
        prompt,
        image_size: {
          width: data.width || 1080,
          height: data.height || 1080,
        },
        num_inference_steps: 28,
      },
    });
  }

  // Extract image URL from FAL response (format varies by model)
  const imageUrl = result?.data?.images?.[0]?.url
    || result?.images?.[0]?.url
    || result?.data?.image?.url
    || result?.image?.url
    || null;

  if (!imageUrl) {
    throw new Error('No image URL returned from FAL.ai');
  }

  return { url: imageUrl, result };
}

// ── Download rendered image as Buffer ─────────────────────────────

async function downloadImage(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Failed to download FAL image: ${res.status}`);
  return Buffer.from(await res.arrayBuffer());
}

// ── Batch render with concurrency control ─────────────────────────
//
// Lower concurrency than Templated.io (3 vs 5) because
// AI generation takes longer per image (10-30s each).

async function batchRender(configs, concurrency = 3) {
  const results = [];
  const queue = [...configs];

  async function processNext() {
    while (queue.length > 0) {
      const config = queue.shift();
      try {
        const { url } = await renderCreative(config.data);
        const buffer = await downloadImage(url);
        results.push({
          buffer,
          filename: config.filename,
          success: true,
        });
      } catch (err) {
        console.error(`FAL render failed for ${config.filename}:`, err.message);
        results.push({
          buffer: null,
          filename: config.filename,
          success: false,
          error: err.message,
        });
      }
    }
  }

  const workers = Array.from(
    { length: Math.min(concurrency, configs.length) },
    () => processNext()
  );
  await Promise.all(workers);

  return results;
}

module.exports = {
  isConfigured,
  buildPrompt,
  buildEditPrompt,
  renderCreative,
  downloadImage,
  batchRender,
};
