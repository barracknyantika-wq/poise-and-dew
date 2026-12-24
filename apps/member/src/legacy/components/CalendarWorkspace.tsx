import { useEffect, useMemo, useState } from 'react';
import {
  Bell,
  Calendar as CalendarIcon,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  LogOut,
  Plus,
  Trash2,
} from 'lucide-react';
import {
  AGE_GROUP_OPTIONS,
  SKIN_TYPE_OPTIONS,
  formatDateKey,
  getEffectiveTimeOfDay,
  getHairTypeLabel,
  isProductScheduledOnDate,
} from '../../data/careCatalog';
import {
  BLUEPRINT_LIMITS,
  type BeautyAppointment,
  type DailyLog,
  type ProductCategory,
  type RoutineProduct,
  type ScalpFeeling,
  type SkinFeeling,
  type UserProfile,
} from '../../types/beauty';
import type { ActiveReminderItem } from '../../utils/reminders';
import { useLanguage } from '../../i18n/LanguageContext';
import type { TranslationKey } from '../../i18n/en';

interface CalendarWorkspaceProps {
  profile: UserProfile;
  products: RoutineProduct[];
  dailyLogs: Record<string, DailyLog>;
  appointments: BeautyAppointment[];
  selectedDateKey: string;
  onSelectDateKey: (dateKey: string) => void;
  onToggleProduct: (dateKey: string, productId: string) => Promise<void>;
  onUpdateDayCheckIn: (
    dateKey: string,
    patch: Partial<Pick<DailyLog, 'skinFeeling' | 'scalpFeeling' | 'dailyNote'>>,
  ) => Promise<void>;
  onUpdateAppointmentStatus: (
    appt: BeautyAppointment,
    status: 'completed' | 'cancelled',
  ) => Promise<void>;
  onDeleteAppointment: (appointmentId: string) => Promise<void>;
  onOpenNewAppointment: () => void;
  onOpenQuestionnaire: () => void;
  onOpenRoutines: () => void;
  onOpenReminders?: () => void;
  activeReminders?: ActiveReminderItem[];
  onDismissReminder?: (id: string) => void;
  onSignOut?: () => void;
  isDemoMode: boolean;
  onSignIn?: () => void;
}

const WEEKDAY_INDICES = [0, 1, 2, 3, 4, 5, 6] as const;
const CATEGORY_ORDER: ProductCategory[] = [
  'skincare-am',
  'spf',
  'skincare-pm',
  'waxing-shaving',
  'hair-treatment',
  'hair-moisturizing',
  'nail-treatment',
  'lymphatic-drainage',
  'massage-spa',
  'detox',
  'daily-cosmetics',
];

