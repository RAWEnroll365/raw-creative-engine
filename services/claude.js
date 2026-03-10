const Anthropic = require('@anthropic-ai/sdk');

let client = null;

function getClient() {
  if (!client) {
    client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
  }
  return client;
}

async function generateAdCopy(schoolData, instructions, count = 6) {
  const anthropic = getClient();

  const schoolContext = `
School Name: ${schoolData.name || 'Charter School'}
Location: ${schoolData.location || ''}
Grades: ${schoolData.grades || 'K-12'}
Enrollment Deadline: ${schoolData.deadline || ''}
Programs: ${schoolData.programs || ''}
Unique Selling Points: ${schoolData.usps || ''}
Contact: ${schoolData.contact || ''}
  `.trim();

  const response = await anthropic.messages.create({
    model: 'claude-sonnet-4-20250514',
    max_tokens: 3000,
    messages: [
      {
        role: 'user',
        content: `You are an expert charter school enrollment marketing copywriter. Generate ${count} ad copy variations for Meta (Facebook/Instagram) ads.

SCHOOL INFO:
${schoolContext}

INSTRUCTIONS:
${instructions || 'Create compelling enrollment ads that drive parents to take action.'}

For each variation, provide:
- primaryText: The text that appears ABOVE the ad image in Meta (2-3 sentences, compelling hook)
- headline: Short punchy headline that goes ON the ad image (5-8 words max)
- description: Brief supporting text below headline in Meta feed (1 sentence)
- cta: Call-to-action button text (2-4 words, e.g., "Enroll Now", "Learn More", "Apply Today")

Return ONLY a JSON array of objects with those 4 keys. No markdown formatting.
Each variation should have a different angle/tone (urgency, community, academics, opportunity, etc.).`,
      },
    ],
  });

  const text = response.content[0].text.trim();
  try {
    const cleaned = text.replace(/```json\n?/g, '').replace(/```\n?/g, '');
    return JSON.parse(cleaned);
  } catch {
    return [
      {
        primaryText: `Give your child the education they deserve at ${schoolData.name || 'our school'}. Limited spots available for the upcoming school year.`,
        headline: 'A Better Future Starts Here',
        description: `Now enrolling for ${schoolData.grades || 'all grades'}. Apply today!`,
        cta: 'Enroll Now',
      },
    ];
  }
}

module.exports = { generateAdCopy };
