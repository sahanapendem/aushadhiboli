import janAushadhiList from '../data/janAushadhi.json';
import interactionsData from '../data/interactions.json';

function normalize(text = '') {
  return String(text)
    .toLowerCase()
    .replace(/[^a-z0-9+\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function findJanAushadhiMatch(med) {
  const brandNorm = normalize(med.brand_name);
  const saltNorm = normalize(med.generic_salt);

  // 1. Exact or substring match against brand aliases
  let match = janAushadhiList.find((entry) =>
    entry.brandAliases.some((alias) => brandNorm.includes(normalize(alias)))
  );

  // 2. Fallback: match by salt keywords (prefer multi-salt exactness)
  if (!match && saltNorm) {
    const scored = janAushadhiList
      .map((entry) => {
        const hits = entry.saltKeywords.filter((kw) => saltNorm.includes(normalize(kw))).length;
        const ratio = hits / entry.saltKeywords.length;
        return { entry, hits, ratio };
      })
      .filter((item) => item.hits > 0 && item.ratio >= 0.5)
      .sort((a, b) => b.hits - a.hits || b.ratio - a.ratio);
    if (scored.length > 0) {
      match = scored[0].entry;
    }
  }

  if (!match) return null;

  const dailyUnits =
    med.form === 'syrup'
      ? 1
      : Math.max(
          1,
          (Number(med.dosage?.morning) || 0) +
            (Number(med.dosage?.afternoon) || 0) +
            (Number(med.dosage?.night) || 0)
        );
  const days = Math.max(1, Number(med.duration_days) || 1);

  let packsNeeded = 1;
  if (med.form !== 'syrup' && match.packSize > 1) {
    packsNeeded = Math.max(1, Math.ceil((dailyUnits * days) / match.packSize));
  }

  const brandedTotal = match.brandedMrpPerPack * packsNeeded;
  const genericTotal = match.janAushadhiPerPack * packsNeeded;
  const savings = Math.max(0, brandedTotal - genericTotal);
  const savingsPct = brandedTotal > 0 ? Math.round((savings / brandedTotal) * 100) : 0;

  return {
    ...match,
    packsNeeded,
    brandedTotal,
    genericTotal,
    savings,
    savingsPct,
  };
}

export function computeSavingsSummary(medicines = []) {
  const rows = medicines.map((med) => ({
    med,
    match: findJanAushadhiMatch(med),
  }));

  const totals = rows.reduce(
    (acc, row) => {
      if (row.match) {
        acc.branded += row.match.brandedTotal;
        acc.generic += row.match.genericTotal;
        acc.savings += row.match.savings;
        acc.matchedCount += 1;
      }
      return acc;
    },
    { branded: 0, generic: 0, savings: 0, matchedCount: 0 }
  );

  const savingsPct = totals.branded > 0 ? Math.round((totals.savings / totals.branded) * 100) : 0;

  return {
    rows,
    ...totals,
    savingsPct,
  };
}

function collectSaltsForMed(med, match) {
  const tokens = new Set();
  const raw = normalize(`${med.generic_salt || ''} ${med.brand_name || ''}`);
  if (match?.saltKeywords) {
    match.saltKeywords.forEach((kw) => tokens.add(normalize(kw)));
  }
  const knownSalts = [
    'paracetamol',
    'acetaminophen',
    'ibuprofen',
    'aspirin',
    'diclofenac',
    'azithromycin',
    'amoxicillin',
    'diphenhydramine',
    'ranitidine',
    'metronidazole',
    'montelukast',
    'levocetirizine',
    'glimepiride',
    'metformin',
    'telmisartan',
    'atorvastatin',
    'pantoprazole',
  ];
  knownSalts.forEach((s) => {
    if (raw.includes(s)) tokens.add(s);
  });
  if (tokens.has('acetaminophen')) tokens.add('paracetamol');
  return Array.from(tokens);
}

export function runSafetyChecks(medicines = []) {
  const alerts = [];
  const saltToMeds = new Map();

  medicines.forEach((med) => {
    const match = findJanAushadhiMatch(med);
    const salts = collectSaltsForMed(med, match);
    salts.forEach((salt) => {
      if (!saltToMeds.has(salt)) saltToMeds.set(salt, []);
      saltToMeds.get(salt).push(med.brand_name);
    });
  });

  // 1. Duplicate salt rules
  interactionsData.duplicateSaltRules.forEach((rule) => {
    const names = saltToMeds.get(rule.salt) || [];
    const uniqueNames = [...new Set(names)];
    if (uniqueNames.length >= 2) {
      alerts.push({
        id: `dup-${rule.salt}`,
        severity: rule.severity,
        title: rule.title,
        message: rule.message,
        involved: uniqueNames,
      });
    }
  });

  // 2. Pairwise interaction rules
  interactionsData.pairRules.forEach((rule) => {
    const listA = saltToMeds.get(rule.saltA) || [];
    const listB = saltToMeds.get(rule.saltB) || [];
    if (listA.length > 0 && listB.length > 0) {
      const involved = [...new Set([...listA, ...listB])];
      alerts.push({
        id: rule.id,
        severity: rule.severity,
        title: rule.title,
        message: rule.message,
        involved,
      });
    }
  });

  // 3. Single-drug advisories
  interactionsData.singleDrugAdvisories.forEach((rule) => {
    const list = saltToMeds.get(rule.salt) || [];
    if (list.length > 0) {
      alerts.push({
        id: `adv-${rule.salt}`,
        severity: rule.severity,
        title: rule.title,
        message: rule.message,
        involved: [...new Set(list)],
      });
    }
  });

  // Sort: critical first, then duplicate, then caution
  const rank = { critical: 0, duplicate: 1, caution: 2 };
  alerts.sort((a, b) => (rank[a.severity] ?? 3) - (rank[b.severity] ?? 3));

  return alerts;
}
