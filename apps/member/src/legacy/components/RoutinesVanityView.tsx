import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Bell, BellOff, Droplets, Pencil, Plus, Trash2, X } from 'lucide-react';
import {
  CADENCE_LABELS,
  SKIN_TYPE_OPTIONS,
  getDefaultReminderTimeForProduct,
  getEffectiveTimeOfDay,
  getHairTypeLabel,
} from '../../data/careCatalog';
import {
  BLUEPRINT_LIMITS,
  type CadenceType,
  type ProductCategory,
  type RoutineProduct,
  type RoutineTimeOfDay,
  type UserProfile,
} from '../../types/beauty';
import { useLanguage } from '../../i18n/LanguageContext';
import type { TranslationKey } from '../../i18n/en';

interface RoutinesVanityViewProps {
  profile: UserProfile;
  products: RoutineProduct[];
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
  onToggleActive: (product: RoutineProduct) => Promise<void>;
  onToggleReminder: (product: RoutineProduct, enabled: boolean) => Promise<void>;
  onDeleteProduct: (productId: string) => Promise<void>;
  onGoToMembership: () => void;
}

interface EditableRoutineTab {
  id: string;
  label: string;
  defaultCategory: ProductCategory;
  defaultTime: RoutineTimeOfDay;
}

interface StoredRoutineTabsState {
  tabs: EditableRoutineTab[];
  itemTabMap: Record<string, string>;
}

const WEEKDAY_INDICES = [0, 1, 2, 3, 4, 5, 6] as const;

