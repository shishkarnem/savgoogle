import React, { useState, useEffect } from 'react';

// Check if running in Lovable preview/editor
const isLovablePreview = typeof window !== 'undefined' && (
  window.location.hostname.includes('lovable.app') ||
  window.location.hostname.includes('lovableproject.com') ||
  window.location.hostname.includes('localhost') ||
  window.location.hostname === '127.0.0.1'
);

// Get dev mode from localStorage
const getDevMode = (): boolean => {
  if (typeof window === 'undefined') return false;
  try {
    const stored = localStorage.getItem('sav-dev-mode');
    if (stored !== null) return stored === 'true';
  } catch {}
  return isLovablePreview;
};

export const DevModeToggle: React.FC = () => {
  const [isDevMode, setIsDevMode] = useState<boolean>(getDevMode);

  // Initialize localStorage if not set
  useEffect(() => {
    try {
      if (isLovablePreview && localStorage.getItem('sav-dev-mode') === null) {
        localStorage.setItem('sav-dev-mode', 'true');
        setIsDevMode(true);
      }
    } catch {}
  }, []);

  const handleToggle = () => {
    const newValue = !isDevMode;
    try {
      localStorage.setItem('sav-dev-mode', String(newValue));
    } catch {}
    setIsDevMode(newValue);
    // Reload to apply changes
    window.location.reload();
  };

  if (!isLovablePreview) return null;

  return (
    <button
      onClick={handleToggle}
      className={`fixed bottom-4 right-4 z-[100] px-3.5 py-2 rounded-xl text-sm font-mono transition-all duration-300 border shadow-lg liquid-bubble-secondary ${
        isDevMode
          ? 'border-amber-400/60 text-amber-300'
          : 'border-white/30 text-white/85'
      }`}
      title={isDevMode ? 'Режим разработки — нажмите для переключения' : 'Рабочий режим — нажмите для переключения'}
    >
      <div className="flex items-center gap-2">
        <div className={`w-2 h-2 rounded-full ${isDevMode ? 'bg-amber-300' : 'bg-white/70'} animate-pulse`} />
        <span>{isDevMode ? 'Dev' : 'Prod'}</span>
      </div>
    </button>
  );
};

export default DevModeToggle;