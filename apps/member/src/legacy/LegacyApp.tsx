// LEGACY (unrouted since task 1.1). Ported from prototype/src/App.tsx for Phase 0 and kept
// for reference until the matching Phase 3 task replaces each part; then delete this folder.
// Ported from prototype/src/App.tsx for Phase 0.
// Firebase Auth and Firestore are removed: every handler now runs the prototype's own
// local "guest" branch, so data lives in memory (plus the prototype's localStorage keys)
// until Supabase arrives in tasks 1.3 and 1.4. What each removed Firebase call did is
// recorded in docs/firebase-removal-notes.md.
// Out of scope and not ported: community, trivia, membership checkout, owner revenue.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Bell, Check, X } from 'lucide-react';
import { AppointmentModal } from './components/AppointmentModal';
import { CalendarWorkspace } from './components/CalendarWorkspace';
import { ErrorBoundary } from '../app/ErrorBoundary';
import { OfflineIndicator } from './components/OfflineIndicator';
import { RemindersView } from './components/RemindersView';
import { RoutinesVanityView } from './components/RoutinesVanityView';
import {
  DEFAULT_WELCOME_INTAKE,
  NAIL_TYPE_OPTIONS,
  SubscriberWelcomeIntake,
  TREATMENT_FREQUENCY_OPTIONS,
  type NailType,
  type TreatmentFrequency,
  type WelcomeIntakeData,
} from './components/SubscriberWelcomeIntake';
import { TopNav, type AppTab } from './components/TopNav';
import { formatDateKey, getDemoSeedAppointments, getEffectiveTimeOfDay } from '../data/careCatalog';
import { LanguageProvider, useLanguage } from '../i18n/LanguageContext';
import {
  BLUEPRINT_LIMITS,
  DEFAULT_REMINDER_PREFERENCES,
  type AppointmentCategory,
  type BeautyAppointment,
  type DailyLog,
  type HairPorosity,
  type HairType,
  type ReminderPreferences,
  type RoutineProduct,
  type ScalpType,
  type UserProfile,
} from '../types/beauty';
import { computeActiveReminders, filterCustomReminderProducts } from '../utils/reminders';

const LOCAL_OWNER_ID = 'demo';

function createInitialDemoState(today: Date): {
  profile: UserProfile;
  products: RoutineProduct[];
  appointments: BeautyAppointment[];
  dailyLogs: Record<string, DailyLog>;
} {
  const appointments: BeautyAppointment[] = getDemoSeedAppointments(today).map((a, i) => ({
    ...a,
    id: `demo_appt_${i + 1}`,
    ownerId: LOCAL_OWNER_ID,
    reminderEnabled: a.reminderEnabled ?? true,
    reminderMinutesBefore: a.reminderMinutesBefore ?? 60,
  }));

  const todayKey = formatDateKey(today);
  const dailyLogs: Record<string, DailyLog> = {
    [todayKey]: {
      ownerId: LOCAL_OWNER_ID,
      dateKey: todayKey,
      completedProductIds: [],
      amCompleted: false,
      pmCompleted: false,
      hairCompleted: false,
      cosmeticsCompleted: false,
      skinFeeling: 'balanced',
      scalpFeeling: 'clean',
      dailyNote: '',
    },
  };

  const profile: UserProfile = {
    uid: LOCAL_OWNER_ID,
    displayName: 'Guest Preview',
    email: '',
    ageGroup: '30-44',
    medicalHistory: [],
    skinType: 'combination',
    hairType: '3b',
    hairPorosity: 'medium',
    scalpType: 'balanced',
    skinConcerns: ['Dehydration & Dullness'],
    hairConcerns: ['Curl / Coil Definition & Hold'],
    goals: ['Consistent morning & night skincare habit'],
    routineBudget: 'balanced',
    preferOrganic: false,
    reminderPreferences: DEFAULT_REMINDER_PREFERENCES,
    questionnaireCompleted: false,
    planTier: 'essential',
    billingCycle: 'monthly',
  };

  return { profile, products: [], appointments, dailyLogs };
}

function makeClientId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now()}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