const CATEGORIES: ProductCategory[] = [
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

function getDefaultRoutineTabs(t: (key: TranslationKey) => string): EditableRoutineTab[] {
  return [
    {
      id: 'rtab-skin',
      label: t('rout.areaSkin'),
      defaultCategory: 'skincare-am',
      defaultTime: 'morning',
    },
    {
      id: 'rtab-hair',
      label: t('rout.areaHair'),
      defaultCategory: 'hair-treatment',
      defaultTime: 'morning',
    },
    {
      id: 'rtab-nail',
      label: t('rout.areaNail'),
      defaultCategory: 'nail-treatment',
      defaultTime: 'evening',
    },
    {
      id: 'rtab-spa',
      label: t('rout.areaSpa'),
      defaultCategory: 'massage-spa',
      defaultTime: 'evening',
    },
  ];
}

function getFallbackTabIdForCategory(
  category: ProductCategory,
  tabs: EditableRoutineTab[],
): string {
  if (category === 'hair-treatment' || category === 'hair-moisturizing') {
    return tabs.find((tab) => tab.id === 'rtab-hair')?.id ?? tabs[0].id;
  }
  if (category === 'nail-treatment') {
    return tabs.find((tab) => tab.id === 'rtab-nail')?.id ?? tabs[0].id;
  }
  if (category === 'massage-spa' || category === 'lymphatic-drainage' || category === 'detox') {
    return tabs.find((tab) => tab.id === 'rtab-spa')?.id ?? tabs[0].id;
  }
  return tabs.find((tab) => tab.id === 'rtab-skin')?.id ?? tabs[0].id;
}

function loadStoredRoutineTabsState(
  storageKey: string,
  fallbackTabs: EditableRoutineTab[],
): StoredRoutineTabsState {
  if (typeof window === 'undefined') {
    return { tabs: fallbackTabs, itemTabMap: {} };
  }
  try {
    const raw = window.localStorage.getItem(storageKey);
    if (!raw) return { tabs: fallbackTabs, itemTabMap: {} };
    const parsed = JSON.parse(raw) as Partial<StoredRoutineTabsState>;
    const validTabs = Array.isArray(parsed.tabs)
      ? parsed.tabs.filter(
          (item): item is EditableRoutineTab =>
            Boolean(item) &&
            typeof item.id === 'string' &&
            typeof item.label === 'string' &&
            item.label.trim().length > 0 &&
            CATEGORIES.includes(item.defaultCategory) &&
            (item.defaultTime === 'morning' ||
              item.defaultTime === 'evening' ||
              item.defaultTime === 'anytime'),
        )
      : [];
    return {
      tabs: validTabs.length > 0 ? validTabs : fallbackTabs,
      itemTabMap:
        parsed.itemTabMap && typeof parsed.itemTabMap === 'object' ? parsed.itemTabMap : {},
    };
  } catch {
    return { tabs: fallbackTabs, itemTabMap: {} };
  }
}

export function RoutinesVanityView({
  profile,
  products,
  onAddProduct,
  onUpdateProduct,
  onToggleActive,
  onToggleReminder,
  onDeleteProduct,
  onGoToMembership,
}: RoutinesVanityViewProps) {
  const { t } = useLanguage();
  void onGoToMembership;
  const editorRef = useRef<HTMLDivElement | null>(null);
  const tabsStorageKey = `poise_dew_routine_tabs_${profile.uid || 'guest'}`;
  const defaultTabs = useMemo(() => getDefaultRoutineTabs(t), [t]);

  // Editable routine tabs state
  const [tabsState, setTabsState] = useState<StoredRoutineTabsState>(() =>
    loadStoredRoutineTabsState(tabsStorageKey, defaultTabs),
  );
  const [activeTabId, setActiveTabId] = useState<string>(
    () => loadStoredRoutineTabsState(tabsStorageKey, defaultTabs).tabs[0]?.id ?? 'rtab-skin',
  );
  const [renamingTabId, setRenamingTabId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');
  const [addingNewTab, setAddingNewTab] = useState(false);
  const [newTabDraft, setNewTabDraft] = useState('');
  const [pendingTabAssign, setPendingTabAssign] = useState<{
    name: string;
    tabId: string;
  } | null>(null);

  const [filterTime, setFilterTime] = useState<'all' | RoutineTimeOfDay>('all');

  // Add / Edit form state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [brand, setBrand] = useState('');
  const [category, setCategory] = useState<ProductCategory>('skincare-am');
  const [timeOfDay, setTimeOfDay] = useState<RoutineTimeOfDay>('morning');
  const [cadence, setCadence] = useState<CadenceType>('daily');
  const [daysOfWeek, setDaysOfWeek] = useState<number[]>([0, 6]);
  const [notes, setNotes] = useState('');
  const [reminderEnabled, setReminderEnabled] = useState(true);
  const [reminderTime, setReminderTime] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [statusMessage, setStatusMessage] = useState('');
  const [ritualImgFailed, setRitualImgFailed] = useState(false);
  const [oilImgFailed, setOilImgFailed] = useState(false);

  useEffect(() => {
    const loaded = loadStoredRoutineTabsState(tabsStorageKey, defaultTabs);
    setTabsState(loaded);
    setActiveTabId((prev) =>
      loaded.tabs.some((tab) => tab.id === prev) ? prev : (loaded.tabs[0]?.id ?? 'rtab-skin'),
    );
  }, [tabsStorageKey, defaultTabs]);

  function persistTabsState(next: StoredRoutineTabsState) {
    setTabsState(next);
    try {
      window.localStorage.setItem(tabsStorageKey, JSON.stringify(next));
    } catch {
      // Ignore storage errors
    }
  }

  // Assign newly created product to the active editable tab
  useEffect(() => {
    if (!pendingTabAssign) return;
    const match = products.find(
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
  }, [products, pendingTabAssign]);

  const activeTab = useMemo(
    () => tabsState.tabs.find((tab) => tab.id === activeTabId) ?? tabsState.tabs[0],
    [tabsState.tabs, activeTabId],
  );

  const tabProducts = useMemo(() => {
    if (!activeTab) return [];
    return products
      .filter((product) => {
        const mapped = tabsState.itemTabMap[product.id];
        if (mapped && tabsState.tabs.some((tab) => tab.id === mapped)) {
          return mapped === activeTab.id;
        }
        return getFallbackTabIdForCategory(product.category, tabsState.tabs) === activeTab.id;
      })
      .filter((p) => (filterTime === 'all' ? true : getEffectiveTimeOfDay(p) === filterTime))
      .sort((a, b) => a.stepOrder - b.stepOrder);
  }, [products, tabsState.itemTabMap, tabsState.tabs, activeTab, filterTime]);

  const activeCount = products.filter((p) => p.active).length;
  const skinLabel =
    SKIN_TYPE_OPTIONS.find((s) => s.value === profile.skinType)?.label ?? profile.skinType;
  const hairLabel = getHairTypeLabel(profile.hairType);
  const needsWeekdayPicker =
    cadence === 'specific-days' || cadence === 'weekly' || cadence === 'biweekly';

  function resetForm(targetTab?: EditableRoutineTab) {
    const tab = targetTab ?? activeTab;
    setEditingId(null);
    setName('');
    setBrand('');
    setCategory(tab?.defaultCategory ?? 'skincare-am');
    setTimeOfDay(tab?.defaultTime ?? 'morning');
    setCadence('daily');
    setDaysOfWeek([0, 6]);
    setNotes('');
    setReminderEnabled(true);
    setReminderTime('');
    setError('');
  }

  function handleSelectTab(tab: EditableRoutineTab) {
    setActiveTabId(tab.id);
    if (!editingId) {
      setCategory(tab.defaultCategory);
      setTimeOfDay(tab.defaultTime);
    }
    setError('');
  }

  function handleStartRenameTab(tab: EditableRoutineTab) {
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
    const id = `rtab-custom-${Date.now()}`;
    const newTab: EditableRoutineTab = {
      id,
      label: clean,
      defaultCategory: activeTab?.defaultCategory ?? 'skincare-am',
      defaultTime: activeTab?.defaultTime ?? 'morning',
    };
    persistTabsState({
      ...tabsState,
      tabs: [...tabsState.tabs, newTab],
    });
    setActiveTabId(id);
    setAddingNewTab(false);
    setNewTabDraft('');
    if (!editingId) {
      setCategory(newTab.defaultCategory);
      setTimeOfDay(newTab.defaultTime);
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
      if (!editingId) {
        setCategory(remaining[0].defaultCategory);
        setTimeOfDay(remaining[0].defaultTime);
      }
    }
  }

  function startEditing(product: RoutineProduct) {
    setError('');
    setStatusMessage('');
    setEditingId(product.id);
    setName(product.name);
    setBrand(product.brand);
    setCategory(product.category);
    setTimeOfDay(getEffectiveTimeOfDay(product));
    setCadence(product.cadence);
    setDaysOfWeek(product.daysOfWeek.length > 0 ? [...product.daysOfWeek] : [0]);
    setNotes(product.notes);
    setReminderEnabled(product.reminderEnabled !== false);
    setReminderTime(product.reminderTime ?? '');
    editorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function handleTimeOfDayChange(nextTime: RoutineTimeOfDay) {
    setTimeOfDay(nextTime);
    if (nextTime === 'evening' && category === 'skincare-am') {
      setCategory('skincare-pm');
    } else if (nextTime === 'morning' && category === 'skincare-pm') {
      setCategory('skincare-am');
    }
  }

  function handleCategoryChange(nextCategory: ProductCategory) {
    setCategory(nextCategory);
    if (nextCategory === 'skincare-am' || nextCategory === 'spf') {
      setTimeOfDay('morning');
    } else if (nextCategory === 'skincare-pm') {
      setTimeOfDay('evening');
    }
  }

  function toggleWeekday(dayIdx: number) {
    setDaysOfWeek((prev) =>
      prev.includes(dayIdx) ? prev.filter((d) => d !== dayIdx) : [...prev, dayIdx].sort(),
    );
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    setStatusMessage('');

    const trimmed = name.trim();
    if (!trimmed) {
      setError(t('rout.namePh'));
      return;
    }

    if (needsWeekdayPicker && daysOfWeek.length === 0) {
      setError(t('rout.scheduledDaysLabel'));
      return;
    }

    const cleanDays = needsWeekdayPicker ? daysOfWeek : [];
    const cleanTime =
      reminderTime && BLUEPRINT_LIMITS.TIME_PATTERN.test(reminderTime) ? reminderTime : '';

    setSaving(true);
    try {
      if (editingId) {
        await onUpdateProduct(editingId, {
          name: trimmed.slice(0, BLUEPRINT_LIMITS.PRODUCT_NAME_MAX),
          brand: brand.trim().slice(0, BLUEPRINT_LIMITS.BRAND_MAX),
          category,
          timeOfDay,
          cadence,
          daysOfWeek: cleanDays,
          notes: notes.trim().slice(0, BLUEPRINT_LIMITS.PRODUCT_NOTES_MAX),
          isOrganic: false,
          reminderEnabled,
          reminderTime: cleanTime,
        });
        if (activeTab) {
          persistTabsState({
            ...tabsState,
            itemTabMap: {
              ...tabsState.itemTabMap,
              [editingId]: activeTab.id,
            },
          });
        }
        setStatusMessage(`Saved updates to "${trimmed}".`);
        resetForm();
      } else {
        const targetTabId = activeTab?.id ?? 'rtab-skin';
        setPendingTabAssign({ name: trimmed, tabId: targetTabId });
        await onAddProduct({
          name: trimmed.slice(0, BLUEPRINT_LIMITS.PRODUCT_NAME_MAX),
          brand: brand.trim().slice(0, BLUEPRINT_LIMITS.BRAND_MAX),
          category,
          timeOfDay,
          cadence,
          daysOfWeek: cleanDays,
          stepOrder: products.length + 1,
          notes: notes.trim().slice(0, BLUEPRINT_LIMITS.PRODUCT_NOTES_MAX),
          active: true,
          isOrganic: false,
          reminderEnabled,
          reminderTime: cleanTime,
        });
        setStatusMessage(`Added "${trimmed}" to ${activeTab?.label ?? 'your routine'}.`);
        resetForm();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save routine item.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="max-w-[1440px] mx-auto px-6 lg:px-10 py-8 space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-5 border-b border-[#E8DCD6]">
        <div>
          <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-[#2C2225]">
            {t('rout.title')}
          </h1>
          <p className="text-sm sm:text-base text-[#5C4B50] mt-1">
            {t('rout.subtitle', {
              skin: skinLabel,
              hair: hairLabel,
              porosity: profile.hairPorosity,
              scalp: profile.scalpType,
            })}
          </p>
        </div>
        <div className="text-xs sm:text-sm text-[#6B585E] font-medium">
          {t('rout.activeItems', { count: activeCount })} · {t('rout.unlimited')}
        </div>
      </div>

      {/* Editable Tabs Bar */}
      <div className="bg-[#FFFEFD] border border-[#E8DCD6] rounded-xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-serif text-xl sm:text-2xl font-semibold text-[#2C2225]">
              {t('rout.tabsTitle')}
            </h2>
            <p className="text-xs sm:text-sm text-[#6B585E] mt-0.5">{t('rout.tabsSub')}</p>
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
            {t('rout.newTab')}
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2 p-1.5 bg-[#F6EFE9] border border-[#E8DCD6] rounded-xl">
          {tabsState.tabs.map((tab) => {
            const isSelected = activeTab?.id === tab.id;
            const countInTab = products.filter((product) => {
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
                    aria-label={t('rout.renameTab')}
                    className="w-32 px-2 py-1 text-xs sm:text-sm text-[#2C2225] bg-transparent focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="px-2 py-1 text-xs font-semibold text-white bg-[#7C3A4E] rounded-md hover:bg-[#642C3D] cursor-pointer"
                  >
                    {t('rout.saveTab')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setRenamingTabId(null)}
                    aria-label={t('rout.cancel')}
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
                  onClick={() => handleSelectTab(tab)}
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
                      title={t('rout.renameTab')}
                      aria-label={t('rout.renameTab')}
                      className="p-1.5 text-[#6B585E] hover:text-[#7C3A4E] rounded-md cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    {tabsState.tabs.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleDeleteTab(tab.id)}
                        title={t('rout.deleteTab')}
                        aria-label={t('rout.deleteTab')}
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
              placeholder={t('rout.newTabPh')}
              maxLength={32}
              autoFocus
              className="flex-1 px-3.5 py-2 text-sm border border-[#D9C7BE] bg-[#FFFEFD] text-[#2C2225] rounded-lg focus:outline-none focus:border-[#7C3A4E] min-h-[42px]"
            />
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="submit"
                className="px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-[#7C3A4E] rounded-lg hover:bg-[#642C3D] cursor-pointer min-h-[42px]"
              >
                {t('rout.saveTab')}
              </button>
              <button
                type="button"
                onClick={() => {
                  setAddingNewTab(false);
                  setNewTabDraft('');
                }}
                className="px-3 py-2 text-xs sm:text-sm font-medium text-[#5C4B50] bg-[#FFFEFD] border border-[#D9C7BE] rounded-lg hover:bg-[#F6EFE9] cursor-pointer min-h-[42px]"
              >
                {t('rout.cancel')}
              </button>
            </div>
          </form>
        )}
      </div>

      {statusMessage && (
        <div className="px-4 py-3 bg-[#EEF6F1] border border-[#C6DFD0] rounded-lg text-sm text-[#2E6F52] flex items-center justify-between gap-3">
          <span>{statusMessage}</span>
          <button
            type="button"
            onClick={() => setStatusMessage('')}
            aria-label={t('cal.dismiss')}
            className="p-1 text-[#2E6F52] hover:opacity-75 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left: Add / Edit Preferred Product Form for Active Tab */}
        <div
          ref={editorRef}
          className="lg:col-span-4 bg-[#FFFEFD] border border-[#E8DCD6] rounded-xl p-6 space-y-5"
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="font-serif text-2xl font-semibold text-[#2C2225]">
                {editingId
                  ? t('rout.editStepTitle')
                  : t('rout.addToTabTitle', { tab: activeTab?.label ?? '' })}
              </h2>
              <p className="text-xs sm:text-sm text-[#6B585E] mt-0.5">{t('rout.tabsSub')}</p>
            </div>
            {editingId && (
              <button
                type="button"
                onClick={() => resetForm()}
                className="text-xs font-semibold text-[#7C3A4E] hover:underline shrink-0 cursor-pointer py-1"
              >
                {t('rout.cancel')}
              </button>
            )}
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <p className="text-xs text-[#9C2F3E] bg-[#FDF1F2] border border-[#EBC7CC] rounded-lg px-3 py-2">
                {error}
              </p>
            )}

            <div>
              <label
                htmlFor="prod-name"
                className="block text-xs font-semibold text-[#5C4B50] mb-1.5"
              >
                {t('rout.step2Label', { area: activeTab?.label ?? '' })}
              </label>
              <input
                id="prod-name"
                type="text"
                required
                maxLength={BLUEPRINT_LIMITS.PRODUCT_NAME_MAX}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={t('rout.namePh')}
                className="w-full px-3.5 py-2.5 text-sm border border-[#D9C7BE] bg-[#FFFEFD] text-[#2C2225] rounded-lg focus:outline-none focus:border-[#7C3A4E]"
              />
            </div>

            <div>
              <label
                htmlFor="prod-brand"
                className="block text-xs font-semibold text-[#5C4B50] mb-1.5"
              >
                {t('rout.brandLabel')}
              </label>
              <input
                id="prod-brand"
                type="text"
                maxLength={BLUEPRINT_LIMITS.BRAND_MAX}
                value={brand}
                onChange={(e) => setBrand(e.target.value)}
                placeholder={t('rout.brandPh')}
                className="w-full px-3.5 py-2.5 text-sm border border-[#D9C7BE] bg-[#FFFEFD] text-[#2C2225] rounded-lg focus:outline-none focus:border-[#7C3A4E]"
              />
            </div>

            <div>
              <span className="block text-xs font-semibold text-[#5C4B50] mb-1.5">
                {t('rout.timeOfDayLabel')}
              </span>
              <div className="grid grid-cols-3 gap-1.5 p-1 bg-[#F6EFE9] border border-[#E8DCD6] rounded-lg">
                {(['morning', 'evening', 'anytime'] as const).map((timeId) => (
                  <button
                    key={timeId}
                    type="button"
                    onClick={() => handleTimeOfDayChange(timeId)}
                    className={`py-2 px-2 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                      timeOfDay === timeId
                        ? 'bg-[#FFFEFD] text-[#7C3A4E] shadow-xs'
                        : 'text-[#6B585E] hover:text-[#2C2225]'
                    }`}
                  >
                    {t(`time.${timeId}` as TranslationKey)}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="prod-cat"
                  className="block text-xs font-semibold text-[#5C4B50] mb-1.5"
                >
                  {t('rout.typeSuffix', { area: activeTab?.label ?? '' })}
                </label>
                <select
                  id="prod-cat"
                  value={category}
                  onChange={(e) => handleCategoryChange(e.target.value as ProductCategory)}
                  className="w-full px-3 py-2.5 text-xs sm:text-sm font-medium border border-[#D9C7BE] rounded-lg bg-[#FFFEFD] text-[#2C2225] focus:outline-none focus:border-[#7C3A4E]"
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {t(`cat.${c}` as TranslationKey)}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="prod-cadence"
                  className="block text-xs font-semibold text-[#5C4B50] mb-1.5"
                >
                  {t('rout.frequencyLabel')}
                </label>
                <select
                  id="prod-cadence"
                  value={cadence}
                  onChange={(e) => setCadence(e.target.value as CadenceType)}
                  className="w-full px-3 py-2.5 text-xs sm:text-sm font-medium border border-[#D9C7BE] rounded-lg bg-[#FFFEFD] text-[#2C2225] focus:outline-none focus:border-[#7C3A4E]"
                >
                  {Object.keys(CADENCE_LABELS).map((k) => (
                    <option key={k} value={k}>
                      {t(`cadence.${k}` as TranslationKey)}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {needsWeekdayPicker && (
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#5C4B50]">
                    {t('rout.scheduledDaysLabel')}
                  </span>
                  <div className="flex items-center gap-2 text-[11px] font-medium text-[#7C3A4E]">
                    <button
                      type="button"
                      onClick={() => setDaysOfWeek([0, 6])}
                      className="hover:underline cursor-pointer"
                    >
                      {t('rout.weekends')}
                    </button>
                    <span aria-hidden="true" className="text-[#C9B7B0]">
                      ·
                    </span>
                    <button
                      type="button"
                      onClick={() => setDaysOfWeek([1])}
                      className="hover:underline cursor-pointer"
                    >
                      {t('rout.mondays')}
                    </button>
                    <span aria-hidden="true" className="text-[#C9B7B0]">
                      ·
                    </span>
                    <button
                      type="button"
                      onClick={() => setDaysOfWeek([1, 3, 5])}
                      className="hover:underline cursor-pointer"
                    >
                      {t('rout.monWedFri')}
                    </button>
                  </div>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {WEEKDAY_INDICES.map((idx) => {
                    const active = daysOfWeek.includes(idx);
                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => toggleWeekday(idx)}
                        className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#7C3A4E] text-white border-[#7C3A4E]'
                            : 'bg-[#FFFEFD] text-[#5C4B50] border-[#D9C7BE] hover:border-[#7C3A4E]'
                        }`}
                      >
                        {t(`day.short.${idx}` as TranslationKey)}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div>
              <label
                htmlFor="prod-notes"
                className="block text-xs font-semibold text-[#5C4B50] mb-1.5"
              >
                {t('rout.personalNotes')}
              </label>
              <textarea
                id="prod-notes"
                rows={2}
                maxLength={BLUEPRINT_LIMITS.PRODUCT_NOTES_MAX}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder={t('rout.notesPh')}
                className="w-full px-3.5 py-2.5 text-sm border border-[#D9C7BE] bg-[#FFFEFD] text-[#2C2225] rounded-lg focus:outline-none focus:border-[#7C3A4E]"
              />
            </div>

            <div className="p-3 bg-[#F9F4F0] border border-[#E8DCD6] rounded-lg space-y-2.5">
              <label className="flex items-center justify-between gap-2 text-xs font-semibold text-[#5C4B50] cursor-pointer">
                <span>{t('rout.sendReminderLabel')}</span>
                <input
                  type="checkbox"
                  checked={reminderEnabled}
                  onChange={(e) => setReminderEnabled(e.target.checked)}
                  className="w-4 h-4 accent-[#7C3A4E] rounded"
                />
              </label>
              {reminderEnabled && (
                <div className="flex items-center justify-between gap-3">
                  <label htmlFor="prod-rem-time" className="text-xs text-[#6B585E]">
                    {t('rout.reminderTimeOpt')}
                  </label>
                  <input
                    id="prod-rem-time"
                    type="time"
                    value={reminderTime}
                    onChange={(e) => setReminderTime(e.target.value)}
                    className="px-2.5 py-1.5 text-xs border border-[#D9C7BE] bg-[#FFFEFD] text-[#2C2225] rounded-md focus:outline-none focus:border-[#7C3A4E]"
                  />
                </div>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="submit"
                disabled={saving}
                className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 px-4 text-sm font-semibold text-white bg-[#7C3A4E] rounded-lg hover:bg-[#642C3D] disabled:opacity-50 transition-colors cursor-pointer min-h-[44px]"
              >
                {editingId ? (
                  <>{saving ? t('rout.saving') : t('rout.saveChanges')}</>
                ) : (
                  <>
                    <Plus className="w-4 h-4" aria-hidden="true" />
                    {saving ? t('rout.adding') : t('rout.addToRoutine')}
                  </>
                )}
              </button>
              {editingId && (
                <button
                  type="button"
                  onClick={() => resetForm()}
                  className="py-2.5 px-4 text-sm font-medium text-[#5C4B50] bg-[#F6EFE9] border border-[#D9C7BE] rounded-lg hover:bg-[#EFE4DD] transition-colors cursor-pointer min-h-[44px]"
                >
                  {t('rout.cancel')}
                </button>
              )}
            </div>
          </form>
        </div>

        {/* Right: Editorial Photos Banner + Saved Preferred Products in Active Editable Tab */}
        <div className="lg:col-span-8 space-y-5">
          <div className="bg-[#FFFEFD] border border-[#E8DCD6] rounded-xl overflow-hidden grid grid-cols-1 sm:grid-cols-12 items-stretch">
            <div className="sm:col-span-6 bg-[#F6EFE9] p-2.5 grid grid-cols-2 gap-2">
              {ritualImgFailed ? (
                <div className="aspect-[3/4] w-full rounded-lg bg-[#EFE4DD] flex flex-col items-center justify-center p-4 text-center">
                  <Droplets className="w-6 h-6 text-[#7C3A4E] mb-2" aria-hidden="true" />
                  <span className="font-serif text-sm text-[#2C2225]">{t('rout.areaSkin')}</span>
                </div>
              ) : (
                <img
                  src="/images/asian_eyebrow_hydrafacial_1797417226816.jpg"
                  alt="Relaxed Asian woman receiving gentle eyebrow shaping during a warm facial steaming and hydrating skincare session"
                  referrerPolicy="no-referrer"
                  onError={() => setRitualImgFailed(true)}
                  className="aspect-[3/4] w-full h-full object-cover rounded-lg"
                />
              )}
              {oilImgFailed ? (
                <div className="aspect-[3/4] w-full rounded-lg bg-[#EFE4DD] flex flex-col items-center justify-center p-4 text-center">
                  <Droplets className="w-6 h-6 text-[#7C3A4E] mb-2" aria-hidden="true" />
                  <span className="font-serif text-sm text-[#2C2225]">{t('rout.areaSpa')}</span>
                </div>
              ) : (
                <img
                  src="/images/smiling_lady_neck_oil_1797417227110.jpg"
                  alt="Smiling woman gently massaging botanical oil onto her neck and shoulders in a cream linen wrap"
                  referrerPolicy="no-referrer"
                  onError={() => setOilImgFailed(true)}
                  className="aspect-[3/4] w-full h-full object-cover rounded-lg"
                />
              )}
            </div>
            <div className="sm:col-span-6 p-5 sm:p-6 flex flex-col justify-center space-y-3">
              <p className="text-xs text-[#6B585E]">{t('rout.scheduleBannerSub')}</p>
              <h2 className="font-serif text-2xl font-semibold text-[#2C2225]">
                {t('rout.scheduleBannerTitle')}
              </h2>
              <p className="text-sm text-[#5C4B50] leading-relaxed">
                {t('rout.scheduleBannerDesc')}
              </p>
              <div className="flex flex-wrap gap-2 pt-1">
                {tabsState.tabs.map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      handleSelectTab(tab);
                      resetForm(tab);
                      editorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                    }}
                    className={`inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors cursor-pointer ${
                      activeTab?.id === tab.id
                        ? 'text-white bg-[#7C3A4E] border-[#7C3A4E]'
                        : 'text-[#7C3A4E] bg-[#FBF0F2] border-[#E2C8D0] hover:bg-[#F5E1E6]'
                    }`}
                  >
                    <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Time of Day Filter for Active Tab */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-1 p-1 bg-[#F6EFE9] border border-[#E8DCD6] rounded-lg">
              {(
                [
                  { id: 'all', label: t('rout.allTimes') },
                  { id: 'morning', label: t('time.morning') },
                  { id: 'evening', label: t('time.evening') },
                  { id: 'anytime', label: t('time.anytime') },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setFilterTime(opt.id)}
                  className={`px-3 py-1.5 text-xs sm:text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    filterTime === opt.id
                      ? 'bg-[#FFFEFD] text-[#2C2225] shadow-xs'
                      : 'text-[#6B585E] hover:text-[#2C2225]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {tabProducts.length === 0 ? (
            <div className="p-10 bg-[#FFFEFD] border border-[#E8DCD6] rounded-xl text-center space-y-2.5">
              <p className="font-serif text-xl font-semibold text-[#2C2225]">
                {t('rout.emptyTabTitle', { tab: activeTab?.label ?? '' })}
              </p>
              <p className="text-sm text-[#6B585E] max-w-md mx-auto">{t('rout.emptyTabDesc')}</p>
            </div>
          ) : (
            <div className="bg-[#FFFEFD] border border-[#E8DCD6] rounded-xl divide-y divide-[#EFE4DD] overflow-hidden">
              {tabProducts.map((product) => {
                const effTime = getEffectiveTimeOfDay(product);
                const isBeingEdited = editingId === product.id;
                return (
                  <div
                    key={product.id}
                    className={`p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-colors ${
                      isBeingEdited ? 'bg-[#FBF0F2]/80' : 'hover:bg-[#FAF4EF]/70'
                    }`}
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <h3
                          className={`text-sm sm:text-base font-semibold ${
                            product.active ? 'text-[#2C2225]' : 'text-[#A08E93] line-through'
                          }`}
                        >
                          {product.name}
                        </h3>
                        {product.brand && (
                          <span className="text-xs text-[#6B585E]">· {product.brand}</span>
                        )}
                      </div>
                      <p className="text-xs sm:text-sm text-[#6B585E]">
                        <span className="font-medium text-[#7C3A4E]">
                          {t(`time.${effTime}` as TranslationKey)}
                        </span>
                        <span aria-hidden="true"> · </span>
                        <span>{t(`cat.${product.category}` as TranslationKey)}</span>
                        <span aria-hidden="true"> · </span>
                        <span>{t(`cadence.${product.cadence}` as TranslationKey)}</span>
                        {product.daysOfWeek.length > 0 && (
                          <span>
                            {' '}
                            (
                            {product.daysOfWeek
                              .map((d) => t(`day.short.${d}` as TranslationKey))
                              .join(', ')}
                            )
                          </span>
                        )}
                      </p>
                      {product.notes && (
                        <p className="text-xs sm:text-sm text-[#5C4B50] pt-0.5">{product.notes}</p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => startEditing(product)}
                        className="inline-flex items-center gap-1.5 px-3 py-2 text-xs sm:text-sm font-medium text-[#2C2225] bg-[#F9F4F0] border border-[#D9C7BE] rounded-lg hover:bg-[#EFE4DD] transition-colors cursor-pointer min-h-[40px]"
                      >
                        <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                        {t('rout.edit')}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          void onToggleReminder(product, product.reminderEnabled === false)
                        }
                        aria-label={
                          product.reminderEnabled === false
                            ? `Enable reminder for ${product.name}`
                            : `Mute reminder for ${product.name}`
                        }
                        className={`inline-flex items-center gap-1 px-3 py-2 text-xs font-medium rounded-lg border transition-colors cursor-pointer min-h-[40px] ${
                          product.reminderEnabled === false
                            ? 'border-[#E8DCD6] text-[#8A767B] bg-[#F9F4F0]'
                            : 'border-[#E2C8D0] text-[#7C3A4E] bg-[#FBF0F2]'
                        }`}
                      >
                        {product.reminderEnabled === false ? (
                          <BellOff className="w-3.5 h-3.5" aria-hidden="true" />
                        ) : (
                          <Bell className="w-3.5 h-3.5" aria-hidden="true" />
                        )}
                        <span>
                          {product.reminderEnabled === false
                            ? t('rout.muted')
                            : product.reminderTime &&
                                BLUEPRINT_LIMITS.TIME_PATTERN.test(product.reminderTime)
                              ? product.reminderTime
                              : getDefaultReminderTimeForProduct(
                                  product.category,
                                  profile.reminderPreferences,
                                  effTime,
                                )}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void onToggleActive(product)}
                        className={`px-3.5 py-2 text-xs sm:text-sm font-medium rounded-lg border transition-colors cursor-pointer min-h-[40px] ${
                          product.active
                            ? 'border-[#D9C7BE] text-[#5C4B50] hover:bg-[#F6EFE9]'
                            : 'border-[#7C3A4E]/40 text-[#7C3A4E] bg-[#FBF0F2] hover:bg-[#F6E4E8]'
                        }`}
                      >
                        {product.active ? t('rout.pause') : t('rout.resume')}
                      </button>
                      <button
                        type="button"
                        aria-label={`Remove ${product.name}`}
                        onClick={() => {
                          if (editingId === product.id) resetForm();
                          void onDeleteProduct(product.id);
                        }}
                        className="p-2.5 text-[#8A767B] hover:text-[#9C2F3E] rounded-lg transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
