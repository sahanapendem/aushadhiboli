import React, { useRef, useState } from 'react';
import { Camera, Loader2, Sparkles, Upload, X } from 'lucide-react';
import { UI_TEXT } from '../data/translations';
import { SAMPLE_PRESCRIPTIONS } from '../data/samplePrescriptions';

export default function UploadView({
  lang,
  selectedFile,
  previewUrl,
  isAnalyzing,
  errorMsg,
  onFileSelected,
  onClearFile,
  onAnalyze,
  onSelectSample,
  onOpenApi,
}) {
  const t = UI_TEXT[lang] || UI_TEXT.en;
  const fileInputRef = useRef(null);
  const cameraInputRef = useRef(null);
  const [dragActive, setDragActive] = useState(false);

  const handleDrop = (e) => {
    e.preventDefault();
    setDragActive(false);
    const file = e.dataTransfer?.files?.[0];
    if (file && file.type.startsWith('image/')) {
      onFileSelected(file);
    }
  };

  return (
    <section>
      <div className="hero-block">
        <h1>{t.heroTitle}</h1>
        <p>{t.heroSubtitle}</p>
      </div>

      <div className="upload-card">
        <div
          id="rx-dropzone"
          className={`dropzone ${dragActive ? 'drag-active' : ''}`}
          onDragOver={(e) => {
            e.preventDefault();
            setDragActive(true);
          }}
          onDragLeave={() => setDragActive(false)}
          onDrop={handleDrop}
        >
          <div className="dropzone-icon" aria-hidden="true">
            <Upload size={26} strokeWidth={2} />
          </div>
          <h2>{t.uploadTitle}</h2>
          <p>{t.uploadHint}</p>

          <div className="upload-actions">
            <button
              id="choose-photo-btn"
              type="button"
              className="btn btn-primary"
              onClick={() => fileInputRef.current?.click()}
            >
              <Upload size={17} />
              <span>{t.choosePhoto}</span>
            </button>
            <button
              id="camera-photo-btn"
              type="button"
              className="btn btn-secondary"
              onClick={() => cameraInputRef.current?.click()}
            >
              <Camera size={17} />
              <span>{t.takePhoto}</span>
            </button>
          </div>

          <input
            ref={fileInputRef}
            id="rx-file-input"
            type="file"
            accept="image/*"
            hidden
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) onFileSelected(f);
            }}
          />
          <input
            ref={cameraInputRef}
            id="rx-camera-input"
            type="file"
            accept="image/*"
            capture="environment"
            hidden
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) onFileSelected(f);
            }}
          />
        </div>

        {selectedFile && previewUrl && (
          <div className="preview-strip">
            <img src={previewUrl} alt="Selected prescription preview" className="preview-thumb" />
            <div className="preview-meta">
              <div className="preview-name">{selectedFile.name}</div>
              <div className="preview-size">
                {(selectedFile.size / 1024).toFixed(0)} KB • {selectedFile.type || 'image'}
              </div>
            </div>
            <div className="action-group">
              <button
                id="analyze-rx-btn"
                type="button"
                className="btn btn-primary"
                disabled={isAnalyzing}
                onClick={onAnalyze}
              >
                {isAnalyzing ? <Loader2 size={17} className="spin" /> : <Sparkles size={17} />}
                <span>{isAnalyzing ? t.analyzing : t.analyzeBtn}</span>
              </button>
              <button
                id="clear-rx-btn"
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={onClearFile}
                aria-label="Remove image"
              >
                <X size={16} />
              </button>
            </div>
          </div>
        )}

        {errorMsg && (
          <div className="error-box" role="alert">
            <span>{errorMsg}</span>
            <button type="button" className="btn btn-secondary btn-sm" onClick={onOpenApi}>
              {t.apiSettings}
            </button>
          </div>
        )}
      </div>

      <div className="samples-section">
        <div className="section-header-center">
          <h3>{t.samplesHeading}</h3>
          <p>{t.samplesSub}</p>
        </div>

        <div className="samples-grid">
          {SAMPLE_PRESCRIPTIONS.map((sample) => (
            <button
              key={sample.id}
              id={`sample-card-${sample.id}`}
              type="button"
              className="sample-card"
              onClick={() => onSelectSample(sample)}
            >
              <div className="sample-img-wrap">
                <img src={sample.image} alt={sample.label[lang] || sample.label.en} loading="lazy" />
              </div>
              <div className="sample-body">
                <div className="sample-tag">{sample.badge[lang] || sample.badge.en}</div>
                <div className="sample-title">{sample.label[lang] || sample.label.en}</div>
                <div className="sample-doc">{sample.doctor_name}</div>
              </div>
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
