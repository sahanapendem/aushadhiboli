// Optional serverless API handler (works on Vercel Functions or Node 20+ Express)
// Set GEMINI_API_KEY in your deployment environment variables — never commit keys.

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    res.status(500).json({ error: 'Server missing GEMINI_API_KEY environment variable.' });
    return;
  }

  try {
    const { base64, mimeType, prompt } = req.body || {};
    if (!base64 || !mimeType || !prompt) {
      res.status(400).json({ error: 'Missing base64, mimeType, or prompt.' });
      return;
    }

    const model = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
    const upstream = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(
        apiKey
      )}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [
            {
              parts: [
                { text: prompt },
                { inline_data: { mime_type: mimeType, data: base64 } },
              ],
            },
          ],
          generationConfig: {
            temperature: 0.1,
            responseMimeType: 'application/json',
          },
        }),
      }
    );

    if (!upstream.ok) {
      const text = await upstream.text();
      res.status(upstream.status).json({ error: text.slice(0, 300) });
      return;
    }

    const data = await upstream.json();
    const raw = data?.candidates?.[0]?.content?.parts?.[0]?.text || '{}';
    const clean = raw.replace(/^```json\s*/i, '').replace(/^```\s*/i, '').replace(/\s*```$/i, '').trim();
    res.status(200).json({ result: JSON.parse(clean) });
  } catch (err) {
    res.status(500).json({ error: err?.message || 'Unexpected proxy failure.' });
  }
}
