import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  CalendarPlus,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  Edit3,
  Eye,
  EyeOff,
  IndianRupee,
  MessageCircle,
  Moon,
  Printer,
  ShieldAlert,
  ShieldCheck,
  Square,
  Sun,
  SunMedium,
  Utensils,
  Volume2,
} from 'lucide-react';
import { UI_TEXT, buildMedicineInstruction } from '../data/translations';
import { computeSavingsSummary, runSafetyChecks } from '../lib/safetyEngine';
import {
  buildFullScheduleText,
  buildSpokenFullSchedule,
  buildWhatsAppUrl,
  downloadIcsReminders,
  speakText,
  stopSpeaking,
} from '../lib/audioAndExport';

function getFoodLabel(foodTiming, t) {
  switch (foodTiming) {
    case 'before_food':
      return t.beforeFood;
    case 'with_food':
      return t.withFood;
    case 'anytime':
      return t.anytime;
    default:
      return t.afterFood;
  }
}

function getDoseUnit(form, t) {
  if (form === 'syrup') return t.syrupUnit;
  if (form === 'capsule') return t.capsuleUnit;
  return t.tabletUnit;
}

export default function ResultsView({ rx, lang, onBack, onUpdateMedicine }) {
  const t = UI_TEXT[lang] || UI_TEXT.en;
  const [activeTab, setActiveTab] = useState('schedule');
  const [showOriginal, setShowOriginal] = useState(false);
  const [speakingId, setSpeakingId] = useState(null);
  const [copied, setCopied] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [draft, setDraft] = useState(null);

  const alerts = useMemo(() => runSafetyChecks(rx.medicines), [rx.medicines]);
  const savings = useMemo(() => computeSavingsSummary(rx.medicines), [rx.medicines]);
  const scheduleText = useMemo(
    () => buildFullScheduleText(rx, alerts, savings, lang),
    [rx, alerts, savings, lang]
  );

  const unclearNotes = rx.unclear_text_warnings?.[lang] || rx.unclear_text_warnings?.en || [];

  const handleSpeak = (id, text) => {
    if (speakingId === id) {
      stopSpeaking();
      setSpeakingId(null);
      return;
    }
    setSpeakingId(id);
    speakText(text, lang, () => setSpeakingId(null));
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(scheduleText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const beginEdit = (med) => {
    setEditingId(med.id);
    setDraft({
      morning: med.dosage.morning,
      afternoon: med.dosage.afternoon,
      night: med.dosage.night,
      food_timing: med.food_timing,
      duration_days: med.duration_days,
    });
  };

  const saveEdit = (med) => {
    onUpdateMedicine(med.id, {
      dosage: {
        morning: Math.max(0, Number(draft.morning) || 0),
        afternoon: Math.max(0, Number(draft.afternoon) || 0),
        night: Math.max(0, Number(draft.night) || 0),
      },
      food_timing: draft.food_timing,
      duration_days: Math.max(1, Number(draft.duration_days) || 1),
      verified: true,
    });
    setEditingId(null);
    setDraft(null);
  };

  const slots = [
    { key: 'morning', label: t.morning, sub: t.morningSub, icon: Sun },
    { key: 'afternoon', label: t.afternoon, sub: t.afternoonSub, icon: SunMedium },
    { key: 'night', label: t.night, sub: t.nightSub, icon: Moon },
  ];

  return (
    <section>
      <div className="results-topbar">
        <div className="rx-meta-card">
          <div className="rx-meta-row">
            <span>
              <strong>{t.patientLabel}:</strong> {rx.patient_name}
            </span>
            <span>
              <strong>{t.doctorLabel}:</strong> {rx.doctor_name}
            </span>
            {rx.date && <span>{rx.date}</span>}
          </div>
          {(rx.summary?.[lang] || rx.summary?.en) && (
            <p className="rx-summary-text">{rx.summary?.[lang] || rx.summary?.en}</p>
          )}
          {(rx.follow_up?.[lang] || rx.follow_up?.en) && (
            <p className="med-salt-sub" style={{ marginTop: 6 }}>
              <strong>{t.followUpLabel}:</strong> {rx.follow_up?.[lang] || rx.follow_up?.en}
            </p>
          )}
        </div>

        <div className="rx-top-actions">
          {rx.image && (
            <button
              id="toggle-original-rx-btn"
              type="button"
              className="btn btn-secondary"
              onClick={() => setShowOriginal((v) => !v)}
            >
              {showOriginal ? <EyeOff size={16} /> : <Eye size={16} />}
              <span>{showOriginal ? t.hideOriginal : t.viewOriginal}</span>
            </button>
          )}
          <button
            id="scan-another-btn"
            type="button"
            className="btn btn-ghost"
            onClick={() => {
              stopSpeaking();
              onBack();
            }}
          >
            <ArrowLeft size={16} />
            <span>{t.backToUpload}</span>
          </button>
        </div>
      </div>

      {showOriginal && rx.image && (
        <div className="original-rx-panel">
          <img src={rx.image} alt={t.originalRx} />
          <div style={{ flex: 1, minWidth: 220 }}>
            <h4 style={{ margin: '0 0 8px' }}>{t.originalRx}</h4>
            <p style={{ margin: 0, fontSize: '0.88rem', color: 'var(--text-secondary)' }}>
              {t.disclaimer}
            </p>
          </div>
        </div>
      )}

      {/* Deterministic Safety Check Banner */}
      <div className="safety-section" aria-live="polite">
        {alerts.length === 0 ? (
          <div className="alert-card safe">
            <ShieldCheck size={22} style={{ flexShrink: 0, marginTop: 2 }} />
            <div className="alert-body">
              <h4>{t.noInteractionsTitle}</h4>
              <p>{t.noInteractionsBody}</p>
            </div>
          </div>
        ) : (
          alerts.map((alert) => {
            const Icon = alert.severity === 'caution' ? AlertTriangle : ShieldAlert;
            const badgeText =
              alert.severity === 'critical'
                ? t.severityCritical
                : alert.severity === 'duplicate'
                  ? t.severityDuplicate
                  : t.severityCaution;
            return (
              <div key={alert.id} className={`alert-card ${alert.severity}`}>
                <Icon size={22} style={{ flexShrink: 0, marginTop: 2 }} />
                <div className="alert-body">
                  <h4>
                    {badgeText}: {alert.title[lang] || alert.title.en}
                  </h4>
                  <p>{alert.message[lang] || alert.message.en}</p>
                  {alert.involved?.length > 0 && (
                    <div className="alert-chips">
                      {alert.involved.map((name) => (
                        <span key={name} className="alert-chip">
                          {name}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            );
          })
        )}

        {unclearNotes.length > 0 && (
          <div className="alert-card caution">
            <AlertTriangle size={20} style={{ flexShrink: 0, marginTop: 2 }} />
            <div className="alert-body">
              <h4>{t.unclearHeading}</h4>
              {unclearNotes.map((note, idx) => (
                <p key={idx}>{note}</p>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Audio & Export Action Bar */}
      <div className="action-bar">
        <div className="action-group">
          <button
            id="listen-all-btn"
            type="button"
            className={`btn ${speakingId === 'all' ? 'btn-speaking' : 'btn-primary'}`}
            onClick={() =>
              handleSpeak('all', buildSpokenFullSchedule(rx, alerts, lang))
            }
          >
            {speakingId === 'all' ? <Square size={16} /> : <Volume2 size={17} />}
            <span>{speakingId === 'all' ? t.stopAudio : t.listenAll}</span>
          </button>
        </div>

        <div className="action-group">
          <a
            id="whatsapp-share-btn"
            className="btn btn-whatsapp btn-sm"
            href={buildWhatsAppUrl(scheduleText)}
            target="_blank"
            rel="noopener noreferrer"
          >
            <MessageCircle size={15} />
            <span>{t.whatsappBtn}</span>
          </a>
          <button
            id="calendar-ics-btn"
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => downloadIcsReminders(rx, lang)}
          >
            <CalendarPlus size={15} />
            <span>{t.calendarBtn}</span>
          </button>
          <button
            id="copy-schedule-btn"
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={handleCopy}
          >
            {copied ? <Check size={15} /> : <Copy size={15} />}
            <span>{copied ? t.copied : t.copyBtn}</span>
          </button>
          <button
            id="print-card-btn"
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => window.print()}
          >
            <Printer size={15} />
            <span>{t.printBtn}</span>
          </button>
        </div>
      </div>

      {/* View Tabs */}
      <div className="tabs-row" role="tablist">
        <button
          id="tab-schedule"
          type="button"
          role="tab"
          aria-selected={activeTab === 'schedule'}
          className={`tab-btn ${activeTab === 'schedule' ? 'active' : ''}`}
          onClick={() => setActiveTab('schedule')}
        >
          <span>{t.tabs.schedule}</span>
        </button>
        <button
          id="tab-savings"
          type="button"
          role="tab"
          aria-selected={activeTab === 'savings'}
          className={`tab-btn ${activeTab === 'savings' ? 'active' : ''}`}
          onClick={() => setActiveTab('savings')}
        >
          <IndianRupee size={15} />
          <span>{t.tabs.savings}</span>
          {savings.savings > 0 && <span className="tab-badge">₹{savings.savings}</span>}
        </button>
        <button
          id="tab-details"
          type="button"
          role="tab"
          aria-selected={activeTab === 'details'}
          className={`tab-btn ${activeTab === 'details' ? 'active' : ''}`}
          onClick={() => setActiveTab('details')}
        >
          <span>{t.tabs.details}</span>
          <span className="tab-badge">{rx.medicines.length}</span>
        </button>
      </div>

      {/* Tab 1: Visual Pill Schedule */}
      {activeTab === 'schedule' && (
        <div className="schedule-grid">
          {slots.map(({ key, label, sub, icon: SlotIcon }) => {
            const meds = rx.medicines.filter((m) => (Number(m.dosage?.[key]) || 0) > 0);
            const slotSpeechText =
              meds.length > 0
                ? `${label}. ` +
                  meds
                    .map(
                      (m) =>
                        `${m.brand_name}, ${m.dosage[key]} ${getDoseUnit(m.form, t)}, ${getFoodLabel(
                          m.food_timing,
                          t
                        )}`
                    )
                    .join('. ')
                : t.emptySlot;

            return (
              <div key={key} className="slot-column">
                <div className={`slot-head ${key}`}>
                  <div className="slot-title-wrap">
                    <SlotIcon size={22} />
                    <div>
                      <div className="slot-title">{label}</div>
                      <div className="slot-sub">{sub}</div>
                    </div>
                  </div>
                  {meds.length > 0 && (
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => handleSpeak(`slot-${key}`, slotSpeechText)}
                    >
                      {speakingId === `slot-${key}` ? <Square size={13} /> : <Volume2 size={14} />}
                      <span>{speakingId === `slot-${key}` ? t.stopAudio : t.listenSlot}</span>
                    </button>
                  )}
                </div>

                <div className="slot-body">
                  {meds.length === 0 ? (
                    <div className="slot-empty">{t.emptySlot}</div>
                  ) : (
                    meds.map((med) => (
                      <div key={`${key}-${med.id}`} className="slot-med-item">
                        <div className="slot-med-top">
                          <div className="slot-med-name">{med.brand_name}</div>
                          <span className="slot-dose-badge">
                            {med.dosage[key]} {getDoseUnit(med.form, t)}
                          </span>
                        </div>
                        <div className="slot-med-meta">
                          <span className="meta-pill">
                            <Utensils size={12} />
                            {getFoodLabel(med.food_timing, t)}
                          </span>
                          <span className="meta-pill">
                            {med.duration_days} {med.duration_days === 1 ? t.day : t.days}
                          </span>
                          {med.is_sos && <span className="meta-pill sos">{t.sos}</span>}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Tab 2: Jan Aushadhi Generic Savings */}
      {activeTab === 'savings' && (
        <div>
          <div className="savings-kpi-row">
            <div className="kpi-card">
              <div className="kpi-label">{t.brandedPrice}</div>
              <div className="kpi-value">₹{savings.branded}</div>
            </div>
            <div className="kpi-card">
              <div className="kpi-label">{t.genericPrice}</div>
              <div className="kpi-value">₹{savings.generic}</div>
            </div>
            <div className="kpi-card highlight">
              <div className="kpi-label">
                {t.youSave} ({savings.savingsPct}%)
              </div>
              <div className="kpi-value">₹{savings.savings}</div>
            </div>
          </div>

          <div className="table-card">
            <div className="table-scroll">
              <table className="savings-table">
                <thead>
                  <tr>
                    <th>{t.colMedicine}</th>
                    <th>{t.colPack}</th>
                    <th>{t.colBranded}</th>
                    <th>{t.colGeneric}</th>
                    <th>{t.colSavings}</th>
                  </tr>
                </thead>
                <tbody>
                  {savings.rows.map(({ med, match }) => (
                    <tr key={med.id}>
                      <td>
                        <div style={{ fontWeight: 700 }}>{med.brand_name}</div>
                        <div className="med-salt-sub">
                          {match ? match.genericName : med.generic_salt || t.noGenericMatch}
                        </div>
                        {match?.purpose && (
                          <div className="med-purpose">{match.purpose[lang] || match.purpose.en}</div>
                        )}
                      </td>
                      <td>
                        {med.duration_days} {med.duration_days === 1 ? t.day : t.days}
                        {match && (
                          <div className="med-salt-sub">
                            {match.packsNeeded} × {match.packSize} {match.unitLabel}
                          </div>
                        )}
                      </td>
                      <td className="price-num price-strike">
                        {match ? `₹${match.brandedTotal}` : '—'}
                      </td>
                      <td className="price-num" style={{ color: 'var(--primary)' }}>
                        {match ? `₹${match.genericTotal}` : '—'}
                      </td>
                      <td>
                        {match ? (
                          <span className="save-chip">
                            ₹{match.savings} ({match.savingsPct}%)
                          </span>
                        ) : (
                          <span className="med-salt-sub">{t.noGenericMatch}</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
          <p className="med-salt-sub" style={{ marginTop: 10 }}>
            {t.savingsSub}. {t.disclaimer}
          </p>
        </div>
      )}

      {/* Tab 3: Medicines Detail & Human-in-the-Loop Verification */}
      {activeTab === 'details' && (
        <div className="meds-grid">
          {rx.medicines.map((med) => {
            const isEditing = editingId === med.id;
            const statusClass = med.verified ? 'verified' : med.confidence;
            const statusText = med.verified
              ? t.verifiedBtn
              : med.confidence === 'high'
                ? t.confidenceHigh
                : med.confidence === 'low'
                  ? t.confidenceLow
                  : t.confidenceMedium;

            return (
              <div key={med.id} className="med-card">
                <div className="med-card-head">
                  <div>
                    <div className="med-card-title">{med.brand_name}</div>
                    <div className="med-card-salt">
                      {med.generic_salt} • {t.formLabels?.[med.form] || med.form}
                    </div>
                  </div>
                  <span className={`conf-badge ${statusClass}`}>
                    {med.verified || med.confidence === 'high' ? (
                      <CheckCircle2 size={13} />
                    ) : (
                      <AlertTriangle size={13} />
                    )}
                    {statusText}
                  </span>
                </div>

                {isEditing && draft ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    <div className="edit-form-grid">
                      <div className="field-group">
                        <label>{t.morning}</label>
                        <input
                          type="number"
                          min="0"
                          className="field-input"
                          value={draft.morning}
                          onChange={(e) => setDraft({ ...draft, morning: e.target.value })}
                        />
                      </div>
                      <div className="field-group">
                        <label>{t.afternoon}</label>
                        <input
                          type="number"
                          min="0"
                          className="field-input"
                          value={draft.afternoon}
                          onChange={(e) => setDraft({ ...draft, afternoon: e.target.value })}
                        />
                      </div>
                      <div className="field-group">
                        <label>{t.night}</label>
                        <input
                          type="number"
                          min="0"
                          className="field-input"
                          value={draft.night}
                          onChange={(e) => setDraft({ ...draft, night: e.target.value })}
                        />
                      </div>
                    </div>

                    <div className="edit-form-grid" style={{ gridTemplateColumns: '1fr 1fr' }}>
                      <div className="field-group">
                        <label>{t.beforeFood} / {t.afterFood}</label>
                        <select
                          className="field-input"
                          value={draft.food_timing}
                          onChange={(e) => setDraft({ ...draft, food_timing: e.target.value })}
                        >
                          <option value="before_food">{t.beforeFood}</option>
                          <option value="after_food">{t.afterFood}</option>
                          <option value="with_food">{t.withFood}</option>
                          <option value="anytime">{t.anytime}</option>
                        </select>
                      </div>
                      <div className="field-group">
                        <label>{t.colPack}</label>
                        <input
                          type="number"
                          min="1"
                          className="field-input"
                          value={draft.duration_days}
                          onChange={(e) => setDraft({ ...draft, duration_days: e.target.value })}
                        />
                      </div>
                    </div>

                    <div className="med-card-footer">
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        onClick={() => saveEdit(med)}
                      >
                        <Check size={14} />
                        <span>{t.saveBtn}</span>
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() => {
                          setEditingId(null);
                          setDraft(null);
                        }}
                      >
                        {t.cancelBtn}
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <p className="med-instruction">{buildMedicineInstruction(med, lang)}</p>
                    <div className="med-card-footer">
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() =>
                          handleSpeak(`med-${med.id}`, buildMedicineInstruction(med, lang))
                        }
                      >
                        {speakingId === `med-${med.id}` ? <Square size={13} /> : <Volume2 size={14} />}
                        <span>{speakingId === `med-${med.id}` ? t.stopAudio : t.listenSlot}</span>
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() => beginEdit(med)}
                      >
                        <Edit3 size={14} />
                        <span>{t.editBtn}</span>
                      </button>
                      {!med.verified && (
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => onUpdateMedicine(med.id, { verified: true })}
                        >
                          <ClipboardCheck size={14} />
                          <span>{t.markVerified}</span>
                        </button>
                      )}
                    </div>
                  </>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
