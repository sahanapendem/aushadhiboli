import React from 'react';
import { Pill, Settings2 } from 'lucide-react';
import { LANGUAGES, UI_TEXT } from '../data/translations';

export default function Header({ lang, onLangChange, onGoHome, apiMode, hasApiKey, onOpenApi }) {
  const t = UI_TEXT[lang] || UI_TEXT.en;
  const isLive = apiMode === 'proxy' || (apiMode === 'direct' && hasApiKey);

  return (
    <header className="site-header">
      <div className="container header-inner">
        <button id="brand-home-btn" type="button" className="brand-btn" onClick={onGoHome}>
          <div className="brand-mark" aria-hidden="true">
            <Pill size={20} strokeWidth={2.2} />
          </div>
          <div>
            <div className="brand-title">{t.brand}</div>
            <div className="brand-sub">{t.tagline}</div>
          </div>
        </button>

        <div className="header-controls">
          <nav className="lang-switch" aria-label="Language selector">
            {LANGUAGES.map((item) => (
              <button
                key={item.code}
                id={`lang-btn-${item.code}`}
                type="button"
                className={`lang-pill ${lang === item.code ? 'active' : ''}`}
                onClick={() => onLangChange(item.code)}
                aria-pressed={lang === item.code}
              >
                {item.native}
              </button>
            ))}
          </nav>

          <button
            id="open-api-settings-btn"
            type="button"
            className="api-status-btn"
            onClick={onOpenApi}
          >
            <span className={`status-dot ${isLive ? 'live' : ''}`} aria-hidden="true" />
            <Settings2 size={14} />
            <span>{isLive ? t.apiLive : t.apiDemo}</span>
          </button>
        </div>
      </div>
    </header>
  );
}