function readStoredIntake(): WelcomeIntakeData {
  try {
    const raw = window.localStorage.getItem('poise_dew_welcome_intake');
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<WelcomeIntakeData>;
      return {
        ...DEFAULT_WELCOME_INTAKE,
        displayName: typeof parsed.displayName === 'string' ? parsed.displayName : '',
        skinType: parsed.skinType || 'combination',
        hairType: (parsed.hairType as HairType) || '3b',
        hairPorosity: (parsed.hairPorosity as HairPorosity) || 'medium',
        scalpType: (parsed.scalpType as ScalpType) || 'balanced',
        nailType: (parsed.nailType as NailType) || 'strong',
        hairFrequency: (parsed.hairFrequency as TreatmentFrequency) || 'weekly',
        nailFrequency: (parsed.nailFrequency as TreatmentFrequency) || 'weekly',
        conditions: Array.isArray(parsed.conditions) ? parsed.conditions.slice(0, 12) : [],
        conditionNote:
          typeof parsed.conditionNote === 'string' ? parsed.conditionNote.slice(0, 80) : '',
        goals: Array.isArray(parsed.goals) ? parsed.goals.slice(0, 10) : [],
        completed: Boolean(parsed.completed),
      };
    }
  } catch {
    // Ignore storage access errors
  }
  return DEFAULT_WELCOME_INTAKE;
}

