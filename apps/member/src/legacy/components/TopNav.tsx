import { useState } from 'react';
import { Plus, Users } from 'lucide-react';
import { useLanguage } from '../../i18n/LanguageContext';

// Phase 0 port: membership (prototype's simulated card checkout) and owner revenue tabs removed;
// language picker, PWA install and Google sign-in removed. Task 1.1 replaces this with the
// five tab bottom navigation from docs/design.
export type AppTab = 'welcome' | 'calendar' | 'routines' | 'reminders';

interface TopNavProps {
  activeTab: AppTab;
  onSelectTab: (tab: AppTab) => void;
  onOpenNewAppointment: () => void;
}

export function TopNav({ activeTab, onSelectTab, onOpenNewAppointment }: TopNavProps) {
  const [iconFailed, setIconFailed] = useState(false);
  const { t } = useLanguage();

  const navItems: { id: AppTab; label: string; badge?: string }[] = [
    { id: 'welcome', label: t('welcome.step0Label') },
    { id: 'calendar', label: t('nav.calendar') },
    { id: 'routines', label: t('nav.routines') },
    { id: 'reminders', label: t('nav.reminders') },
  ];

  return (
    <header className="sticky top-0 z-30 bg-[#FFFEFD]/95 backdrop-blur-sm border-b border-[#E8DCD6]">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 h-16 flex items-center justify-between gap-3 sm:gap-6">
        {/* Zone 1: Brand icon + single-line wordmark */}
        <button
          type="button"
          onClick={() => onSelectTab('welcome')}
          className="inline-flex items-center gap-2.5 sm:gap-3 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#7C3A4E]"
        >
          {iconFailed ? (
            <span className="w-9 h-9 rounded-full bg-[#FBF0F2] border border-[#E8DCD6] flex items-center justify-center shrink-0">
              <Users className="w-4 h-4 text-[#7C3A4E]" aria-hidden="true" />
            </span>
          ) : (
            <img
              src="/images/poise_dew_realistic_emblem_1797142732939.jpg"
              alt="Poise and Dew portrait of three radiant women representing diverse skin tones and hair textures"
              referrerPolicy="no-referrer"
              onError={() => setIconFailed(true)}
              className="w-9 h-9 rounded-full object-cover border border-[#E8DCD6] shrink-0 bg-[#FDF9F6]"
            />
          )}
          <span className="font-serif text-xl sm:text-2xl font-semibold tracking-tight text-[#2C2225] whitespace-nowrap">
            Poise and Dew
          </span>
        </button>

        {/* Zone 2: Concise single-line navigation links */}
        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-6 text-sm font-medium"
        >
          {navItems.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`py-1 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer border-b-2 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#7C3A4E] ${
                  isActive
                    ? 'text-[#2C2225] border-[#7C3A4E]'
                    : 'text-[#6B585E] border-transparent hover:text-[#2C2225] hover:border-[#D9C7C0]'
                }`}
              >
                <span>{item.label}</span>
                {item.badge && (
                  <span className="text-[11px] font-mono font-semibold text-[#7C3A4E] bg-[#FBF0F2] border border-[#E2C8D0] px-1.5 py-0.5 rounded tabular-nums leading-none">
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: primary action */}
        <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onOpenNewAppointment}
            className="inline-flex items-center gap-1.5 px-3 sm:px-4 py-2.5 text-xs font-semibold text-white bg-[#7C3A4E] rounded-lg hover:bg-[#642C3D] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#7C3A4E]"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">{t('nav.newAppointment')}</span>
          </button>
        </div>
      </div>

      {/* Compact mobile navigation row */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden flex items-center gap-5 px-4 sm:px-6 pb-2.5 overflow-x-auto text-xs font-medium border-t border-[#F0E6E1] pt-2"
      >
        {navItems.map((item) => {
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              className={`inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 pb-0.5 border-b-2 cursor-pointer ${
                isActive ? 'text-[#2C2225] border-[#7C3A4E]' : 'text-[#6B585E] border-transparent'
              }`}
            >
              <span>{item.label}</span>
              {item.badge && (
                <span className="text-[10px] font-mono font-semibold text-[#7C3A4E] bg-[#FBF0F2] border border-[#E2C8D0] px-1 py-0.5 rounded tabular-nums leading-none">
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>
    </header>
  );
}