export function CalendarWorkspace({
  profile,
  products,
  dailyLogs,
  appointments,
  selectedDateKey,
  onSelectDateKey,
  onToggleProduct,
  onUpdateDayCheckIn,
  onUpdateAppointmentStatus,
  onDeleteAppointment,
  onOpenNewAppointment,
  onOpenQuestionnaire,
  onOpenRoutines,
  onOpenReminders,
  activeReminders = [],
  onDismissReminder,
  onSignOut,
  isDemoMode,
  onSignIn,
}: CalendarWorkspaceProps) {
  const { locale, t } = useLanguage();
  const todayKey = useMemo(() => formatDateKey(new Date()), []);
  const [viewDate, setViewDate] = useState(() => {
    const [y, m] = selectedDateKey.split('-').map(Number);
    return new Date(y, m - 1, 1);
  });
  const [calendarFilter, setCalendarFilter] = useState<
    'all' | 'skincare' | 'hair' | 'nails' | 'spa-detox' | 'appointments'
  >('all');
  const [showAllProductsForDay, setShowAllProductsForDay] = useState(false);

  const selectedLog = dailyLogs[selectedDateKey];
  const [noteDraft, setNoteDraft] = useState(selectedLog?.dailyNote ?? '');
  const [noteDirty, setNoteDirty] = useState(false);

  useEffect(() => {
    setNoteDraft(dailyLogs[selectedDateKey]?.dailyNote ?? '');
    setNoteDirty(false);
  }, [selectedDateKey, dailyLogs]);

  const year = viewDate.getFullYear();
  const month = viewDate.getMonth();
  const monthLabel = viewDate.toLocaleDateString(locale, { month: 'long', year: 'numeric' });

  const calendarCells = useMemo(() => {
    const firstDay = new Date(year, month, 1);
    const startOffset = firstDay.getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cells: { dateKey: string; dayNumber: number; inMonth: boolean }[] = [];

    const prevMonthLastDay = new Date(year, month, 0).getDate();
    for (let i = startOffset - 1; i >= 0; i--) {
      const dt = new Date(year, month - 1, prevMonthLastDay - i);
      cells.push({
        dateKey: formatDateKey(dt),
        dayNumber: dt.getDate(),
        inMonth: false,
      });
    }

    for (let day = 1; day <= daysInMonth; day++) {
      const dt = new Date(year, month, day);
      cells.push({
        dateKey: formatDateKey(dt),
        dayNumber: day,
        inMonth: true,
      });
    }

    const remainder = cells.length % 7;
    if (remainder !== 0) {
      const needed = 7 - remainder;
      for (let i = 1; i <= needed; i++) {
        const dt = new Date(year, month + 1, i);
        cells.push({
          dateKey: formatDateKey(dt),
          dayNumber: dt.getDate(),
          inMonth: false,
        });
      }
    }
    return cells;
  }, [year, month]);

  const appointmentsByDate = useMemo(() => {
    const map: Record<string, BeautyAppointment[]> = {};
    for (const appt of appointments) {
      if (!map[appt.dateKey]) map[appt.dateKey] = [];
      map[appt.dateKey].push(appt);
    }
    for (const key of Object.keys(map)) {
      map[key].sort((a, b) => a.time.localeCompare(b.time));
    }
    return map;
  }, [appointments]);

  const selectedDateObj = useMemo(() => {
    const [y, m, d] = selectedDateKey.split('-').map(Number);
    return new Date(y, m - 1, d);
  }, [selectedDateKey]);

  const selectedDateFormatted = selectedDateObj.toLocaleDateString(locale, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });

  const dayProducts = useMemo(() => {
    return products
      .filter((p) =>
        showAllProductsForDay ? p.active : isProductScheduledOnDate(p, selectedDateKey),
      )
      .sort((a, b) => a.stepOrder - b.stepOrder);
  }, [products, selectedDateKey, showAllProductsForDay]);

  const completedSet = useMemo(
    () => new Set(selectedLog?.completedProductIds ?? []),
    [selectedLog],
  );

  const selectedAppointments = appointmentsByDate[selectedDateKey] ?? [];
  const skinLabel =
    SKIN_TYPE_OPTIONS.find((s) => s.value === profile.skinType)?.label ?? profile.skinType;
  const hairLabel = getHairTypeLabel(profile.hairType);
  const ageLabel = AGE_GROUP_OPTIONS.find((a) => a.value === profile.ageGroup)?.label;

  return (
    <section className="max-w-[1440px] mx-auto px-6 lg:px-10 py-8 space-y-6">
      {/* Gentle Preview Banner */}
      {isDemoMode && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 px-5 py-4 bg-[#FBF0F2] border border-[#E8D5DB] rounded-xl">
          <p className="text-sm text-[#2C2225]">{t('cal.previewBanner')}</p>
          {onSignIn && (
            <button
              type="button"
              onClick={onSignIn}
              className="px-4 py-2.5 text-sm font-semibold text-white bg-[#7C3A4E] rounded-lg hover:bg-[#642C3D] transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[44px]"
            >
              {t('nav.signInGoogle')}
            </button>
          )}
        </div>
      )}

      {/* Calm Accessible Header Bar */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-5 border-b border-[#E8DCD6]">
        <div className="space-y-1.5">
          <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-[#2C2225] tracking-tight">
            {t('cal.title')}
          </h1>
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm text-[#6B585E]">
            <span>{t('cal.skinSuffix', { skin: skinLabel })}</span>
            <span aria-hidden="true">·</span>
            <span>{hairLabel}</span>
            {ageLabel && (
              <>
                <span aria-hidden="true">·</span>
                <span>{ageLabel}</span>
              </>
            )}
            <span aria-hidden="true">·</span>
            <span className="font-medium text-[#2C2225]">
              {t('cal.planSuffix', {
                plan:
                  profile.planTier === 'studio'
                    ? t('bill.memberLabel')
                    : profile.planTier === 'essential'
                      ? t('bill.unpaidLabel')
                      : t('plan.atelier.name'),
              })}
            </span>
            <button
              type="button"
              onClick={onOpenQuestionnaire}
              className="ms-1 text-[#7C3A4E] hover:underline font-semibold cursor-pointer"
            >
              {t('cal.updateProfile')}
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-sm">
          {onOpenReminders && (
            <button
              type="button"
              onClick={onOpenReminders}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium text-[#2C2225] bg-[#FFFEFD] border border-[#D9C7C0] rounded-lg hover:bg-[#F6EFE9] transition-colors cursor-pointer min-h-[44px]"
            >
              <Bell className="w-4 h-4 text-[#7C3A4E]" aria-hidden="true" />
              {t('cal.reminders')}
            </button>
          )}
          <button
            type="button"
            onClick={onOpenRoutines}
            className="px-4 py-2.5 text-sm font-medium text-[#2C2225] bg-[#FFFEFD] border border-[#D9C7C0] rounded-lg hover:bg-[#F6EFE9] transition-colors cursor-pointer min-h-[44px]"
          >
            {t('cal.manageRoutines')}
          </button>
          {!isDemoMode && onSignOut && (
            <button
              type="button"
              onClick={onSignOut}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-sm text-[#6B585E] hover:text-[#2C2225] transition-colors cursor-pointer min-h-[44px]"
            >
              <LogOut className="w-4 h-4" aria-hidden="true" />
              {t('cal.signOut')}
            </button>
          )}
        </div>
      </div>

      {/* Main Split Grid: Simple Accessible Calendar Left + Daily Care & Appointments Right */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-8 items-start">
        {/* Left: Monthly Calendar Grid (No numerical clutter) */}
        <div className="xl:col-span-8 bg-[#FFFEFD] border border-[#E8DCD6] rounded-xl overflow-hidden">
          {/* Calendar Controls */}
          <div className="px-5 py-4 border-b border-[#E8DCD6] bg-[#FBF6F3] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#2C2225] min-w-[185px]">
                {monthLabel}
              </h2>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  aria-label={t('cal.prevMonth')}
                  onClick={() => setViewDate(new Date(year, month - 1, 1))}
                  className="p-2.5 text-[#2C2225] hover:bg-[#F1E5DF] rounded-lg transition-colors cursor-pointer min-h-[44px] min-w-[44px] flex items-center justify-center"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const now = new Date();
                    setViewDate(new Date(now.getFullYear(), now.getMonth(), 1));
                    onSelectDateKey(formatDateKey(now));
                  }}
                  className="px-4 py-2 text-sm font-medium text-[#2C2225] bg-[#FFFEFD] border border-[#E8DCD6] hover:bg-[#F6EFE9] rounded-lg transition-colors cursor-pointer min-h-[44px]"
                >
                  {t('cal.today')}
                </button>
                <button
                  type="button"
                  aria-label={t('cal.nextMonth')}
                  onClick={() => setViewDate(new Date(year, month + 1, 1))}
                  className="p-2.5 text-[#2C2225] hover:bg-[#F1E5DF] rounded-lg transition-colors cursor-pointer min-h-[44px] min-w-[44px] flex items-center justify-center"
                >
                  <ChevronRight className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Clear Single-Line Segmented Filter */}
            <div className="flex flex-wrap items-center gap-1 p-1 bg-[#F1E5DF] rounded-lg self-start sm:self-auto">
              {(
                [
                  { id: 'all', label: t('cal.filterAll') },
                  { id: 'skincare', label: t('cal.filterSkincare') },
                  { id: 'hair', label: t('cal.filterHair') },
                  { id: 'nails', label: t('cal.filterNails') },
                  { id: 'spa-detox', label: t('cal.filterSpa') },
                  { id: 'appointments', label: t('cal.filterVisits') },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setCalendarFilter(opt.id)}
                  className={`px-3 py-2 text-xs sm:text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    calendarFilter === opt.id
                      ? 'bg-[#FFFEFD] text-[#2C2225] shadow-xs'
                      : 'text-[#6B585E] hover:text-[#2C2225]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Weekday Header */}
          <div className="grid grid-cols-7 border-b border-[#E8DCD6] bg-[#F6EFE9]">
            {WEEKDAY_INDICES.map((idx) => (
              <div
                key={idx}
                className="py-3 px-3 text-xs sm:text-sm font-semibold text-[#5C4B50] text-start"
              >
                <span className="hidden md:inline">{t(`day.long.${idx}` as TranslationKey)}</span>
                <span className="md:hidden">{t(`day.short.${idx}` as TranslationKey)}</span>
              </div>
            ))}
          </div>

          {/* Month Days Grid */}
          <div className="grid grid-cols-7 divide-x divide-y divide-[#EFE4DD]">
            {calendarCells.map((cell) => {
              const isSelected = cell.dateKey === selectedDateKey;
              const isToday = cell.dateKey === todayKey;
              const rawAppts = (appointmentsByDate[cell.dateKey] ?? []).filter(
                (a) => a.status !== 'cancelled',
              );
              const dayAppts =
                calendarFilter === 'hair'
                  ? rawAppts.filter((a) => a.category === 'haircare')
                  : calendarFilter === 'skincare'
                    ? rawAppts.filter(
                        (a) =>
                          a.category === 'facial-treatment' ||
                          a.category === 'skincare' ||
                          a.category === 'waxing-shaving' ||
                          a.category === 'dermatology',
                      )
                    : calendarFilter === 'nails'
                      ? rawAppts.filter((a) => a.category === 'nails-brows')
                      : calendarFilter === 'spa-detox'
                        ? rawAppts.filter(
                            (a) => a.category === 'massage-spa' || a.category === 'detox',
                          )
                        : rawAppts;

              const allScheduled = products.filter((p) =>
                isProductScheduledOnDate(p, cell.dateKey),
              );
              const scheduledForCell =
                calendarFilter === 'hair'
                  ? allScheduled.filter(
                      (p) => p.category === 'hair-treatment' || p.category === 'hair-moisturizing',
                    )
                  : calendarFilter === 'skincare'
                    ? allScheduled.filter(
                        (p) =>
                          p.category === 'skincare-am' ||
                          p.category === 'spf' ||
                          p.category === 'skincare-pm' ||
                          p.category === 'waxing-shaving' ||
                          p.category === 'daily-cosmetics',
                      )
                    : calendarFilter === 'nails'
                      ? allScheduled.filter((p) => p.category === 'nail-treatment')
                      : calendarFilter === 'spa-detox'
                        ? allScheduled.filter(
                            (p) =>
                              p.category === 'massage-spa' ||
                              p.category === 'detox' ||
                              p.category === 'lymphatic-drainage',
                          )
                        : allScheduled;

              const logForCell = dailyLogs[cell.dateKey];
              const completedCount = logForCell
                ? scheduledForCell.filter((p) => logForCell.completedProductIds.includes(p.id))
                    .length
                : 0;
              const allDone =
                scheduledForCell.length > 0 && completedCount === scheduledForCell.length;
              const someDone = completedCount > 0 && !allDone;

              const hairTreatmentsToday = allScheduled.filter(
                (p) => p.category === 'hair-treatment',
              );
              const hairMoistureToday = allScheduled.filter(
                (p) => p.category === 'hair-moisturizing',
              );
              const nailToday = allScheduled.filter((p) => p.category === 'nail-treatment');
              const spaDetoxToday = allScheduled.filter(
                (p) =>
                  p.category === 'massage-spa' ||
                  p.category === 'detox' ||
                  p.category === 'lymphatic-drainage',
              );
              const treatmentDone =
                hairTreatmentsToday.length > 0 &&
                Boolean(logForCell) &&
                hairTreatmentsToday.every((p) => logForCell!.completedProductIds.includes(p.id));
              const moistureDone =
                hairMoistureToday.length > 0 &&
                Boolean(logForCell) &&
                hairMoistureToday.some((p) => logForCell!.completedProductIds.includes(p.id));
              const nailDone =
                nailToday.length > 0 &&
                Boolean(logForCell) &&
                nailToday.every((p) => logForCell!.completedProductIds.includes(p.id));
              const spaDetoxDone =
                spaDetoxToday.length > 0 &&
                Boolean(logForCell) &&
                spaDetoxToday.every((p) => logForCell!.completedProductIds.includes(p.id));

              return (
                <button
                  key={cell.dateKey}
                  type="button"
                  onClick={() => onSelectDateKey(cell.dateKey)}
                  aria-label={`${cell.dateKey}${isToday ? ', Today' : ''}${
                    dayAppts.length > 0 ? `, ${dayAppts.map((a) => a.title).join(', ')}` : ''
                  }`}
                  className={`min-h-[104px] sm:min-h-[118px] p-2.5 sm:p-3 text-left flex flex-col justify-between transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-[#7C3A4E] ${
                    isSelected
                      ? 'bg-[#FBF0F2] ring-2 ring-inset ring-[#7C3A4E]/50'
                      : cell.inMonth
                        ? 'bg-[#FFFEFD] hover:bg-[#FDF7F4]'
                        : 'bg-[#F9F4F0] text-[#9A888E] hover:bg-[#F5EDE7]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1 w-full">
                    <span
                      className={`text-sm ${
                        isToday
                          ? 'inline-flex items-center justify-center w-7 h-7 rounded-full bg-[#7C3A4E] text-white font-semibold'
                          : cell.inMonth
                            ? 'text-[#2C2225] font-semibold'
                            : 'text-[#9A888E]'
                      }`}
                    >
                      {cell.dayNumber}
                    </span>

                    {/* Non-numeric routine status */}
                    {calendarFilter !== 'appointments' && cell.inMonth && (allDone || someDone) && (
                      <span
                        className={`inline-flex items-center gap-0.5 text-[11px] font-medium ${
                          allDone ? 'text-[#2E6F52]' : 'text-[#7C3A4E]'
                        }`}
                      >
                        {allDone && <Check className="w-3 h-3" aria-hidden="true" />}
                        <span className="hidden sm:inline">
                          {allDone ? t('cal.done') : t('cal.started')}
                        </span>
                      </span>
                    )}
                  </div>

                  {/* Clear text cues for treatments, moisturizing, nails, spa/detox & visits */}
                  <div className="mt-2 space-y-1 w-full">
                    {cell.inMonth &&
                      (calendarFilter === 'all' || calendarFilter === 'hair') &&
                      (hairTreatmentsToday.length > 0 || hairMoistureToday.length > 0) && (
                        <div className="text-[11px] leading-tight text-[#6B585E] truncate">
                          {hairTreatmentsToday.length > 0 && (
                            <span
                              className={
                                treatmentDone ? 'text-[#2E6F52] font-semibold' : 'text-[#5C4B50]'
                              }
                            >
                              {treatmentDone ? t('cal.treatmentDone') : t('cal.treatment')}
                            </span>
                          )}
                          {hairTreatmentsToday.length > 0 && hairMoistureToday.length > 0 && (
                            <span aria-hidden="true"> · </span>
                          )}
                          {hairMoistureToday.length > 0 && (
                            <span
                              className={
                                moistureDone ? 'text-[#2E6F52] font-semibold' : 'text-[#6B585E]'
                              }
                            >
                              {moistureDone ? t('cal.moisturizedDone') : t('cal.moisturize')}
                            </span>
                          )}
                        </div>
                      )}

                    {cell.inMonth &&
                      (calendarFilter === 'all' ||
                        calendarFilter === 'nails' ||
                        calendarFilter === 'spa-detox') &&
                      (nailToday.length > 0 || spaDetoxToday.length > 0) && (
                        <div className="text-[11px] leading-tight text-[#6B585E] truncate">
                          {(calendarFilter === 'all' || calendarFilter === 'nails') &&
                            nailToday.length > 0 && (
                              <span
                                className={
                                  nailDone ? 'text-[#2E6F52] font-semibold' : 'text-[#5C4B50]'
                                }
                              >
                                {nailDone ? t('cal.nailsDone') : t('cal.nails')}
                              </span>
                            )}
                          {calendarFilter === 'all' &&
                            nailToday.length > 0 &&
                            spaDetoxToday.length > 0 && <span aria-hidden="true"> · </span>}
                          {(calendarFilter === 'all' || calendarFilter === 'spa-detox') &&
                            spaDetoxToday.length > 0 && (
                              <span
                                className={
                                  spaDetoxDone ? 'text-[#2E6F52] font-semibold' : 'text-[#6B585E]'
                                }
                              >
                                {spaDetoxDone ? t('cal.detoxSpaDone') : t('cal.detoxSpa')}
                              </span>
                            )}
                        </div>
                      )}

                    {dayAppts.slice(0, 2).map((appt) => (
                      <div
                        key={appt.id}
                        className={`text-xs leading-snug truncate px-2 py-1 rounded-md ${
                          appt.status === 'completed'
                            ? 'bg-[#F3EBE6] text-[#6B585E] line-through'
                            : 'bg-[#F7E4E8] text-[#4E1E2D] font-medium'
                        }`}
                      >
                        {appt.title}
                      </div>
                    ))}
                    {dayAppts.length > 2 && (
                      <div className="text-xs text-[#6B585E] ps-1">{t('cal.moreVisits')}</div>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Right: Accessible Selected Day Panel */}
        <aside className="xl:col-span-4 bg-[#FFFEFD] border border-[#E8DCD6] rounded-xl p-6 space-y-6">
          <div className="flex items-start justify-between gap-3 pb-4 border-b border-[#EFE4DD]">
            <div>
              <p className="text-xs font-semibold text-[#7C3A4E]">{t('cal.selectedDay')}</p>
              <h2 className="font-serif text-2xl font-semibold text-[#2C2225] mt-0.5">
                {selectedDateFormatted}
              </h2>
            </div>
            <button
              type="button"
              onClick={onOpenNewAppointment}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-sm font-semibold text-[#2C2225] bg-[#FBF0F2] border border-[#E2C8D0] rounded-lg hover:bg-[#F5E1E6] transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[44px]"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              {t('cal.bookVisit')}
            </button>
          </div>

          {/* Due Reminders Queue (if any reminders are due now) */}
          {activeReminders.some((r) => r.isDueNow) && (
            <div className="p-4 bg-[#FBF0F2] border border-[#E8D5DB] rounded-lg space-y-3">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold text-[#7C3A4E] inline-flex items-center gap-1.5">
                  <Bell className="w-3.5 h-3.5" aria-hidden="true" />
                  {t('cal.dueReminders')}
                </p>
                {onOpenReminders && (
                  <button
                    type="button"
                    onClick={onOpenReminders}
                    className="text-xs font-medium text-[#7C3A4E] hover:underline cursor-pointer"
                  >
                    {t('cal.reminderSettings')}
                  </button>
                )}
              </div>
              <div className="space-y-2">
                {activeReminders
                  .filter((r) => r.isDueNow)
                  .slice(0, 3)
                  .map((rem) => (
                    <div
                      key={rem.id}
                      className="flex items-center justify-between gap-2 bg-[#FFFEFD] border border-[#E8DCD6] rounded-md px-3 py-2"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-[#2C2225] truncate">{rem.title}</p>
                        <p className="text-[11px] text-[#6B585E] truncate">
                          {rem.careLabel} · {rem.triggerLabel}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {rem.kind === 'routine' && rem.productId ? (
                          <button
                            type="button"
                            onClick={() => void onToggleProduct(rem.dateKey, rem.productId!)}
                            className="text-xs font-semibold text-[#2E6F52] hover:underline cursor-pointer px-1.5 py-1"
                          >
                            {t('cal.done')}
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => onSelectDateKey(rem.dateKey)}
                            className="text-xs font-semibold text-[#7C3A4E] hover:underline cursor-pointer px-1.5 py-1"
                          >
                            {t('cal.view')}
                          </button>
                        )}
                        {onDismissReminder && (
                          <button
                            type="button"
                            onClick={() => onDismissReminder(rem.id)}
                            className="text-xs text-[#6B585E] hover:text-[#2C2225] cursor-pointer px-1 py-1"
                          >
                            {t('cal.dismiss')}
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
              </div>
            </div>
          )}

          {/* Skin & Hair Daily Comfort Check-In */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="skin-feeling"
                className="block text-xs font-semibold text-[#5C4B50] mb-1.5"
              >
                {t('cal.skinComfort')}
              </label>
              <select
                id="skin-feeling"
                value={selectedLog?.skinFeeling ?? 'balanced'}
                onChange={(e) =>
                  void onUpdateDayCheckIn(selectedDateKey, {
                    skinFeeling: e.target.value as SkinFeeling,
                  })
                }
                className="w-full px-3 py-2.5 text-sm font-medium text-[#2C2225] bg-[#F9F4F0] border border-[#E8DCD6] rounded-lg focus:outline-none focus:border-[#7C3A4E] min-h-[44px]"
              >
                <option value="balanced">{t('cal.skinBalanced')}</option>
                <option value="calm">{t('cal.skinCalm')}</option>
                <option value="dry">{t('cal.skinDry')}</option>
                <option value="oily">{t('cal.skinOily')}</option>
                <option value="sensitive">{t('cal.skinSensitive')}</option>
                <option value="breakout">{t('cal.skinBreakout')}</option>
              </select>
            </div>
            <div>
              <label
                htmlFor="scalp-feeling"
                className="block text-xs font-semibold text-[#5C4B50] mb-1.5"
              >
                {t('cal.hairScalp')}
              </label>
              <select
                id="scalp-feeling"
                value={selectedLog?.scalpFeeling ?? 'clean'}
                onChange={(e) =>
                  void onUpdateDayCheckIn(selectedDateKey, {
                    scalpFeeling: e.target.value as ScalpFeeling,
                  })
                }
                className="w-full px-3 py-2.5 text-sm font-medium text-[#2C2225] bg-[#F9F4F0] border border-[#E8DCD6] rounded-lg focus:outline-none focus:border-[#7C3A4E] min-h-[44px]"
              >
                <option value="clean">{t('cal.scalpClean')}</option>
                <option value="hydrated">{t('cal.scalpHydrated')}</option>
                <option value="needs-moisture">{t('cal.scalpNeedsMoisture')}</option>
                <option value="dry">{t('cal.scalpDry')}</option>
                <option value="oily">{t('cal.scalpOily')}</option>
                <option value="buildup">{t('cal.scalpBuildup')}</option>
                <option value="itchy">{t('cal.scalpItchy')}</option>
              </select>
            </div>
          </div>

          {/* Daily Routines, Hair Treatments, Moisturizing & Cosmetics Checklist */}
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-base font-semibold text-[#2C2225]">{t('cal.todaySteps')}</h3>
              <div className="flex items-center gap-3 text-xs font-medium">
                <button
                  type="button"
                  onClick={() => setShowAllProductsForDay((prev) => !prev)}
                  className="text-[#6B585E] hover:text-[#2C2225] underline underline-offset-2 cursor-pointer"
                >
                  {showAllProductsForDay ? t('cal.scheduledOnly') : t('cal.showAll')}
                </button>
                <button
                  type="button"
                  onClick={onOpenRoutines}
                  className="text-[#7C3A4E] hover:underline cursor-pointer"
                >
                  {t('cal.editList')}
                </button>
              </div>
            </div>

            {dayProducts.length === 0 ? (
              <div className="p-5 bg-[#F9F4F0] border border-[#E8DCD6] rounded-lg text-center space-y-3">
                <p className="text-sm text-[#5C4B50]">{t('cal.noSteps')}</p>
                <div className="flex flex-wrap items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={onOpenRoutines}
                    className="text-sm font-semibold text-[#7C3A4E] hover:underline cursor-pointer"
                  >
                    {t('cal.addOrEdit')}
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                {CATEGORY_ORDER.map((cat) => {
                  const items = dayProducts.filter((p) => p.category === cat);
                  if (items.length === 0) return null;
                  return (
                    <div key={cat} className="space-y-1.5">
                      <p className="text-xs font-semibold text-[#6B585E]">
                        {t(`cat.${cat}` as TranslationKey)}
                      </p>
                      <div className="divide-y divide-[#EFE4DD] border border-[#E8DCD6] rounded-lg overflow-hidden">
                        {items.map((item) => {
                          const checked = completedSet.has(item.id);
                          return (
                            <button
                              key={item.id}
                              type="button"
                              onClick={() => void onToggleProduct(selectedDateKey, item.id)}
                              className={`w-full px-3.5 py-3 flex items-start gap-3 text-start transition-colors cursor-pointer min-h-[48px] ${
                                checked ? 'bg-[#F6EFE9]' : 'bg-[#FFFEFD] hover:bg-[#FDF7F4]'
                              }`}
                            >
                              <span
                                aria-hidden="true"
                                className={`mt-0.5 w-5 h-5 rounded flex items-center justify-center shrink-0 border transition-colors ${
                                  checked
                                    ? 'bg-[#2E6F52] border-[#2E6F52] text-white'
                                    : 'border-[#C9B7B0] bg-white'
                                }`}
                              >
                                {checked && <Check className="w-3.5 h-3.5" />}
                              </span>
                              <span className="min-w-0 flex-1">
                                <span
                                  className={`block text-sm font-medium leading-snug ${
                                    checked ? 'line-through text-[#8C7A80]' : 'text-[#2C2225]'
                                  }`}
                                >
                                  {item.name}
                                </span>
                                <span className="block text-xs text-[#6B585E] mt-0.5 truncate">
                                  {t(`time.${getEffectiveTimeOfDay(item)}` as TranslationKey)}
                                  {item.brand ? ` · ${item.brand}` : ''}
                                  {` · ${t(`cadence.${item.cadence}` as TranslationKey)}`}
                                  {item.daysOfWeek.length > 0 &&
                                    ` (${item.daysOfWeek
                                      .map((d) => t(`day.short.${d}` as TranslationKey))
                                      .join(', ')})`}
                                </span>
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Appointments on Selected Date */}
          <div className="space-y-3 pt-3 border-t border-[#EFE4DD]">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-[#2C2225]">{t('cal.scheduledVisits')}</h3>
            </div>

            {selectedAppointments.length === 0 ? (
              <div className="p-4 bg-[#F9F4F0] border border-[#E8DCD6] rounded-lg flex items-center justify-between gap-3">
                <span className="text-sm text-[#5C4B50]">{t('cal.noVisits')}</span>
                <button
                  type="button"
                  onClick={onOpenNewAppointment}
                  className="text-sm font-semibold text-[#7C3A4E] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {t('cal.addVisit')}
                </button>
              </div>
            ) : (
              <div className="space-y-2.5">
                {selectedAppointments.map((appt) => (
                  <div
                    key={appt.id}
                    className="p-4 border border-[#E8DCD6] rounded-lg space-y-2 bg-[#FFFEFD]"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p
                          className={`text-sm font-semibold ${
                            appt.status === 'cancelled'
                              ? 'line-through text-[#8C7A80]'
                              : 'text-[#2C2225]'
                          }`}
                        >
                          {appt.title}
                        </p>
                        <p className="text-xs text-[#6B585E] mt-0.5">
                          <span>{appt.time}</span>
                          <span aria-hidden="true"> · </span>
                          <span>{t(`apptCat.${appt.category}` as TranslationKey)}</span>
                          {appt.price > 0 && (
                            <>
                              <span aria-hidden="true"> · </span>
                              <span>${appt.price}</span>
                            </>
                          )}
                        </p>
                      </div>
                      <span
                        className={`text-xs font-semibold capitalize ${
                          appt.status === 'completed'
                            ? 'text-[#2E6F52]'
                            : appt.status === 'cancelled'
                              ? 'text-[#8C7A80]'
                              : 'text-[#7C3A4E]'
                        }`}
                      >
                        {appt.status}
                      </span>
                    </div>

                    {(appt.provider || appt.location) && (
                      <p className="text-xs text-[#5C4B50] flex items-center gap-1.5">
                        <CalendarIcon
                          className="w-3.5 h-3.5 text-[#8C7A80] shrink-0"
                          aria-hidden="true"
                        />
                        <span className="truncate">
                          {[appt.provider, appt.location].filter(Boolean).join(' · ')}
                        </span>
                      </p>
                    )}

                    {appt.notes && (
                      <p className="text-xs text-[#6B585E] leading-relaxed">{appt.notes}</p>
                    )}

                    <div className="flex items-center justify-between pt-2 border-t border-[#EFE4DD] text-xs">
                      <div className="flex items-center gap-4">
                        {appt.status === 'scheduled' && (
                          <>
                            <button
                              type="button"
                              onClick={() => void onUpdateAppointmentStatus(appt, 'completed')}
                              className="text-[#2E6F52] font-semibold hover:underline cursor-pointer py-1"
                            >
                              {t('cal.markComplete')}
                            </button>
                            <button
                              type="button"
                              onClick={() => void onUpdateAppointmentStatus(appt, 'cancelled')}
                              className="text-[#6B585E] hover:text-[#2C2225] cursor-pointer py-1"
                            >
                              {t('cal.cancel')}
                            </button>
                          </>
                        )}
                        {appt.status !== 'scheduled' && (
                          <span className="inline-flex items-center gap-1 text-[#8C7A80]">
                            <Clock className="w-3 h-3" aria-hidden="true" />
                            {t('cal.archived')}
                          </span>
                        )}
                      </div>
                      <button
                        type="button"
                        aria-label={`Delete ${appt.title}`}
                        onClick={() => void onDeleteAppointment(appt.id)}
                        className="p-2 text-[#8C7A80] hover:text-red-700 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Daily Skin / Hair / Health Note */}
          <div className="space-y-2 pt-3 border-t border-[#EFE4DD]">
            <label htmlFor="daily-note" className="block text-sm font-semibold text-[#2C2225]">
              {t('cal.dailyNotesTitle')}
            </label>
            <textarea
              id="daily-note"
              rows={2}
              maxLength={BLUEPRINT_LIMITS.DAILY_NOTE_MAX}
              value={noteDraft}
              onChange={(e) => {
                setNoteDraft(e.target.value);
                setNoteDirty(true);
              }}
              placeholder={t('cal.dailyNotesPh')}
              className="w-full px-3.5 py-2.5 text-sm border border-[#E8DCD6] bg-[#F9F4F0] rounded-lg focus:outline-none focus:border-[#7C3A4E]"
            />
            {noteDirty && (
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => {
                    void onUpdateDayCheckIn(selectedDateKey, {
                      dailyNote: noteDraft.slice(0, BLUEPRINT_LIMITS.DAILY_NOTE_MAX),
                    });
                    setNoteDirty(false);
                  }}
                  className="px-4 py-2 text-sm font-semibold text-white bg-[#7C3A4E] rounded-lg hover:bg-[#642C3D] transition-colors cursor-pointer"
                >
                  {t('cal.saveNote')}
                </button>
              </div>
            )}
          </div>
        </aside>
      </div>
    </section>
  );
}
