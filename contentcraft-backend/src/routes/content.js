const router = require('express').Router();
const auth = require('../middleware/auth');
const Content = require('../models/Content');

const ALLOWED_TYPES = ['blog', 'youtube', 'instagram'];
const ALLOWED_TONES = ['professional', 'casual', 'storytelling', 'persuasive', 'humorous'];
const ALLOWED_LENGTHS = ['short', 'medium', 'long'];

const PROMPTS = {
  blog: (topic, tone, length) => `You are an expert content writer and SEO specialist. Write a high-quality, engaging blog post about "${topic}" in a ${tone} tone. 
Length: ${length === 'short' ? '300-500 words' : length === 'medium' ? '600-900 words' : '1000-1500 words'}.
Requirements:
- Start with a compelling headline (H1)
- Include an engaging introduction that hooks readers
- Use clear sections with subheadings
- Include actionable insights and examples
- End with a strong conclusion and call-to-action
- Make it SEO-friendly with natural keyword integration
- Format with markdown`,

  youtube: (topic, tone, length) => `You are a professional YouTube script writer. Create a complete, engaging YouTube script about "${topic}" in a ${tone} tone.
Length: ${length === 'short' ? '2-3 minutes (300-450 words)' : length === 'medium' ? '5-7 minutes (750-1050 words)' : '10-12 minutes (1500-1800 words)'}.
Requirements:
- HOOK: Start with an attention-grabbing opening line (first 15 seconds are critical)
- INTRO: Brief channel intro and what viewers will learn
- MAIN CONTENT: Clearly structured sections with timestamps cues [0:00], [1:30] etc.
- Include [B-ROLL suggestions] and [ON-SCREEN TEXT] cues
- OUTRO: Strong call-to-action for likes, comments, and subscribe
- Add [PAUSE FOR EFFECT] and [EMPHASIZE] cues for delivery`,

  instagram: (topic, tone, length) => `You are a social media expert specializing in Instagram content. Create a ${length === 'short' ? 'concise' : length === 'medium' ? 'standard' : 'detailed'} Instagram caption about "${topic}" in a ${tone} tone.
Requirements:
- Start with an attention-grabbing first line (visible before "more")
- ${length === 'short' ? '50-100 words' : length === 'medium' ? '150-200 words' : '250-300 words'}
- Include relevant emojis naturally throughout
- Add 3 content-rich paragraphs with line breaks
- End with a clear call-to-action or question to boost engagement
- Include 20-25 strategic hashtags (mix of popular, niche, and branded)
- Format hashtags in a separate block at the bottom`
};

const mockGenerate = (type, topic, tone, length) => {
  const labels = {
    blog: '📝 Blog Post',
    youtube: '🎬 YouTube Script',
    instagram: '📸 Instagram Caption'
  };

  return `# ${labels[type]}: ${topic}

This is a **demo response** — no OpenAI API key is configured on the server.

In production, this would generate a full ${length} ${type} about "${topic}" in a ${tone} tone using an AI model.

## What you'd get:
- Professionally crafted content tailored to your specifications
- SEO-optimized writing with proper structure
- Engaging ${tone} tone throughout
- Appropriate ${length} length for your platform

## To enable AI generation:
1. Get an API key from OpenAI
2. Add \`OPENAI_API_KEY=sk-...\` to your backend \`.env\` file
3. Restart the backend server

*Estimated tokens for this request: ~${length === 'short' ? '400' : length === 'medium' ? '700' : '1200'}*`;
};

/**
 * @swagger
 * /api/content/generate:
 *   post:
 *     summary: Generate AI content
 *     description: Generates blog posts, YouTube scripts, or Instagram captions using AI. Requires a valid JWT Bearer token.
 *     tags: [Content]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - type
 *               - topic
 *               - tone
 *               - length
 *             properties:
 *               type:
 *                 type: string
 *                 enum: [blog, youtube, instagram]
 *                 example: blog
 *               topic:
 *                 type: string
 *                 example: How AI is changing content marketing
 *               tone:
 *                 type: string
 *                 enum: [professional, casual, storytelling, persuasive, humorous]
 *                 example: professional
 *               length:
 *                 type: string
 *                 enum: [short, medium, long]
 *                 example: medium
 *     responses:
 *       200:
 *         description: Content generated successfully
 *       400:
 *         description: Invalid or missing input
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Server error
 */