function PoiseAndDewApp() {
  const { t } = useLanguage();
  const today = useMemo(() => new Date(), []);
  const demoInitial = useMemo(() => createInitialDemoState(today), [today]);

  const [activeTab, setActiveTab] = useState<AppTab>('welcome');
  const [selectedDateKey, setSelectedDateKey] = useState(() => formatDateKey(today));
  const [showAppointmentModal, setShowAppointmentModal] = useState(false);
  const [appointmentPreset, setAppointmentPreset] = useState<{
    title?: string;
    category?: AppointmentCategory;
  } | null>(null);
  const [showCareProfileModal, setShowCareProfileModal] = useState(false);

  const [profile, setProfile] = useState<UserProfile>(demoInitial.profile);
  const [products, setProducts] = useState<RoutineProduct[]>(demoInitial.products);
  const [dailyLogs, setDailyLogs] = useState<Record<string, DailyLog>>(demoInitial.dailyLogs);
  const [appointments, setAppointments] = useState<BeautyAppointment[]>(demoInitial.appointments);
  const [welcomeIntake, setWelcomeIntake] = useState<WelcomeIntakeData>(readStoredIntake);

  // Live reminder clock & dismissals
  const [now, setNow] = useState(() => new Date());
  const todayStorageKey = `poise_dew_dismissed_${formatDateKey(today)}`;
  const [dismissedReminderIds, setDismissedReminderIds] = useState<string[]>(() => {
    try {
      const raw = window.localStorage.getItem(todayStorageKey);
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });
  const [previewBanner, setPreviewBanner] = useState<string | null>(null);
  const notifiedIdsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  async function handleSaveWelcomeIntake(data: WelcomeIntakeData) {
    const cleanGoals = data.goals
      .map((g) => g.trim().slice(0, 80))
      .filter(Boolean)
      .slice(0, BLUEPRINT_LIMITS.CONCERNS_MAX);
    const cleanName = data.displayName.trim().slice(0, BLUEPRINT_LIMITS.DISPLAY_NAME_MAX);
    const cleanConditionNote = data.conditionNote.trim().slice(0, 80);
    const cleanConditions = data.conditions
      .map((c) => c.trim().slice(0, 80))
      .filter(Boolean)
      .slice(0, BLUEPRINT_LIMITS.MEDICAL_HISTORY_MAX);

    const cleanIntake: WelcomeIntakeData = {
      displayName: cleanName,
      skinType: data.skinType,
      hairType: data.hairType,
      hairPorosity: data.hairPorosity,
      scalpType: data.scalpType,
      nailType: data.nailType,
      hairFrequency: data.hairFrequency,
      nailFrequency: data.nailFrequency,
      conditions: cleanConditions,
      conditionNote: cleanConditionNote,
      goals: cleanGoals,
      completed: Boolean(data.completed),
    };

    const nailLabel =
      NAIL_TYPE_OPTIONS.find((n) => n.value === cleanIntake.nailType)?.canonical ||
      'Natural & Strong Nails';
    const hairFreqLabel =
      TREATMENT_FREQUENCY_OPTIONS.find((f) => f.value === cleanIntake.hairFrequency)?.canonical ||
      'Once a week';
    const nailFreqLabel =
      TREATMENT_FREQUENCY_OPTIONS.find((f) => f.value === cleanIntake.nailFrequency)?.canonical ||
      'Once a week';

    const safeMedicalHistory = [
      ...cleanConditions,
      ...(cleanConditionNote ? [`Note: ${cleanConditionNote}`.slice(0, 80)] : []),
    ].slice(0, BLUEPRINT_LIMITS.MEDICAL_HISTORY_MAX);

    const safeHairConcerns = [
      `Nail Type: ${nailLabel}`.slice(0, 80),
      `Hair Care Freq: ${hairFreqLabel}`.slice(0, 80),
      `Nail Care Freq: ${nailFreqLabel}`.slice(0, 80),
    ].slice(0, BLUEPRINT_LIMITS.HAIR_CONCERNS_MAX);

    setWelcomeIntake(cleanIntake);
    try {
      window.localStorage.setItem('poise_dew_welcome_intake', JSON.stringify(cleanIntake));
    } catch {
      // Ignore storage access errors
    }

    setProfile((prev) => ({
      ...prev,
      displayName: cleanName || prev.displayName,
      skinType: cleanIntake.skinType,
      hairType: cleanIntake.hairType,
      hairPorosity: cleanIntake.hairPorosity,
      scalpType: cleanIntake.scalpType,
      medicalHistory: safeMedicalHistory,
      hairConcerns: safeHairConcerns,
      goals: cleanGoals.length > 0 ? cleanGoals : prev.goals,
      questionnaireCompleted: cleanIntake.completed || prev.questionnaireCompleted,
    }));
  }

  async function handleToggleProduct(dateKey: string, productId: string) {
    const existingLog = dailyLogs[dateKey];
    const currentIds = existingLog?.completedProductIds ?? [];
    const exists = currentIds.includes(productId);
    const nextIds = (
      exists ? currentIds.filter((id) => id !== productId) : [...currentIds, productId]
    ).slice(0, BLUEPRINT_LIMITS.COMPLETED_IDS_MAX);

    const byId = new Map(products.map((p) => [p.id, p]));
    const amCompleted = products
      .filter((p) => p.active && (p.category === 'skincare-am' || p.category === 'spf'))
      .some((p) => nextIds.includes(p.id));
    const pmCompleted = products
      .filter((p) => p.active && p.category === 'skincare-pm')
      .some((p) => nextIds.includes(p.id));
    const hairCompleted = nextIds.some((id) => {
      const cat = byId.get(id)?.category;
      return cat === 'hair-treatment' || cat === 'hair-moisturizing';
    });
    const cosmeticsCompleted = nextIds.some((id) => byId.get(id)?.category === 'daily-cosmetics');

    setDailyLogs((prev) => ({
      ...prev,
      [dateKey]: {
        ownerId: LOCAL_OWNER_ID,
        dateKey,
        completedProductIds: nextIds,
        amCompleted,
        pmCompleted,
        hairCompleted,
        cosmeticsCompleted,
        skinFeeling: existingLog?.skinFeeling ?? 'balanced',
        scalpFeeling: existingLog?.scalpFeeling ?? 'clean',
        dailyNote: existingLog?.dailyNote ?? '',
      },
    }));
  }

  async function handleUpdateDayCheckIn(
    dateKey: string,
    patch: Partial<Pick<DailyLog, 'skinFeeling' | 'scalpFeeling' | 'dailyNote'>>,
  ) {
    const existingLog = dailyLogs[dateKey];
    const safeNote =
      patch.dailyNote !== undefined
        ? patch.dailyNote.slice(0, BLUEPRINT_LIMITS.DAILY_NOTE_MAX)
        : (existingLog?.dailyNote ?? '');

    setDailyLogs((prev) => ({
      ...prev,
      [dateKey]: {
        ownerId: LOCAL_OWNER_ID,
        dateKey,
        completedProductIds: existingLog?.completedProductIds ?? [],
        amCompleted: existingLog?.amCompleted ?? false,
        pmCompleted: existingLog?.pmCompleted ?? false,
        hairCompleted: existingLog?.hairCompleted ?? false,
        cosmeticsCompleted: existingLog?.cosmeticsCompleted ?? false,
        skinFeeling: patch.skinFeeling ?? existingLog?.skinFeeling ?? 'balanced',
        scalpFeeling: patch.scalpFeeling ?? existingLog?.scalpFeeling ?? 'clean',
        dailyNote: safeNote,
      },
    }));
  }

  async function handleAddAppointment(
    draft: Omit<BeautyAppointment, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
  ) {
    const reminderEnabled = draft.reminderEnabled ?? true;
    const reminderMinutesBefore =
      draft.reminderMinutesBefore ?? profile.reminderPreferences?.appointmentLeadMinutes ?? 60;

    setAppointments((prev) => [
      ...prev,
      {
        ...draft,
        reminderEnabled,
        reminderMinutesBefore,
        id: makeClientId('demo_appt'),
        ownerId: LOCAL_OWNER_ID,
      },
    ]);
    setSelectedDateKey(draft.dateKey);
  }

  async function handleUpdateAppointmentStatus(
    appt: BeautyAppointment,
    status: 'completed' | 'cancelled',
  ) {
    setAppointments((prev) => prev.map((a) => (a.id === appt.id ? { ...a, status } : a)));
  }

  async function handleDeleteAppointment(appointmentId: string) {
    setAppointments((prev) => prev.filter((a) => a.id !== appointmentId));
  }

  async function handleAddProduct(
    draft: Omit<RoutineProduct, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
  ) {
    setProducts((prev) => [
      ...prev,
      {
        ...draft,
        timeOfDay: draft.timeOfDay ?? getEffectiveTimeOfDay(draft),
        isOrganic: Boolean(draft.isOrganic),
        reminderEnabled: draft.reminderEnabled ?? true,
        reminderTime: draft.reminderTime ?? '',
        id: makeClientId('user_demo_prod'),
        ownerId: LOCAL_OWNER_ID,
      },
    ]);
  }

  async function handleUpdateProduct(
    productId: string,
    patch: Omit<
      RoutineProduct,
      'id' | 'ownerId' | 'createdAt' | 'updatedAt' | 'stepOrder' | 'active'
    >,
  ) {
    const cleanPatch = {
      name: patch.name.slice(0, BLUEPRINT_LIMITS.PRODUCT_NAME_MAX),
      brand: patch.brand.slice(0, BLUEPRINT_LIMITS.BRAND_MAX),
      category: patch.category,
      timeOfDay: patch.timeOfDay ?? getEffectiveTimeOfDay(patch),
      cadence: patch.cadence,
      daysOfWeek: patch.daysOfWeek.slice(0, 7),
      notes: patch.notes.slice(0, BLUEPRINT_LIMITS.PRODUCT_NOTES_MAX),
      isOrganic: Boolean(patch.isOrganic),
      reminderEnabled: patch.reminderEnabled ?? true,
      reminderTime: patch.reminderTime ?? '',
    };
    setProducts((prev) => prev.map((p) => (p.id === productId ? { ...p, ...cleanPatch } : p)));
  }

  async function handleToggleProductActive(product: RoutineProduct) {
    setProducts((prev) => prev.map((p) => (p.id === product.id ? { ...p, active: !p.active } : p)));
  }

  async function handleToggleProductReminder(product: RoutineProduct, enabled: boolean) {
    setProducts((prev) =>
      prev.map((p) => (p.id === product.id ? { ...p, reminderEnabled: enabled } : p)),
    );
  }

  async function handleSaveReminderPreferences(prefs: ReminderPreferences) {
    const cleanPrefs: ReminderPreferences = {
      enabled: Boolean(prefs.enabled),
      browserPushEnabled: Boolean(prefs.browserPushEnabled),
      skincareTime: prefs.skincareTime,
      hairTime: prefs.hairTime,
      nailTime: prefs.nailTime,
      massageSpaTime: prefs.massageSpaTime,
      detoxTime: prefs.detoxTime,
      appointmentLeadMinutes: prefs.appointmentLeadMinutes,
    };
    setProfile((prev) => ({ ...prev, reminderPreferences: cleanPrefs }));
  }

  async function handleDeleteProduct(productId: string) {
    setProducts((prev) => prev.filter((p) => p.id !== productId));
  }

  const customProducts = useMemo(() => filterCustomReminderProducts(products), [products]);

  // Live care reminders (computed in the open app only; server reminders arrive in task 4.1)
  const activeReminders = useMemo(
    () =>
      computeActiveReminders({
        products: customProducts,
        appointments,
        dailyLogs,
        preferences: profile.reminderPreferences,
        now,
      }).filter((r) => !dismissedReminderIds.includes(r.id)),
    [
      customProducts,
      appointments,
      dailyLogs,
      profile.reminderPreferences,
      now,
      dismissedReminderIds,
    ],
  );

  const dueReminders = useMemo(() => activeReminders.filter((r) => r.isDueNow), [activeReminders]);

  useEffect(() => {
    const prefs = profile.reminderPreferences;
    if (!prefs?.enabled || !prefs.browserPushEnabled) return;
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    if (window.Notification.permission !== 'granted') return;

    dueReminders.forEach((rem) => {
      if (notifiedIdsRef.current.has(rem.id)) return;
      notifiedIdsRef.current.add(rem.id);
      try {
        new window.Notification(`Poise and Dew · ${rem.careLabel}`, {
          body: `${rem.title} (${rem.triggerLabel})`,
          icon: '/images/poise_dew_realistic_emblem_1797142732939.jpg',
        });
      } catch {
        // Ignore browser notification restrictions inside embedded frames
      }
    });
  }, [dueReminders, profile.reminderPreferences]);

  function handleDismissReminder(id: string) {
    setDismissedReminderIds((prev) => {
      if (prev.includes(id)) return prev;
      const next = [...prev, id];
      try {
        window.localStorage.setItem(todayStorageKey, JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  }

  function handleSendTestNotification() {
    const message = t('banner.testMessage');
    setPreviewBanner(message);
    if (
      typeof window !== 'undefined' &&
      'Notification' in window &&
      window.Notification.permission === 'granted'
    ) {
      try {
        new window.Notification('Poise and Dew Reminder', {
          body: message,
          icon: '/images/poise_dew_realistic_emblem_1797142732939.jpg',
        });
      } catch {
        // Ignore embedded frame errors
      }
    }
  }

  function openNewAppointment() {
    setAppointmentPreset(null);
    setShowAppointmentModal(true);
  }

  const intakeForEditor: WelcomeIntakeData = {
    ...welcomeIntake,
    displayName:
      welcomeIntake.displayName ||
      (profile.displayName !== 'Guest Preview' ? profile.displayName : ''),
    skinType: welcomeIntake.skinType || profile.skinType,
    hairType: welcomeIntake.hairType || profile.hairType,
    hairPorosity: welcomeIntake.hairPorosity || profile.hairPorosity,
    scalpType: welcomeIntake.scalpType || profile.scalpType,
    goals: welcomeIntake.goals.length > 0 ? welcomeIntake.goals : profile.goals,
  };

  const topDueReminder = dueReminders[0];

  return (
    <div className="min-h-screen flex flex-col bg-[#FDF9F6] text-[#2C2225]">
      <TopNav
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        onOpenNewAppointment={openNewAppointment}
      />

      {(previewBanner || topDueReminder) && (
        <div className="max-w-[1440px] mx-auto w-full px-6 lg:px-10 pt-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3 bg-[#FBF0F2] border border-[#E8D5DB] rounded-xl text-sm">
            <div className="flex items-start sm:items-center gap-2.5 min-w-0">
              <Bell className="w-4 h-4 text-[#7C3A4E] shrink-0 mt-0.5 sm:mt-0" aria-hidden="true" />
              <div className="min-w-0">
                {previewBanner ? (
                  <p className="text-[#2C2225] font-medium">{previewBanner}</p>
                ) : (
                  topDueReminder && (
                    <p className="text-[#2C2225]">
                      <span className="font-semibold text-[#7C3A4E]">
                        {topDueReminder.careLabel}:
                      </span>{' '}
                      <span className="font-medium">{topDueReminder.title}</span>{' '}
                      <span className="text-[#6B585E]">
                        ({topDueReminder.triggerLabel})
                        {dueReminders.length > 1
                          ? ` · ${
                              dueReminders.length - 1 === 1
                                ? t('banner.moreReminder', { count: 1 })
                                : t('banner.moreReminders', { count: dueReminders.length - 1 })
                            }`
                          : ''}
                      </span>
                    </p>
                  )
                )}
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {!previewBanner && topDueReminder?.kind === 'routine' && topDueReminder.productId && (
                <button
                  type="button"
                  onClick={() =>
                    void handleToggleProduct(topDueReminder.dateKey, topDueReminder.productId!)
                  }
                  className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-white bg-[#2E6F52] rounded-lg hover:bg-[#245941] transition-colors cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" aria-hidden="true" />
                  {t('banner.markDone')}
                </button>
              )}
              <button
                type="button"
                onClick={() => setActiveTab('reminders')}
                className="px-3 py-1.5 text-xs font-semibold text-[#7C3A4E] bg-[#FFFEFD] border border-[#E2C8D0] rounded-lg hover:bg-[#FDF7F4] transition-colors cursor-pointer"
              >
                {t('banner.reminders')}
              </button>
              <button
                type="button"
                aria-label={t('cal.dismiss')}
                onClick={() => {
                  if (previewBanner) {
                    setPreviewBanner(null);
                  } else if (topDueReminder) {
                    handleDismissReminder(topDueReminder.id);
                  }
                }}
                className="p-1.5 text-[#6B585E] hover:text-[#2C2225] transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      <main className="flex-1">
        {activeTab === 'welcome' && (
          <div id="poise-dew-welcome-intake">
            <SubscriberWelcomeIntake
              initialIntake={intakeForEditor}
              onSaveIntake={(data) => void handleSaveWelcomeIntake(data)}
              onExploreSlides={() => setActiveTab('calendar')}
              onEnterApp={() => setActiveTab('calendar')}
            />
          </div>
        )}

        {activeTab === 'calendar' && (
          <div id="poise-dew-calendar-section">
            <CalendarWorkspace
              profile={profile}
              products={customProducts}
              dailyLogs={dailyLogs}
              appointments={appointments}
              selectedDateKey={selectedDateKey}
              onSelectDateKey={setSelectedDateKey}
              onToggleProduct={handleToggleProduct}
              onUpdateDayCheckIn={handleUpdateDayCheckIn}
              onUpdateAppointmentStatus={handleUpdateAppointmentStatus}
              onDeleteAppointment={handleDeleteAppointment}
              onOpenNewAppointment={openNewAppointment}
              onOpenQuestionnaire={() => setShowCareProfileModal(true)}
              onOpenRoutines={() => setActiveTab('routines')}
              onOpenReminders={() => setActiveTab('reminders')}
              activeReminders={activeReminders}
              onDismissReminder={handleDismissReminder}
              isDemoMode
            />
          </div>
        )}

        {activeTab === 'routines' && (
          <RoutinesVanityView
            profile={profile}
            products={customProducts}
            onAddProduct={handleAddProduct}
            onUpdateProduct={handleUpdateProduct}
            onToggleActive={handleToggleProductActive}
            onToggleReminder={handleToggleProductReminder}
            onDeleteProduct={handleDeleteProduct}
            onGoToMembership={() => undefined}
          />
        )}

        {activeTab === 'reminders' && (
          <RemindersView
            profile={profile}
            products={customProducts}
            appointments={appointments}
            dailyLogs={dailyLogs}
            onSavePreferences={handleSaveReminderPreferences}
            onAddProduct={handleAddProduct}
            onUpdateProduct={handleUpdateProduct}
            onDeleteProduct={handleDeleteProduct}
            onToggleProductReminder={handleToggleProductReminder}
            onMarkRoutineDoneToday={handleToggleProduct}
            onJumpToDateInCalendar={(dateKey) => {
              setSelectedDateKey(dateKey);
              setActiveTab('calendar');
            }}
            onSendTestNotification={handleSendTestNotification}
          />
        )}
      </main>

      <OfflineIndicator />

      {showAppointmentModal && (
        <AppointmentModal
          initialDateKey={selectedDateKey}
          initialTitle={appointmentPreset?.title}
          initialCategory={appointmentPreset?.category}
          defaultLeadMinutes={profile.reminderPreferences?.appointmentLeadMinutes ?? 60}
          onClose={() => {
            setShowAppointmentModal(false);
            setAppointmentPreset(null);
          }}
          onSave={handleAddAppointment}
          atPlanLimit={false}
          onGoToMembership={() => undefined}
        />
      )}

      {showCareProfileModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={t('cal.updateProfile')}
          className="fixed inset-0 z-50 bg-[#2C2225]/50 backdrop-blur-xs overflow-y-auto p-4 sm:p-6 flex items-start sm:items-center justify-center"
        >
          <div className="w-full max-w-5xl relative">
            <button
              type="button"
              aria-label={t('cal.dismiss')}
              onClick={() => setShowCareProfileModal(false)}
              className="absolute -top-3 -end-3 z-10 w-9 h-9 rounded-full bg-[#FFFEFD] border border-[#D9C7C0] text-[#2C2225] shadow-md flex items-center justify-center hover:bg-[#FAF4EF] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
            <SubscriberWelcomeIntake
              mode="editor"
              initialIntake={intakeForEditor}
              onSaveIntake={(data) => void handleSaveWelcomeIntake(data)}
              onExploreSlides={() => setShowCareProfileModal(false)}
              onCloseEditor={() => setShowCareProfileModal(false)}
            />
          </div>
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <LanguageProvider>
        <PoiseAndDewApp />
      </LanguageProvider>
    </ErrorBoundary>
  );
}
