const OpenAI = require('openai');

let client = null;

function getClient() {
  if (!client) {
    client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
  }
  return client;
}

async function analyzeStyleFromImages(imageBuffers) {
  const openai = getClient();

  const imageMessages = imageBuffers.map((buf) => ({
    type: 'image_url',
    image_url: {
      url: `data:image/png;base64,${buf.toString('base64')}`,
      detail: 'high',
    },
  }));

  const response = await openai.chat.completions.create({
    model: 'gpt-4o',
    max_tokens: 1500,
    messages: [
      {
        role: 'system',
        content: `You are an expert ad creative director analyzing reference advertisements. Extract ONLY visual style information. Return a JSON object with these exact keys:
- colorPalette: array of 3-5 hex color strings found in the ad
- layoutStyle: brief description of layout approach (e.g., "full-bleed photo with bottom text overlay")
- typographyFeel: description of font style (e.g., "bold condensed sans-serif headlines, light body text")
- mood: 2-3 word mood description (e.g., "warm and aspirational")
- photoTreatment: how photos are used (e.g., "full-bleed with dark gradient overlay at 40% opacity")
- overlayOpacity: estimated overlay opacity as decimal (0.0-1.0)
- textPlacement: where text sits (e.g., "bottom-third", "center", "top-left")
- suggestions: 1-2 sentences of actionable style guidance

Return ONLY valid JSON, no markdown formatting.`,
      },
      {
        role: 'user',
        content: [
          {
            type: 'text',
            text: 'Analyze the visual style of these reference ads. Focus on colors, layout, typography, photo treatment, and overall design approach. Return JSON only.',
          },
          ...imageMessages,
        ],
      },
    ],
  });

  const text = response.choices[0].message.content.trim();
  try {
    const cleaned = text.replace(/```json\n?/g, '').replace(/```\n?/g, '');
    return JSON.parse(cleaned);
  } catch {
    return {
      colorPalette: ['#1a1a2e', '#16213e', '#0f3460', '#e94560', '#ffffff'],
      layoutStyle: 'modern overlay',
      typographyFeel: 'bold sans-serif',
      mood: 'professional and engaging',
      photoTreatment: 'full-bleed with gradient overlay',
      overlayOpacity: 0.45,
      textPlacement: 'bottom-third',
      suggestions: text,
    };
  }
}

module.exports = { analyzeStyleFromImages };