router.post('/generate', auth, async (req, res) => {
  try {
    const { type, topic, tone, length } = req.body;

    if (!type || !topic || !tone || !length) {
      return res.status(400).json({
        error: 'Missing required fields: type, topic, tone, length'
      });
    }

    if (!ALLOWED_TYPES.includes(type)) {
      return res.status(400).json({
        error: `Invalid type. Allowed values: ${ALLOWED_TYPES.join(', ')}`
      });
    }

    if (!ALLOWED_TONES.includes(tone)) {
      return res.status(400).json({
        error: `Invalid tone. Allowed values: ${ALLOWED_TONES.join(', ')}`
      });
    }

    if (!ALLOWED_LENGTHS.includes(length)) {
      return res.status(400).json({
        error: `Invalid length. Allowed values: ${ALLOWED_LENGTHS.join(', ')}`
      });
    }

    if (topic.trim().length < 3) {
      return res.status(400).json({
        error: 'Topic must be at least 3 characters long'
      });
    }

    let result;
    let tokensUsed = 0;

    const hasOpenAIKey =
      process.env.OPENAI_API_KEY &&
      process.env.OPENAI_API_KEY !== 'sk-your-openai-api-key-here';

    if (hasOpenAIKey) {
      const OpenAI = require('openai');

      const openai = new OpenAI({
        apiKey: process.env.OPENAI_API_KEY
      });

      const completion = await openai.chat.completions.create({
        model: 'gpt-4o-mini',
        messages: [
          {
            role: 'user',
            content: PROMPTS[type](topic.trim(), tone, length)
          }
        ],
        temperature: 0.8,
        max_tokens: length === 'short' ? 600 : length === 'medium' ? 1200 : 2000
      });

      result = completion.choices[0].message.content;
      tokensUsed = completion.usage?.total_tokens || 0;
    } else {
      await new Promise((resolve) => setTimeout(resolve, 1500));

      result = mockGenerate(type, topic.trim(), tone, length);
      tokensUsed = length === 'short' ? 400 : length === 'medium' ? 700 : 1200;
    }

    try {
      await Content.create({
        userId: req.userId,
        type,
        topic: topic.trim(),
        tone,
        length,
        result,
        tokensUsed
      });
    } catch (_) {
      // Save history failed, but generation should still succeed.
    }

    res.json({
      success: true,
      result,
      tokensUsed
    });

  } catch (err) {
    res.status(500).json({
      success: false,
      error: err.message
    });
  }
});
router.post('/generate-stream', auth, async (req, res) => {
  try {
    const { type, topic, tone, length } = req.body;

    if (!type || !topic || !tone || !length) {
      return res.status(400).send('Missing required fields');
    }

    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader('Transfer-Encoding', 'chunked');

    const hasOpenAIKey =
      process.env.OPENAI_API_KEY &&
      process.env.OPENAI_API_KEY !== 'sk-your-openai-api-key-here';

    if (!hasOpenAIKey) {
      const demoText = mockGenerate(type, topic.trim(), tone, length);

      const words = demoText.split(' ');

      for (const word of words) {
        res.write(word + ' ');
        await new Promise((resolve) => setTimeout(resolve, 40));
      }

      return res.end();
    }

    const OpenAI = require('openai');

    const openai = new OpenAI({
      apiKey: process.env.OPENAI_API_KEY,
    });

    const prompt = PROMPTS[type](topic.trim(), tone, length);

    const stream = await openai.chat.completions.create({
      model: 'gpt-4o-mini',
      messages: [
        {
          role: 'user',
          content: prompt,
        },
      ],
      temperature: 0.8,
      stream: true,
    });

    for await (const chunk of stream) {
      const content = chunk.choices?.[0]?.delta?.content || '';

      if (content) {
        res.write(content);
      }
    }

    res.end();
  } catch (err) {
    console.error('Streaming error:', err);
    res.status(500).end('Streaming failed: ' + err.message);
  }
});

module.exports = router;