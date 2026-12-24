import { useEffect, useState } from 'react';
import { WifiOff } from 'lucide-react';
import { useLanguage } from '../../i18n/LanguageContext';

// Ported from the prototype's PWAInstallButton.tsx (the install prompt itself is dropped:
// this ships as a native Android app).
function useOnlineStatus() {
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  return isOnline;
}

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();
  const { t } = useLanguage();

  if (isOnline) return null;

  return (
    <div className="fixed bottom-4 start-4 z-50 flex items-center gap-2 rounded-lg bg-[#2C2225] text-[#FFFEFD] px-3.5 py-2 text-xs font-medium shadow-lg border border-[#E8DCD6]">
      <WifiOff className="w-3.5 h-3.5 text-[#F5D3DC]" aria-hidden="true" />
      <span>{t('pwa.offline')}</span>
    </div>
  );
}
