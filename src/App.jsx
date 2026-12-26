import React, { useEffect, useState } from 'react';
import Header from './components/Header';
import UploadView from './components/UploadView';
import ResultsView from './components/ResultsView';
import ApiSettingsModal from './components/ApiSettingsModal';
import { UI_TEXT } from './data/translations';
import { analyzePrescriptionImage } from './lib/visionApi';
import { stopSpeaking } from './lib/audioAndExport';

const STORAGE_KEY = 'aushadhiboli_api_config_v1';

function loadSavedConfig() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    // ignore storage errors
  }
  return {
    mode: import.meta.env.VITE_GEMINI_API_KEY ? 'direct' : 'direct',
    apiKey: '',
    proxyUrl: '/api/analyze',
  };
}

export default function App() {
  const [lang, setLang] = useState('en');
  const [apiConfig, setApiConfig] = useState(loadSavedConfig);
  const [showApiModal, setShowApiModal] = useState(false);

  const [selectedFile, setSelectedFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [activeRx, setActiveRx] = useState(null);

  const t = UI_TEXT[lang] || UI_TEXT.en;

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  useEffect(() => {
    return () => {
      if (previewUrl && previewUrl.startsWith('blob:')) {
        URL.revokeObjectURL(previewUrl);
      }
      stopSpeaking();
    };
  }, [previewUrl]);

  const handleSaveApiConfig = (next) => {
    setApiConfig(next);
    setErrorMsg('');
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
  };

  const handleFileSelected = (file) => {
    if (previewUrl && previewUrl.startsWith('blob:')) {
      URL.revokeObjectURL(previewUrl);
    }
    setSelectedFile(file);
    setPreviewUrl(URL.createObjectURL(file));
    setErrorMsg('');
  };

  const handleClearFile = () => {
    if (previewUrl && previewUrl.startsWith('blob:')) {
      URL.revokeObjectURL(previewUrl);
    }
    setSelectedFile(null);
    setPreviewUrl('');
    setErrorMsg('');
  };

  const handleAnalyze = async () => {
    if (!selectedFile) return;
    if (apiConfig.mode === 'demo') {
      setErrorMsg(t.apiKeyMissing);
      setShowApiModal(true);
      return;
    }

    setIsAnalyzing(true);
    setErrorMsg('');
    try {
      const result = await analyzePrescriptionImage({
        file: selectedFile,
        mode: apiConfig.mode,
        apiKey: apiConfig.apiKey,
        proxyUrl: apiConfig.proxyUrl,
      });
      setActiveRx(result);
    } catch (err) {
      if (err?.message === 'MISSING_API_KEY') {
        setErrorMsg(t.apiKeyMissing);
        setShowApiModal(true);
      } else {
        setErrorMsg(`${t.apiErrorPrefix} ${err?.message || 'Unknown error'}`);
      }
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleSelectSample = (sample) => {
    stopSpeaking();
    // Deep clone medicines so user edits don't mutate the sample list
    setActiveRx({
      ...sample,
      medicines: sample.medicines.map((m) => ({
        ...m,
        dosage: { ...m.dosage },
      })),
    });
    setErrorMsg('');
  };

  const handleUpdateMedicine = (medId, patch) => {
    setActiveRx((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        medicines: prev.medicines.map((m) => (m.id === medId ? { ...m, ...patch } : m)),
      };
    });
  };

  return (
    <div className="app-shell">
      <Header
        lang={lang}
        onLangChange={(nextLang) => {
          stopSpeaking();
          setLang(nextLang);
        }}
        onGoHome={() => {
          stopSpeaking();
          setActiveRx(null);
        }}
        apiMode={apiConfig.mode}
        hasApiKey={Boolean(apiConfig.apiKey || import.meta.env.VITE_GEMINI_API_KEY)}
        onOpenApi={() => setShowApiModal(true)}
      />

      <main className="main-content">
        <div className="container">
          {!activeRx ? (
            <UploadView
              lang={lang}
              selectedFile={selectedFile}
              previewUrl={previewUrl}
              isAnalyzing={isAnalyzing}
              errorMsg={errorMsg}
              onFileSelected={handleFileSelected}
              onClearFile={handleClearFile}
              onAnalyze={handleAnalyze}
              onSelectSample={handleSelectSample}
              onOpenApi={() => setShowApiModal(true)}
            />
          ) : (
            <ResultsView
              rx={activeRx}
              lang={lang}
              onBack={() => setActiveRx(null)}
              onUpdateMedicine={handleUpdateMedicine}
            />
          )}
        </div>
      </main>

      <footer className="site-footer">
        <div className="container">
          <p className="footer-text">{t.disclaimer}</p>
        </div>
      </footer>

      {showApiModal && (
        <ApiSettingsModal
          lang={lang}
          apiMode={apiConfig.mode}
          apiKey={apiConfig.apiKey}
          proxyUrl={apiConfig.proxyUrl}
          onSave={handleSaveApiConfig}
          onClose={() => setShowApiModal(false)}
        />
      )}
    </div>
  );
}
