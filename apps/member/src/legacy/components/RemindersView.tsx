import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  Bell,
  BellOff,
  Calendar as CalendarIcon,
  Check,
  Clock,
  Droplets,
  Pencil,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import {
  APPOINTMENT_LEAD_OPTIONS,
  CADENCE_LABELS,
  PRODUCT_CATEGORY_LABELS,
  getDefaultReminderTimeForProduct,
  getEffectiveTimeOfDay,
  type ReminderCareGroup,
} from '../../data/careCatalog';
import {
  BLUEPRINT_LIMITS,
  DEFAULT_REMINDER_PREFERENCES,
  type BeautyAppointment,
  type CadenceType,
  type DailyLog,
  type ProductCategory,
  type ReminderLeadMinutes,
  type ReminderPreferences,
  type RoutineProduct,
  type UserProfile,
} from '../../types/beauty';
import { computeActiveReminders, filterCustomReminderProducts } from '../../utils/reminders';
import { useLanguage } from '../../i18n/LanguageContext';
import type { TranslationKey } from '../../i18n/en';

interface RemindersViewProps {
  profile: UserProfile;
  products: RoutineProduct[];
  appointments: BeautyAppointment[];
  dailyLogs: Record<string, DailyLog>;
  onSavePreferences: (prefs: ReminderPreferences) => Promise<void>;
  onAddProduct: (
    draft: Omit<RoutineProduct, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
  ) => Promise<void>;
  onUpdateProduct: (
    productId: string,
    patch: Omit<
      RoutineProduct,
      'id' | 'ownerId' | 'createdAt' | 'updatedAt' | 'stepOrder' | 'active'
    >,
  ) => Promise<void>;
  onDeleteProduct: (productId: string) => Promise<void>;
  onToggleProductReminder: (product: RoutineProduct, enabled: boolean) => Promise<void>;
  onMarkRoutineDoneToday: (dateKey: string, productId: string) => Promise<void>;
  onJumpToDateInCalendar: (dateKey: string) => void;
  onSendTestNotification: () => void;
}

interface EditableReminderTab {
  id: string;
  label: string;
  defaultCategory: ProductCategory;
}

interface StoredTabsState {
  tabs: EditableReminderTab[];
  itemTabMap: Record<string, string>;
}

const DEFAULT_REMINDER_TABS: EditableReminderTab[] = [
  { id: 'tab-skincare', label: 'Skin Care', defaultCategory: 'skincare-am' },
  { id: 'tab-hair', label: 'Hair Care', defaultCategory: 'hair-treatment' },
  { id: 'tab-nail', label: 'Nail Care', defaultCategory: 'nail-treatment' },
  { id: 'tab-spa', label: 'Spa & Body', defaultCategory: 'massage-spa' },
  { id: 'tab-kits', label: 'Care Kits & Custom', defaultCategory: 'detox' },
];

const PRODUCT_CATEGORIES: ProductCategory[] = [
  'skincare-am',
  'skincare-pm',
  'spf',
  'waxing-shaving',
  'hair-treatment',
  'hair-moisturizing',
  'nail-treatment',
  'lymphatic-drainage',
  'massage-spa',
  'detox',
  'daily-cosmetics',
];

const WEEKDAY_INDICES = [0, 1, 2, 3, 4, 5, 6] as const;

const CARE_GROUP_KEY_MAP: Record<ReminderCareGroup, TranslationKey> = {
  skincare: 'rem.skinCare',
  hair: 'rem.hairTreat',
  nail: 'rem.nailTreat',
  'massage-spa': 'rem.massageSpa',
  detox: 'rem.detox',
};

function getFallbackTabIdForCategory(
  category: ProductCategory,
  tabs: EditableReminderTab[],
): string {
  if (category === 'hair-treatment' || category === 'hair-moisturizing') {
    return tabs.find((tab) => tab.id === 'tab-hair')?.id ?? tabs[0].id;
  }
  if (category === 'nail-treatment') {
    return tabs.find((tab) => tab.id === 'tab-nail')?.id ?? tabs[0].id;
  }
  if (category === 'massage-spa' || category === 'lymphatic-drainage') {
    return tabs.find((tab) => tab.id === 'tab-spa')?.id ?? tabs[0].id;
  }
  if (category === 'detox') {
    return tabs.find((tab) => tab.id === 'tab-kits')?.id ?? tabs[0].id;
  }
  return tabs.find((tab) => tab.id === 'tab-skincare')?.id ?? tabs[0].id;
}

function loadStoredTabsState(storageKey: string): StoredTabsState {
  if (typeof window === 'undefined') {
    return { tabs: DEFAULT_REMINDER_TABS, itemTabMap: {} };
  }
  try {
    const raw = window.localStorage.getItem(storageKey);
    if (!raw) return { tabs: DEFAULT_REMINDER_TABS, itemTabMap: {} };
    const parsed = JSON.parse(raw) as Partial<StoredTabsState>;
    const validTabs = Array.isArray(parsed.tabs)
      ? parsed.tabs.filter(
          (item): item is EditableReminderTab =>
            Boolean(item) &&
            typeof item.id === 'string' &&
            typeof item.label === 'string' &&
            item.label.trim().length > 0 &&
            PRODUCT_CATEGORIES.includes(item.defaultCategory),
        )
      : [];
    return {
      tabs: validTabs.length > 0 ? validTabs : DEFAULT_REMINDER_TABS,
      itemTabMap:
        parsed.itemTabMap && typeof parsed.itemTabMap === 'object' ? parsed.itemTabMap : {},
    };
  } catch {
    return { tabs: DEFAULT_REMINDER_TABS, itemTabMap: {} };
  }
}

