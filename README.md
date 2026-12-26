# AushadhiBoli — Prescription & Discharge Summary Translator

A hackathon-ready React + Vite Progressive Web App (PWA) that converts handwritten or printed Indian medical prescriptions into:
- **Multilingual instructions**: English (`en`), Hindi (`hi`), and Telugu (`te`)
- **Visual Morning / Afternoon / Night pill schedule** with meal timing and duration badges
- **Voice narration** via Web Speech API (`en-IN`, `hi-IN`, `te-IN`)
- **Deterministic safety checks**: duplicate-salt detection (e.g., dual Paracetamol) and drug-drug interaction warnings (e.g., Aspirin + Ibuprofen) powered by a local JSON rules engine rather than LLM guesswork
- **Jan Aushadhi generic savings**: side-by-side indicative MRP vs. PMBJP generic price comparison
- **Human-in-the-loop verification**: confidence badges, inline dose/timing editor, and verification toggle
- **One-tap exports**: WhatsApp share link, `.ics` calendar reminders, clipboard copy, and print-friendly schedule card

## Quick Start (Local)

```bash
npm install
npm run dev
```

Build for production:

```bash
npm run build
npm run preview
```

## Connecting the Live Vision API (Gemini)

You have two secure options:

1. **In-browser Demo / Judge Setup (fastest for hackathons)**
   - Click **Demo Mode / Live API** in the header.
   - Select **Direct Gemini Vision API** and paste your Google AI Studio Gemini key (`AIza...`). It stays strictly in your browser `localStorage`.
2. **Deployed Serverless Proxy (recommended for public launch)**
   - Deploy this repo to **Vercel** (auto-detects `api/analyze.js` and `vercel.json`).
   - Add `GEMINI_API_KEY` in your Vercel Project Environment Variables.
   - Switch **API Settings** to **Server Proxy (`/api/analyze`)**.

## Safety Disclaimer

AushadhiBoli is a decision-support and comprehension aid only. It does not replace a licensed doctor or pharmacist. Always confirm medicine names, doses, and generic substitutions before taking any medication.
