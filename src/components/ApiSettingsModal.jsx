import React, { useState } from 'react';
import { Trash2, X } from 'lucide-react';
import { UI_TEXT } from '../data/translations';

export default function ApiSettingsModal({
  lang,
  apiMode,
  apiKey,
  proxyUrl,
  onSave,
  onClose,
}) {
  const t = UI_TEXT[lang] || UI_TEXT.en;
  const [mode, setMode] = useState(apiMode);
  const [key, setKey] = useState(apiKey);
  const [proxy, setProxy] = useState(proxyUrl);

  const handleSubmit = (e) => {
    e.preventDefault();
    onSave({ mode, apiKey: key.trim(), proxyUrl: proxy.trim() || '/api/analyze' });
    onClose();
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="api-modal-title">
      <form className="modal-card" onSubmit={handleSubmit}>
        <div className="modal-head">
          <h3 id="api-modal-title">{t.apiModalTitle}</h3>
          <button type="button" className="icon-close-btn" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <p style={{ margin: 0, fontSize: '0.88rem', color: 'var(--text-secondary)' }}>
          {t.apiModalSub}
        </p>

        <div className="mode-list">
          <label className={`mode-option ${mode === 'direct' ? 'selected' : ''}`}>
            <input
              type="radio"
              name="apiMode"
              checked={mode === 'direct'}
              onChange={() => setMode('direct')}
            />
            <span>{t.modeDirect}</span>
          </label>
          <label className={`mode-option ${mode === 'proxy' ? 'selected' : ''}`}>
            <input
              type="radio"
              name="apiMode"
              checked={mode === 'proxy'}
              onChange={() => setMode('proxy')}
            />
            <span>{t.modeProxy}</span>
          </label>
          <label className={`mode-option ${mode === 'demo' ? 'selected' : ''}`}>
            <input
              type="radio"
              name="apiMode"
              checked={mode === 'demo'}
              onChange={() => setMode('demo')}
            />
            <span>{t.modeDemo}</span>
          </label>
        </div>

        {mode === 'direct' && (
          <div className="field-group" style={{ marginBottom: 16 }}>
            <label htmlFor="gemini-api-key-input">{t.apiKeyLabel}</label>
            <input
              id="gemini-api-key-input"
              type="password"
              className="field-input"
              placeholder={t.apiKeyPlaceholder}
              value={key}
              onChange={(e) => setKey(e.target.value)}
              autoComplete="off"
            />
          </div>
        )}

        {mode === 'proxy' && (
          <div className="field-group" style={{ marginBottom: 16 }}>
            <label htmlFor="proxy-url-input">{t.proxyUrlLabel}</label>
            <input
              id="proxy-url-input"
              type="text"
              className="field-input"
              placeholder={t.proxyUrlPlaceholder}
              value={proxy}
              onChange={(e) => setProxy(e.target.value)}
            />
          </div>
        )}

        <div className="action-group" style={{ justifyContent: 'space-between' }}>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => {
              setKey('');
              setMode('demo');
              onSave({ mode: 'demo', apiKey: '', proxyUrl: proxy.trim() || '/api/analyze' });
            }}
          >
            <Trash2 size={14} />
            <span>{t.clearKey}</span>
          </button>

          <div className="action-group">
            <button type="button" className="btn btn-secondary btn-sm" onClick={onClose}>
              {t.cancelBtn}
            </button>
            <button id="save-api-settings-btn" type="submit" className="btn btn-primary btn-sm">
              {t.saveSettings}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