export function RemindersView({
  profile,
  products,
  appointments,
  dailyLogs,
  onSavePreferences,
  onAddProduct,
  onUpdateProduct,
  onDeleteProduct,
  onToggleProductReminder,
  onMarkRoutineDoneToday,
  onJumpToDateInCalendar,
  onSendTestNotification,
}: RemindersViewProps) {
  const { t } = useLanguage();
  const initialPrefs = profile.reminderPreferences ?? DEFAULT_REMINDER_PREFERENCES;

  const tabsStorageKey = `poise_dew_reminder_tabs_${profile.uid || 'guest'}`;

  const [draft, setDraft] = useState<ReminderPreferences>(initialPrefs);
  const [saving, setSaving] = useState(false);
  const [saveNotice, setSaveNotice] = useState('');
  const [groupFilter, setGroupFilter] = useState<'all' | ReminderCareGroup>('all');
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [permissionState, setPermissionState] = useState<NotificationPermission | 'unsupported'>(
    () =>
      typeof window !== 'undefined' && 'Notification' in window
        ? window.Notification.permission
        : 'unsupported',
  );

  // Editable custom reminder tabs
  const [tabsState, setTabsState] = useState<StoredTabsState>(() =>
    loadStoredTabsState(tabsStorageKey),
  );
  const [activeTabId, setActiveTabId] = useState<string>(
    () => loadStoredTabsState(tabsStorageKey).tabs[0]?.id ?? DEFAULT_REMINDER_TABS[0].id,
  );
  const [renamingTabId, setRenamingTabId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');
  const [addingNewTab, setAddingNewTab] = useState(false);
  const [newTabDraft, setNewTabDraft] = useState('');

  // Inline custom product / reminder option editor inside the active tab
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [itemName, setItemName] = useState('');
  const [itemDetails, setItemDetails] = useState('');
  const [itemCategory, setItemCategory] = useState<ProductCategory>('skincare-am');
  const [itemTime, setItemTime] = useState(initialPrefs.skincareTime || '08:00');
  const [itemCadence, setItemCadence] = useState<CadenceType>('daily');
  const [itemDays, setItemDays] = useState<number[]>([1, 3, 5]);
  const [itemSaving, setItemSaving] = useState(false);
  const [itemError, setItemError] = useState('');
  const [pendingTabAssign, setPendingTabAssign] = useState<{
    name: string;
    tabId: string;
  } | null>(null);

  useEffect(() => {
    setDraft(profile.reminderPreferences ?? DEFAULT_REMINDER_PREFERENCES);
  }, [profile.reminderPreferences]);

  useEffect(() => {
    const loaded = loadStoredTabsState(tabsStorageKey);
    setTabsState(loaded);
    setActiveTabId((prev) =>
      loaded.tabs.some((tab) => tab.id === prev) ? prev : (loaded.tabs[0]?.id ?? 'tab-skincare'),
    );
  }, [tabsStorageKey]);

  function persistTabsState(next: StoredTabsState) {
    setTabsState(next);
    try {
      window.localStorage.setItem(tabsStorageKey, JSON.stringify(next));
    } catch {
      // Ignore storage errors
    }
  }

  // Strictly exclude any app-suggested starter products or essential oils
  const customReminderProducts = useMemo(() => filterCustomReminderProducts(products), [products]);

  // Assign newly created product to the tab where it was submitted
  useEffect(() => {
    if (!pendingTabAssign) return;
    const match = customReminderProducts.find(
      (p) => p.name === pendingTabAssign.name && !tabsState.itemTabMap[p.id],
    );
    if (match) {
      persistTabsState({
        ...tabsState,
        itemTabMap: {
          ...tabsState.itemTabMap,
          [match.id]: pendingTabAssign.tabId,
        },
      });
      setPendingTabAssign(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [customReminderProducts, pendingTabAssign]);

  const activeCustomTab = useMemo(
    () => tabsState.tabs.find((tab) => tab.id === activeTabId) ?? tabsState.tabs[0],
    [tabsState.tabs, activeTabId],
  );

  const tabProducts = useMemo(() => {
    if (!activeCustomTab) return [];
    return customReminderProducts.filter((product) => {
      const mapped = tabsState.itemTabMap[product.id];
      if (mapped && tabsState.tabs.some((tab) => tab.id === mapped)) {
        return mapped === activeCustomTab.id;
      }
      return getFallbackTabIdForCategory(product.category, tabsState.tabs) === activeCustomTab.id;
    });
  }, [customReminderProducts, tabsState.itemTabMap, tabsState.tabs, activeCustomTab]);

  const upcomingReminders = useMemo(
    () =>
      computeActiveReminders({
        products: customReminderProducts,
        appointments,
        dailyLogs,
        preferences: draft,
        now: new Date(),
      }),
    [customReminderProducts, appointments, dailyLogs, draft],
  );

  const filteredUpcoming = upcomingReminders.filter((item) =>
    groupFilter === 'all' ? true : item.careGroup === groupFilter,
  );

  const groupOptions: { id: 'all' | ReminderCareGroup; label: string }[] = [
    { id: 'all', label: t('rem.allCare') },
    { id: 'skincare', label: t('rem.skinCare') },
    { id: 'hair', label: t('rem.hairTreat') },
    { id: 'nail', label: t('rem.nailTreat') },
    { id: 'massage-spa', label: t('rem.massageSpa') },
    { id: 'detox', label: t('rem.detox') },
  ];

  function handleSwitchCustomTab(tab: EditableReminderTab) {
    setActiveTabId(tab.id);
    if (!editingItemId) {
      setItemCategory(tab.defaultCategory);
      setItemTime(getDefaultReminderTimeForProduct(tab.defaultCategory, draft));
    }
    setItemError('');
  }

  function handleStartRenameTab(tab: EditableReminderTab) {
    setRenamingTabId(tab.id);
    setRenameDraft(tab.label);
    setAddingNewTab(false);
  }

  function handleConfirmRenameTab(e?: FormEvent) {
    if (e) e.preventDefault();
    if (!renamingTabId) return;
    const clean = renameDraft.trim().slice(0, 32);
    if (!clean) {
      setRenamingTabId(null);
      return;
    }
    const nextTabs = tabsState.tabs.map((tab) =>
      tab.id === renamingTabId ? { ...tab, label: clean } : tab,
    );
    persistTabsState({ ...tabsState, tabs: nextTabs });
    setRenamingTabId(null);
    setRenameDraft('');
  }

  function handleConfirmNewTab(e: FormEvent) {
    e.preventDefault();
    const clean = newTabDraft.trim().slice(0, 32);
    if (!clean) return;
    const id = `tab-custom-${Date.now()}`;
    const newTab: EditableReminderTab = {
      id,
      label: clean,
      defaultCategory: activeCustomTab?.defaultCategory ?? 'skincare-am',
    };
    persistTabsState({
      ...tabsState,
      tabs: [...tabsState.tabs, newTab],
    });
    setActiveTabId(id);
    setAddingNewTab(false);
    setNewTabDraft('');
    if (!editingItemId) {
      setItemCategory(newTab.defaultCategory);
    }
  }

  function handleDeleteTab(tabId: string) {
    if (tabsState.tabs.length <= 1) return;
    const remaining = tabsState.tabs.filter((tab) => tab.id !== tabId);
    const fallbackId = remaining[0].id;
    const nextMap: Record<string, string> = {};
    for (const [prodId, mappedTabId] of Object.entries(tabsState.itemTabMap)) {
      nextMap[prodId] = mappedTabId === tabId ? fallbackId : mappedTabId;
    }
    persistTabsState({ tabs: remaining, itemTabMap: nextMap });
    if (activeTabId === tabId) {
      setActiveTabId(fallbackId);
      setItemCategory(remaining[0].defaultCategory);
    }
  }

  function resetItemForm(targetTab?: EditableReminderTab) {
    const tab = targetTab ?? activeCustomTab;
    const cat = tab?.defaultCategory ?? 'skincare-am';
    setEditingItemId(null);
    setItemName('');
    setItemDetails('');
    setItemCategory(cat);
    setItemTime(getDefaultReminderTimeForProduct(cat, draft));
    setItemCadence('daily');
    setItemDays([1, 3, 5]);
    setItemError('');
  }

  function handleStartEditItem(product: RoutineProduct) {
    setEditingItemId(product.id);
    setItemName(product.name);
    setItemDetails(product.brand || product.notes || '');
    setItemCategory(product.category);
    setItemTime(
      product.reminderTime && /^\d{2}:\d{2}$/.test(product.reminderTime)
        ? product.reminderTime
        : getDefaultReminderTimeForProduct(product.category, draft, product.timeOfDay),
    );
    setItemCadence(product.cadence);
    setItemDays(product.daysOfWeek.length > 0 ? product.daysOfWeek : [1, 3, 5]);
    setItemError('');
  }

  function toggleWeekday(dayIdx: number) {
    setItemDays((prev) =>
      prev.includes(dayIdx) ? prev.filter((d) => d !== dayIdx) : [...prev, dayIdx].sort(),
    );
  }

  async function handleSubmitCustomItem(e: FormEvent) {
    e.preventDefault();
    const cleanName = itemName.trim().slice(0, BLUEPRINT_LIMITS.PRODUCT_NAME_MAX);
    if (!cleanName) {
      setItemError(t('rem.itemNamePh'));
      return;
    }
    setItemSaving(true);
    setItemError('');
    const cleanDetails = itemDetails.trim();
    const timeOfDay = getEffectiveTimeOfDay({ category: itemCategory });
    const daysToSave =
      itemCadence === 'specific-days' || itemCadence === 'weekly' || itemCadence === 'biweekly'
        ? itemDays.length > 0
          ? itemDays
          : [0]
        : [];

    try {
      if (editingItemId) {
        await onUpdateProduct(editingItemId, {
          name: cleanName,
          brand: cleanDetails.slice(0, BLUEPRINT_LIMITS.BRAND_MAX),
          category: itemCategory,
          timeOfDay,
          cadence: itemCadence,
          daysOfWeek: daysToSave,
          notes: cleanDetails.slice(0, BLUEPRINT_LIMITS.PRODUCT_NOTES_MAX),
          isOrganic: false,
          reminderEnabled: true,
          reminderTime: itemTime,
        });
        if (activeCustomTab) {
          persistTabsState({
            ...tabsState,
            itemTabMap: {
              ...tabsState.itemTabMap,
              [editingItemId]: activeCustomTab.id,
            },
          });
        }
      } else {
        const targetTabId = activeCustomTab?.id ?? 'tab-skincare';
        setPendingTabAssign({ name: cleanName, tabId: targetTabId });
        await onAddProduct({
          name: cleanName,
          brand: cleanDetails.slice(0, BLUEPRINT_LIMITS.BRAND_MAX),
          category: itemCategory,
          timeOfDay,
          cadence: itemCadence,
          daysOfWeek: daysToSave,
          stepOrder: products.length + 1,
          notes: cleanDetails.slice(0, BLUEPRINT_LIMITS.PRODUCT_NOTES_MAX),
          active: true,
          isOrganic: false,
          reminderEnabled: true,
          reminderTime: itemTime,
        });
      }
      resetItemForm();
    } catch (err) {
      setItemError(err instanceof Error ? err.message : 'Unable to save reminder item.');
    } finally {
      setItemSaving(false);
    }
  }

  async function handleEnableBrowserNotifications() {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      setPermissionState('unsupported');
      return;
    }
    try {
      const result = await window.Notification.requestPermission();
      setPermissionState(result);
      const nextPrefs: ReminderPreferences = {
        ...draft,
        enabled: true,
        browserPushEnabled: result === 'granted',
      };
      setDraft(nextPrefs);
      await onSavePreferences(nextPrefs);
      if (result === 'granted') {
        setSaveNotice(t('rem.savePrefs'));
      }
    } catch {
      setSaveNotice(t('rem.savePrefs'));
    }
  }

  async function handleSaveSchedule() {
    setSaving(true);
    setSaveNotice('');
    try {
      await onSavePreferences(draft);
      setSaveNotice(t('rem.savePrefs'));
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="max-w-[1280px] mx-auto px-6 lg:px-10 py-8 space-y-8">
      {/* Header + Artifact Photo Split Hero */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch pb-6 border-b border-[#E8DCD6]">
        <div className="lg:col-span-7 flex flex-col justify-between gap-5">
          <div className="space-y-2.5">
            <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-[#2C2225] text-balance">
              {t('rem.title')}
            </h1>
            <p className="text-sm sm:text-base text-[#5C4B50] max-w-2xl leading-relaxed">
              {t('rem.subtitle')}
            </p>
            <p className="text-xs sm:text-sm text-[#6B585E] max-w-xl">{t('rem.photoCaption')}</p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={onSendTestNotification}
              className="px-4 py-2.5 text-sm font-medium text-[#2C2225] bg-[#FFFEFD] border border-[#D9C7C0] rounded-lg hover:bg-[#F6EFE9] transition-colors cursor-pointer min-h-[44px] whitespace-nowrap shrink-0"
            >
              {t('rem.previewBtn')}
            </button>
            {permissionState !== 'unsupported' && permissionState !== 'granted' && (
              <button
                type="button"
                onClick={() => void handleEnableBrowserNotifications()}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#7C3A4E] rounded-lg hover:bg-[#642C3D] transition-colors cursor-pointer min-h-[44px] whitespace-nowrap shrink-0"
              >
                <Bell className="w-4 h-4" aria-hidden="true" />
                {t('rem.enableBrowserBtn')}
              </button>
            )}
          </div>
        </div>

        <div className="lg:col-span-5">
          <div className="h-full min-h-[220px] sm:min-h-[250px] w-full rounded-xl overflow-hidden border border-[#E8DCD6] bg-[#F6EFE9]">
            {heroImgFailed ? (
              <div className="h-full w-full min-h-[220px] flex flex-col items-center justify-center p-6 text-center bg-gradient-to-br from-[#FBF0F2] to-[#F3E7E1] text-[#7C3A4E]">
                <Droplets className="w-8 h-8 mb-2 opacity-80" aria-hidden="true" />
                <p className="font-serif text-lg font-semibold text-[#2C2225]">{t('rem.title')}</p>
              </div>
            ) : (
              <img
                src="/images/skincare_splash_ritual_1797141712464.jpg"
                alt="Woman in a cream linen robe splashing fresh water onto her face over a stone sink during a calm daily skincare pause"
                referrerPolicy="no-referrer"
                onError={() => setHeroImgFailed(true)}
                className="w-full h-full max-h-[270px] lg:max-h-none object-cover object-center"
              />
            )}
          </div>
        </div>
      </div>

      {saveNotice && (
        <div className="px-4 py-3 bg-[#EEF6F1] border border-[#C6DFD0] rounded-lg text-sm text-[#2E6F52]">
          {saveNotice}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left: Category Reminder Schedule & Lead Times */}
        <div className="lg:col-span-4 bg-[#FFFEFD] border border-[#E8DCD6] rounded-xl p-6 space-y-6">
          <div className="flex items-start justify-between gap-4 pb-4 border-b border-[#EFE4DD]">
            <div>
              <h2 className="font-serif text-2xl font-semibold text-[#2C2225]">
                {t('rem.scheduleTitle')}
              </h2>
              <p className="text-xs sm:text-sm text-[#6B585E] mt-0.5">{t('rem.scheduleSub')}</p>
            </div>
            <button
              type="button"
              onClick={() => setDraft((prev) => ({ ...prev, enabled: !prev.enabled }))}
              className={`px-3.5 py-2 text-xs sm:text-sm font-semibold rounded-lg border transition-colors cursor-pointer shrink-0 min-h-[40px] whitespace-nowrap ${
                draft.enabled
                  ? 'bg-[#EEF6F1] text-[#2E6F52] border-[#C6DFD0]'
                  : 'bg-[#F6EFE9] text-[#6B585E] border-[#D9C7BE]'
              }`}
            >
              {draft.enabled ? t('rem.on') : t('rem.paused')}
            </button>
          </div>

          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-4">
              <div>
                <label
                  htmlFor="rem-skincare"
                  className="block text-xs font-semibold text-[#5C4B50] mb-1.5"
                >
                  {t('rem.skincareLabel')}
                </label>
                <input
                  id="rem-skincare"
                  type="time"
                  value={draft.skincareTime}
                  onChange={(e) => setDraft((p) => ({ ...p, skincareTime: e.target.value }))}
                  className="w-full px-3.5 py-2.5 text-sm border border-[#D9C7BE] bg-[#FFFEFD] text-[#2C2225] rounded-lg focus:outline-none focus:border-[#7C3A4E] min-h-[44px] tabular-nums"
                />
              </div>

              <div>
                <label
                  htmlFor="rem-hair"
                  className="block text-xs font-semibold text-[#5C4B50] mb-1.5"
                >
                  {t('rem.hairLabel')}
                </label>
                <input
                  id="rem-hair"
                  type="time"
                  value={draft.hairTime}
                  onChange={(e) => setDraft((p) => ({ ...p, hairTime: e.target.value }))}
                  className="w-full px-3.5 py-2.5 text-sm border border-[#D9C7BE] bg-[#FFFEFD] text-[#2C2225] rounded-lg focus:outline-none focus:border-[#7C3A4E] min-h-[44px] tabular-nums"
                />
              </div>

              <div>
                <label
                  htmlFor="rem-nail"
                  className="block text-xs font-semibold text-[#5C4B50] mb-1.5"
                >
                  {t('rem.nailLabel')}
                </label>
                <input
                  id="rem-nail"
                  type="time"
                  value={draft.nailTime}
                  onChange={(e) => setDraft((p) => ({ ...p, nailTime: e.target.value }))}
                  className="w-full px-3.5 py-2.5 text-sm border border-[#D9C7BE] bg-[#FFFEFD] text-[#2C2225] rounded-lg focus:outline-none focus:border-[#7C3A4E] min-h-[44px] tabular-nums"
                />
              </div>

              <div>
                <label
                  htmlFor="rem-spa"
                  className="block text-xs font-semibold text-[#5C4B50] mb-1.5"
                >
                  {t('rem.spaLabel')}
                </label>
                <input
                  id="rem-spa"
                  type="time"
                  value={draft.massageSpaTime}
                  onChange={(e) => setDraft((p) => ({ ...p, massageSpaTime: e.target.value }))}
                  className="w-full px-3.5 py-2.5 text-sm border border-[#D9C7BE] bg-[#FFFEFD] text-[#2C2225] rounded-lg focus:outline-none focus:border-[#7C3A4E] min-h-[44px] tabular-nums"
                />
              </div>

              <div>
                <label
                  htmlFor="rem-detox"
                  className="block text-xs font-semibold text-[#5C4B50] mb-1.5"
                >
                  {t('rem.detoxLabel')}
                </label>
                <input
                  id="rem-detox"
                  type="time"
                  value={draft.detoxTime}
                  onChange={(e) => setDraft((p) => ({ ...p, detoxTime: e.target.value }))}
                  className="w-full px-3.5 py-2.5 text-sm border border-[#D9C7BE] bg-[#FFFEFD] text-[#2C2225] rounded-lg focus:outline-none focus:border-[#7C3A4E] min-h-[44px] tabular-nums"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="rem-appt-lead"
                className="block text-xs font-semibold text-[#5C4B50] mb-1.5"
              >
                {t('rem.leadTimeLabel')}
              </label>
              <select
                id="rem-appt-lead"
                value={draft.appointmentLeadMinutes}
                onChange={(e) =>
                  setDraft((p) => ({
                    ...p,
                    appointmentLeadMinutes: Number(e.target.value) as ReminderLeadMinutes,
                  }))
                }
                className="w-full px-3.5 py-2.5 text-sm border border-[#D9C7BE] bg-[#FFFEFD] text-[#2C2225] rounded-lg focus:outline-none focus:border-[#7C3A4E] min-h-[44px]"
              >
                {APPOINTMENT_LEAD_OPTIONS.filter((o) => o.value > 0).map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {t(`lead.${opt.value}` as TranslationKey)}
                  </option>
                ))}
              </select>
            </div>

            <label className="flex items-center justify-between gap-3 p-3.5 bg-[#F6EFE9] border border-[#E8DCD6] rounded-lg cursor-pointer">
              <span className="text-sm text-[#2C2225]">{t('rem.browserPushLabel')}</span>
              <input
                type="checkbox"
                checked={draft.browserPushEnabled}
                onChange={(e) => {
                  const wantPush = e.target.checked;
                  if (wantPush && permissionState !== 'granted') {
                    void handleEnableBrowserNotifications();
                  } else {
                    setDraft((p) => ({ ...p, browserPushEnabled: wantPush }));
                  }
                }}
                className="w-4 h-4 accent-[#7C3A4E] rounded"
              />
            </label>

            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSaveSchedule()}
              className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-[#7C3A4E] rounded-lg hover:bg-[#642C3D] disabled:opacity-50 transition-colors cursor-pointer min-h-[44px]"
            >
              {saving ? t('rem.saving') : t('rem.savePrefs')}
            </button>
          </div>
        </div>

        {/* Right: Editable Custom Reminder Tabs + Upcoming Queue */}
        <div className="lg:col-span-8 space-y-6">
          {/* Editable Reminder Tabs Builder */}
          <div className="bg-[#FFFEFD] border border-[#E8DCD6] rounded-xl p-6 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
              <div>
                <h2 className="font-serif text-2xl font-semibold text-[#2C2225]">
                  {t('rem.tabsTitle')}
                </h2>
                <p className="text-xs sm:text-sm text-[#6B585E] mt-0.5">{t('rem.tabsSub')}</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setAddingNewTab((prev) => !prev);
                  setRenamingTabId(null);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-semibold text-[#7C3A4E] bg-[#FBF0F2] border border-[#E2C8D0] rounded-lg hover:bg-[#F5E1E6] transition-colors cursor-pointer whitespace-nowrap shrink-0 min-h-[40px]"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                {t('rem.newTab')}
              </button>
            </div>

            {/* Editable Tabs Bar */}
            <div className="flex flex-wrap items-center gap-2 p-1.5 bg-[#F6EFE9] border border-[#E8DCD6] rounded-xl">
              {tabsState.tabs.map((tab) => {
                const isSelected = activeCustomTab?.id === tab.id;
                const countInTab = customReminderProducts.filter((product) => {
                  const mapped = tabsState.itemTabMap[product.id];
                  if (mapped && tabsState.tabs.some((item) => item.id === mapped)) {
                    return mapped === tab.id;
                  }
                  return getFallbackTabIdForCategory(product.category, tabsState.tabs) === tab.id;
                }).length;

                if (renamingTabId === tab.id) {
                  return (
                    <form
                      key={tab.id}
                      onSubmit={handleConfirmRenameTab}
                      className="flex items-center gap-1 bg-[#FFFEFD] border border-[#7C3A4E] rounded-lg px-2 py-1"
                    >
                      <input
                        type="text"
                        value={renameDraft}
                        onChange={(e) => setRenameDraft(e.target.value)}
                        maxLength={32}
                        autoFocus
                        aria-label={t('rem.renameTab')}
                        className="w-32 px-2 py-1 text-xs sm:text-sm text-[#2C2225] bg-transparent focus:outline-none"
                      />
                      <button
                        type="submit"
                        className="px-2 py-1 text-xs font-semibold text-white bg-[#7C3A4E] rounded-md hover:bg-[#642C3D] cursor-pointer"
                      >
                        {t('rem.saveTab')}
                      </button>
                      <button
                        type="button"
                        onClick={() => setRenamingTabId(null)}
                        aria-label={t('cal.cancel')}
                        className="p-1 text-[#6B585E] hover:text-[#2C2225] cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </form>
                  );
                }

                return (
                  <div
                    key={tab.id}
                    className={`inline-flex items-center gap-1 rounded-lg transition-colors ${
                      isSelected ? 'bg-[#FFFEFD] shadow-xs' : ''
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => handleSwitchCustomTab(tab)}
                      className={`px-3 py-2 text-xs sm:text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[40px] ${
                        isSelected
                          ? 'text-[#2C2225] font-semibold'
                          : 'text-[#6B585E] hover:text-[#2C2225]'
                      }`}
                    >
                      {tab.label}
                      {countInTab > 0 && (
                        <span className="ml-1.5 text-[11px] text-[#7C3A4E] tabular-nums">
                          · {countInTab}
                        </span>
                      )}
                    </button>
                    {isSelected && (
                      <div className="flex items-center pr-1.5 gap-0.5">
                        <button
                          type="button"
                          onClick={() => handleStartRenameTab(tab)}
                          title={t('rem.renameTab')}
                          aria-label={t('rem.renameTab')}
                          className="p-1.5 text-[#6B585E] hover:text-[#7C3A4E] rounded-md cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        {tabsState.tabs.length > 1 && (
                          <button
                            type="button"
                            onClick={() => handleDeleteTab(tab.id)}
                            title={t('rem.deleteTab')}
                            aria-label={t('rem.deleteTab')}
                            className="p-1.5 text-[#6B585E] hover:text-[#9C2F3E] rounded-md cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {addingNewTab && (
              <form
                onSubmit={handleConfirmNewTab}
                className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 p-3.5 bg-[#F9F4F0] border border-[#E8DCD6] rounded-lg"
              >
                <input
                  type="text"
                  value={newTabDraft}
                  onChange={(e) => setNewTabDraft(e.target.value)}
                  placeholder={t('rem.newTabPh')}
                  maxLength={32}
                  autoFocus
                  className="flex-1 px-3.5 py-2 text-sm border border-[#D9C7BE] bg-[#FFFEFD] text-[#2C2225] rounded-lg focus:outline-none focus:border-[#7C3A4E] min-h-[42px]"
                />
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="submit"
                    className="px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-[#7C3A4E] rounded-lg hover:bg-[#642C3D] cursor-pointer min-h-[42px]"
                  >
                    {t('rem.saveTab')}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAddingNewTab(false);
                      setNewTabDraft('');
                    }}
                    className="px-3 py-2 text-xs sm:text-sm font-medium text-[#5C4B50] bg-[#FFFEFD] border border-[#D9C7BE] rounded-lg hover:bg-[#F6EFE9] cursor-pointer min-h-[42px]"
                  >
                    {t('cal.cancel')}
                  </button>
                </div>
              </form>
            )}

            {/* Add / Edit Custom Product or Option inside Active Tab */}
            <form
              onSubmit={(e) => void handleSubmitCustomItem(e)}
              className="p-4 sm:p-5 bg-[#FBF7F4] border border-[#E8DCD6] rounded-xl space-y-4"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label
                    htmlFor="rem-custom-name"
                    className="block text-xs font-semibold text-[#5C4B50] mb-1.5"
                  >
                    {t('rem.itemNameLabel')}
                  </label>
                  <input
                    id="rem-custom-name"
                    type="text"
                    value={itemName}
                    onChange={(e) => setItemName(e.target.value)}
                    placeholder={t('rem.itemNamePh')}
                    maxLength={BLUEPRINT_LIMITS.PRODUCT_NAME_MAX}
                    className="w-full px-3.5 py-2.5 text-sm border border-[#D9C7BE] bg-[#FFFEFD] text-[#2C2225] rounded-lg focus:outline-none focus:border-[#7C3A4E] min-h-[44px]"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label
                    htmlFor="rem-custom-details"
                    className="block text-xs font-semibold text-[#5C4B50] mb-1.5"
                  >
                    {t('rem.itemDetailsLabel')}
                  </label>
                  <input
                    id="rem-custom-details"
                    type="text"
                    value={itemDetails}
                    onChange={(e) => setItemDetails(e.target.value)}
                    placeholder={t('rem.itemDetailsPh')}
                    maxLength={BLUEPRINT_LIMITS.PRODUCT_NOTES_MAX}
                    className="w-full px-3.5 py-2.5 text-sm border border-[#D9C7BE] bg-[#FFFEFD] text-[#2C2225] rounded-lg focus:outline-none focus:border-[#7C3A4E] min-h-[44px]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="rem-custom-cat"
                    className="block text-xs font-semibold text-[#5C4B50] mb-1.5"
                  >
                    {t('rem.itemCatLabel')}
                  </label>
                  <select
                    id="rem-custom-cat"
                    value={itemCategory}
                    onChange={(e) => setItemCategory(e.target.value as ProductCategory)}
                    className="w-full px-3.5 py-2.5 text-sm border border-[#D9C7BE] bg-[#FFFEFD] text-[#2C2225] rounded-lg focus:outline-none focus:border-[#7C3A4E] min-h-[44px]"
                  >
                    {PRODUCT_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {t(`cat.${cat}` as TranslationKey) || PRODUCT_CATEGORY_LABELS[cat]}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="rem-custom-time"
                      className="block text-xs font-semibold text-[#5C4B50] mb-1.5"
                    >
                      {t('rem.itemTimeLabel')}
                    </label>
                    <input
                      id="rem-custom-time"
                      type="time"
                      value={itemTime}
                      onChange={(e) => setItemTime(e.target.value)}
                      className="w-full px-3 py-2.5 text-sm border border-[#D9C7BE] bg-[#FFFEFD] text-[#2C2225] rounded-lg focus:outline-none focus:border-[#7C3A4E] min-h-[44px] tabular-nums"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="rem-custom-cadence"
                      className="block text-xs font-semibold text-[#5C4B50] mb-1.5"
                    >
                      {t('rem.itemFreqLabel')}
                    </label>
                    <select
                      id="rem-custom-cadence"
                      value={itemCadence}
                      onChange={(e) => setItemCadence(e.target.value as CadenceType)}
                      className="w-full px-3 py-2.5 text-sm border border-[#D9C7BE] bg-[#FFFEFD] text-[#2C2225] rounded-lg focus:outline-none focus:border-[#7C3A4E] min-h-[44px]"
                    >
                      {(Object.keys(CADENCE_LABELS) as CadenceType[]).map((cad) => (
                        <option key={cad} value={cad}>
                          {t(`cad.${cad}` as TranslationKey) || CADENCE_LABELS[cad]}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              {(itemCadence === 'specific-days' ||
                itemCadence === 'weekly' ||
                itemCadence === 'biweekly') && (
                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                  {WEEKDAY_INDICES.map((dayIdx) => {
                    const selected = itemDays.includes(dayIdx);
                    return (
                      <button
                        key={dayIdx}
                        type="button"
                        onClick={() => toggleWeekday(dayIdx)}
                        className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer min-h-[36px] ${
                          selected
                            ? 'bg-[#7C3A4E] text-white border-[#7C3A4E]'
                            : 'bg-[#FFFEFD] text-[#5C4B50] border-[#D9C7BE] hover:bg-[#F6EFE9]'
                        }`}
                      >
                        {t(`day.${dayIdx}` as TranslationKey)}
                      </button>
                    );
                  })}
                </div>
              )}

              {itemError && <p className="text-xs text-[#9C2F3E]">{itemError}</p>}

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="submit"
                  disabled={itemSaving}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-semibold text-white bg-[#7C3A4E] rounded-lg hover:bg-[#642C3D] disabled:opacity-50 transition-colors cursor-pointer min-h-[44px]"
                >
                  <Plus className="w-4 h-4" aria-hidden="true" />
                  {itemSaving
                    ? t('rout.saving')
                    : editingItemId
                      ? t('rem.saveItemBtn')
                      : t('rem.addAlertBtn')}
                </button>
                {editingItemId && (
                  <button
                    type="button"
                    onClick={() => resetItemForm()}
                    className="px-4 py-2.5 text-sm font-medium text-[#5C4B50] bg-[#FFFEFD] border border-[#D9C7BE] rounded-lg hover:bg-[#F6EFE9] transition-colors cursor-pointer min-h-[44px]"
                  >
                    {t('cal.cancel')}
                  </button>
                )}
              </div>
            </form>

            {/* Subscriber's Saved Products / Options in This Tab */}
            {tabProducts.length === 0 ? (
              <div className="p-6 bg-[#F9F4F0] border border-[#E8DCD6] rounded-lg text-center space-y-1">
                <p className="font-serif text-lg font-semibold text-[#2C2225]">
                  {t('rem.emptyTabTitle')}
                </p>
                <p className="text-xs sm:text-sm text-[#6B585E] max-w-md mx-auto">
                  {t('rem.emptyTabDesc')}
                </p>
              </div>
            ) : (
              <div className="divide-y divide-[#EFE4DD] border border-[#E8DCD6] rounded-lg overflow-hidden">
                {tabProducts.map((product) => {
                  const remOn = product.reminderEnabled !== false;
                  const timeStr =
                    product.reminderTime && /^\d{2}:\d{2}$/.test(product.reminderTime)
                      ? product.reminderTime
                      : getDefaultReminderTimeForProduct(
                          product.category,
                          draft,
                          product.timeOfDay,
                        );
                  return (
                    <div
                      key={product.id}
                      className="px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#FFFEFD]"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <p className="text-sm sm:text-base font-semibold text-[#2C2225] truncate">
                          {product.name}
                        </p>
                        {(product.brand || product.notes) && (
                          <p className="text-xs text-[#5C4B50] truncate">
                            {product.notes || product.brand}
                          </p>
                        )}
                        <p className="text-xs text-[#6B585E] tabular-nums">
                          {t(`cat.${product.category}` as TranslationKey)} ·{' '}
                          {t(`cad.${product.cadence}` as TranslationKey)} · {timeStr}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleStartEditItem(product)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#2C2225] bg-[#F6EFE9] border border-[#D9C7BE] rounded-lg hover:bg-[#EFE4DD] transition-colors cursor-pointer min-h-[38px]"
                        >
                          <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                          {t('rem.editItem')}
                        </button>
                        <button
                          type="button"
                          onClick={() => void onToggleProductReminder(product, !remOn)}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer min-h-[38px] ${
                            remOn
                              ? 'bg-[#FBF0F2] text-[#7C3A4E] border-[#E2C8D0]'
                              : 'bg-[#F9F4F0] text-[#6B585E] border-[#E8DCD6]'
                          }`}
                        >
                          {remOn ? (
                            <>
                              <Bell className="w-3.5 h-3.5" aria-hidden="true" />
                              {t('rem.alertOn')}
                            </>
                          ) : (
                            <>
                              <BellOff className="w-3.5 h-3.5" aria-hidden="true" />
                              {t('rem.muted')}
                            </>
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => void onDeleteProduct(product.id)}
                          aria-label={t('rem.removeItem')}
                          title={t('rem.removeItem')}
                          className="p-2 text-[#6B585E] hover:text-[#9C2F3E] bg-[#F9F4F0] border border-[#E8DCD6] rounded-lg transition-colors cursor-pointer min-h-[38px] min-w-[38px] flex items-center justify-center"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Active Reminder Queue */}
          <div className="bg-[#FFFEFD] border border-[#E8DCD6] rounded-xl p-6 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="font-serif text-2xl font-semibold text-[#2C2225]">
                  {t('rem.upcomingTitle')}
                </h2>
                <p className="text-xs sm:text-sm text-[#6B585E]">{t('rem.upcomingSub')}</p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1 p-1.5 bg-[#F6EFE9] border border-[#E8DCD6] rounded-lg w-fit">
              {groupOptions.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setGroupFilter(opt.id)}
                  className={`px-3 py-1.5 text-xs sm:text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    groupFilter === opt.id
                      ? 'bg-[#FFFEFD] text-[#2C2225] shadow-xs'
                      : 'text-[#6B585E] hover:text-[#2C2225]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {filteredUpcoming.length === 0 ? (
              <div className="p-8 bg-[#F9F4F0] border border-[#E8DCD6] rounded-lg text-center space-y-1.5">
                <p className="font-serif text-xl font-semibold text-[#2C2225]">
                  {t('rem.caughtUpTitle')}
                </p>
                <p className="text-sm text-[#6B585E]">{t('rem.caughtUpDesc')}</p>
              </div>
            ) : (
              <div className="divide-y divide-[#EFE4DD] border border-[#E8DCD6] rounded-lg overflow-hidden">
                {filteredUpcoming.map((item) => (
                  <div
                    key={item.id}
                    className={`p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                      item.isDueNow ? 'bg-[#FBF0F2]/75' : 'bg-[#FFFEFD]'
                    }`}
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                        <span className="font-semibold text-[#7C3A4E]">
                          {t(CARE_GROUP_KEY_MAP[item.careGroup])}
                        </span>
                        <span aria-hidden="true" className="text-[#C9B7B0]">
                          ·
                        </span>
                        <span className="text-[#6B585E] inline-flex items-center gap-1 tabular-nums">
                          <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                          {item.triggerLabel}
                        </span>
                        {item.isDueNow && (
                          <>
                            <span aria-hidden="true" className="text-[#C9B7B0]">
                              ·
                            </span>
                            <span className="font-semibold text-[#2E6F52]">{t('rem.dueNow')}</span>
                          </>
                        )}
                      </div>
                      <p className="text-sm sm:text-base font-semibold text-[#2C2225]">
                        {item.title}
                      </p>
                      <p className="text-xs sm:text-sm text-[#6B585E] truncate">{item.subtitle}</p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {item.kind === 'routine' && item.productId ? (
                        <button
                          type="button"
                          onClick={() => void onMarkRoutineDoneToday(item.dateKey, item.productId!)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-semibold text-white bg-[#2E6F52] rounded-lg hover:bg-[#245941] transition-colors cursor-pointer min-h-[40px]"
                        >
                          <Check className="w-4 h-4" aria-hidden="true" />
                          {t('banner.markDone')}
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onJumpToDateInCalendar(item.dateKey)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-medium text-[#2C2225] bg-[#F6EFE9] border border-[#D9C7BE] rounded-lg hover:bg-[#EFE4DD] transition-colors cursor-pointer min-h-[40px]"
                        >
                          <CalendarIcon className="w-4 h-4" aria-hidden="true" />
                          {t('rem.viewVisit')}
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
