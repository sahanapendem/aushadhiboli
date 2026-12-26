const GEMINI_MODEL = 'gemini-2.5-flash';

export const SYSTEM_PROMPT = `You are a careful medical prescription OCR and plain-language comprehension assistant for Indian prescriptions and hospital discharge summaries.

Extract every visible medicine accurately from the image. Do NOT invent drugs or dosages that are unreadable — mark unclear entries with confidence "low" or "medium" and explain what needs pharmacist verification inside unclear_text_warnings.

Return STRICT JSON ONLY (no markdown fences) matching this schema:
{
  "patient_name": "string or Not specified",
  "doctor_name": "string or Clinic/Hospital name",
  "date": "string or Not specified",
  "follow_up": {
    "en": "string",
    "hi": "Hindi translation",
    "te": "Telugu translation"
  },
  "summary": {
    "en": "1-2 sentence plain summary",
    "hi": "Hindi plain summary",
    "te": "Telugu plain summary"
  },
  "unclear_text_warnings": {
    "en": ["array of warnings if handwriting is faint or ambiguous"],
    "hi": ["Hindi equivalents"],
    "te": ["Telugu equivalents"]
  },
  "medicines": [
    {
      "id": "m1",
      "brand_name": "Tab. Dolo 650 mg",
      "generic_salt": "Paracetamol",
      "strength": "650 mg",
      "form": "tablet",
      "dosage": { "morning": 1, "afternoon": 0, "night": 1 },
      "food_timing": "after_food",
      "duration_days": 5,
      "is_sos": false,
      "confidence": "high"
    }
  ]
}

Rules:
- form must be one of: tablet, capsule, syrup, drops, inhaler, injection, cream
- food_timing must be one of: before_food, after_food, with_food, anytime
- confidence must be one of: high, medium, low
- Convert 1-0-1 into { morning: 1, afternoon: 0, night: 1 }, OD into morning 1, BD into 1-0-1, TDS into 1-1-1, HS into night 1.
- For syrups like "10ml", store numeric ml in the appropriate slot (e.g. night: 10).
- Never claim diagnostic certainty; focus purely on accurate transcription and comprehension.`;

function stripCodeFences(raw = '') {
  return raw
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
}

export async function fileToBase64Parts(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      const [header, base64] = dataUrl.split(',');
      const mimeMatch = header?.match(/data:(.*?);base64/);
      resolve({
        dataUrl,
        base64,
        mimeType: mimeMatch ? mimeMatch[1] : file.type || 'image/jpeg',
      });
    };
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.readAsDataURL(file);
  });
}

function normalizeParsedRx(parsed, imageUrl) {
  const safeLocalized = (val) => {
    if (!val) return { en: '', hi: '', te: '' };
    if (typeof val === 'string') return { en: val, hi: val, te: val };
    return {
      en: val.en || '',
      hi: val.hi || val.en || '',
      te: val.te || val.en || '',
    };
  };

  const safeWarnings = (val) => {
    if (!val) return { en: [], hi: [], te: [] };
    if (Array.isArray(val)) return { en: val, hi: val, te: val };
    return {
      en: Array.isArray(val.en) ? val.en : [],
      hi: Array.isArray(val.hi) ? val.hi : Array.isArray(val.en) ? val.en : [],
      te: Array.isArray(val.te) ? val.te : Array.isArray(val.en) ? val.en : [],
    };
  };

  const medicines = Array.isArray(parsed.medicines)
    ? parsed.medicines.map((m, idx) => ({
        id: m.id || `m-${idx + 1}`,
        brand_name: m.brand_name || 'Unknown Medicine',
        generic_salt: m.generic_salt || '',
        strength: m.strength || '',
        form: ['tablet', 'capsule', 'syrup', 'drops', 'inhaler', 'injection', 'cream'].includes(m.form)
          ? m.form
          : 'tablet',
        dosage: {
          morning: Number(m.dosage?.morning) || 0,
          afternoon: Number(m.dosage?.afternoon) || 0,
          night: Number(m.dosage?.night) || 0,
        },
        food_timing: ['before_food', 'after_food', 'with_food', 'anytime'].includes(m.food_timing)
          ? m.food_timing
          : 'after_food',
        duration_days: Math.max(1, Number(m.duration_days) || 5),
        is_sos: Boolean(m.is_sos),
        confidence: ['high', 'medium', 'low'].includes(m.confidence) ? m.confidence : 'medium',
        verified: false,
      }))
    : [];

  return {
    id: `live-${Date.now()}`,
    image: imageUrl,
    patient_name: parsed.patient_name || 'Not specified',
    doctor_name: parsed.doctor_name || 'Uploaded Prescription',
    date: parsed.date || new Date().toLocaleDateString('en-IN'),
    follow_up: safeLocalized(parsed.follow_up),
    summary: safeLocalized(parsed.summary),
    unclear_text_warnings: safeWarnings(parsed.unclear_text_warnings),
    medicines,
    source: 'live-api',
  };
}

export async function analyzePrescriptionImage({ file, mode, apiKey, proxyUrl }) {
  const { dataUrl, base64, mimeType } = await fileToBase64Parts(file);

  if (mode === 'proxy') {
    const endpoint = (proxyUrl || '/api/analyze').trim();
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        base64,
        mimeType,
        prompt: SYSTEM_PROMPT,
      }),
    });
    if (!res.ok) {
      const text = await res.text();
      throw new Error(`Proxy error (${res.status}): ${text || 'Check server logs'}`);
    }
    const payload = await res.json();
    const rawParsed = payload.result || payload;
    return normalizeParsedRx(rawParsed, dataUrl);
  }

  const keyToUse = (apiKey || import.meta.env.VITE_GEMINI_API_KEY || '').trim();
  if (!keyToUse) {
    throw new Error('MISSING_API_KEY');
  }

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${encodeURIComponent(
    keyToUse
  )}`;

  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [
        {
          parts: [
            { text: SYSTEM_PROMPT },
            {
              inline_data: {
                mime_type: mimeType,
                data: base64,
              },
            },
          ],
        },
      ],
      generationConfig: {
        temperature: 0.1,
        responseMimeType: 'application/json',
      },
    }),
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Gemini API (${response.status}): ${errText.slice(0, 220)}`);
  }

  const data = await response.json();
  const candidateText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!candidateText) {
    throw new Error('Empty response returned from Gemini Vision API.');
  }

  const parsed = JSON.parse(stripCodeFences(candidateText));
  return normalizeParsedRx(parsed, dataUrl);
}
