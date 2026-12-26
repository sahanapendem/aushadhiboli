import { LANGUAGES, UI_TEXT, buildMedicineInstruction } from '../data/translations';

export function stopSpeaking() {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
}

export function speakText(text, lang = 'en', onEnd) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    onEnd?.();
    return false;
  }

  window.speechSynthesis.cancel();
  const utter = new SpeechSynthesisUtterance(text);
  const langConfig = LANGUAGES.find((l) => l.code === lang) || LANGUAGES[0];
  utter.lang = langConfig.speechLang;
  utter.rate = lang === 'en' ? 0.96 : 0.9;
  utter.pitch = 1;

  const voices = window.speechSynthesis.getVoices();
  const preferred =
    voices.find((v) => v.lang.toLowerCase() === langConfig.speechLang.toLowerCase()) ||
    voices.find((v) => v.lang.toLowerCase().startsWith(lang));
  if (preferred) {
    utter.voice = preferred;
  }

  utter.onend = () => onEnd?.();
  utter.onerror = () => onEnd?.();
  window.speechSynthesis.speak(utter);
  return true;
}

export function buildFullScheduleText(rx, alerts, savings, lang = 'en') {
  const t = UI_TEXT[lang] || UI_TEXT.en;
  const lines = [];
  lines.push(`*${t.brand}* — ${rx.patient_name}`);
  if (rx.doctor_name) lines.push(`${t.doctorLabel}: ${rx.doctor_name}`);
  lines.push('');

  const slotDefs = [
    { key: 'morning', label: t.morning, sub: t.morningSub },
    { key: 'afternoon', label: t.afternoon, sub: t.afternoonSub },
    { key: 'night', label: t.night, sub: t.nightSub },
  ];

  slotDefs.forEach((slot) => {
    const meds = rx.medicines.filter((m) => (Number(m.dosage?.[slot.key]) || 0) > 0);
    if (meds.length > 0) {
      lines.push(`• ${slot.label} (${slot.sub}):`);
      meds.forEach((m) => {
        const unit = m.form === 'syrup' ? t.syrupUnit : m.form === 'capsule' ? t.capsuleUnit : t.tabletUnit;
        const food =
          m.food_timing === 'before_food'
            ? t.beforeFood
            : m.food_timing === 'with_food'
              ? t.withFood
              : m.food_timing === 'anytime'
                ? t.anytime
                : t.afterFood;
        lines.push(`   - ${m.brand_name}: ${m.dosage[slot.key]} ${unit}, ${food} (${m.duration_days} ${t.days})`);
      });
    }
  });

  if (alerts.length > 0) {
    lines.push('');
    lines.push(`⚠️ ${t.safetyHeading}:`);
    alerts.forEach((a) => {
      lines.push(`   - ${a.title[lang] || a.title.en}`);
    });
  }

  if (savings?.savings > 0) {
    lines.push('');
    lines.push(`💰 ${t.savingsHeading}: ₹${savings.branded} → ₹${savings.generic} (${t.youSave} ₹${savings.savings})`);
  }

  lines.push('');
  lines.push(t.disclaimer);
  return lines.join('\n');
}

export function buildSpokenFullSchedule(rx, alerts, lang = 'en') {
  const t = UI_TEXT[lang] || UI_TEXT.en;
  const intro = `${t.brand}. ${rx.summary?.[lang] || rx.summary?.en || ''}`;
  const medLines = rx.medicines.map((m) => buildMedicineInstruction(m, lang));
  const alertLines = alerts
    .filter((a) => a.severity !== 'caution')
    .map((a) => `${a.title[lang] || a.title.en}. ${a.message[lang] || a.message.en}`);
  return [intro, ...medLines, ...alertLines, t.disclaimer].join(' ');
}

export function buildWhatsAppUrl(text) {
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

function pad(n) {
  return String(n).padStart(2, '0');
}

function formatIcsDate(dateObj) {
  return (
    dateObj.getUTCFullYear() +
    pad(dateObj.getUTCMonth() + 1) +
    pad(dateObj.getUTCDate()) +
    'T' +
    pad(dateObj.getUTCHours()) +
    pad(dateObj.getUTCMinutes()) +
    '00Z'
  );
}

export function downloadIcsReminders(rx, lang = 'en') {
  const t = UI_TEXT[lang] || UI_TEXT.en;
  const slots = [
    { key: 'morning', hour: 8, minute: 0, label: t.morning },
    { key: 'afternoon', hour: 13, minute: 30, label: t.afternoon },
    { key: 'night', hour: 20, minute: 30, label: t.night },
  ];

  const now = new Date();
  const events = [];

  slots.forEach((slot) => {
    const meds = rx.medicines.filter((m) => (Number(m.dosage?.[slot.key]) || 0) > 0);
    if (meds.length === 0) return;

    const maxDays = Math.min(30, Math.max(...meds.map((m) => Number(m.duration_days) || 1)));
    const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, slot.hour, slot.minute, 0);
    const end = new Date(start.getTime() + 15 * 60 * 1000);

    const desc = meds.map((m) => buildMedicineInstruction(m, lang)).join('\\n');
    events.push(
      [
        'BEGIN:VEVENT',
        `UID:aushadhiboli-${slot.key}-${Date.now()}@local`,
        `DTSTAMP:${formatIcsDate(now)}`,
        `DTSTART:${formatIcsDate(start)}`,
        `DTEND:${formatIcsDate(end)}`,
        `RRULE:FREQ=DAILY;COUNT=${maxDays}`,
        `SUMMARY:${t.brand} — ${slot.label} Medicines`,
        `DESCRIPTION:${desc}`,
        'END:VEVENT',
      ].join('\r\n')
    );
  });

  const ics = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//AushadhiBoli//Medicine Reminders//EN',
    'CALSCALE:GREGORIAN',
    ...events,
    'END:VCALENDAR',
  ].join('\r\n');

  const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `aushadhiboli-reminders-${lang}.ics`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
