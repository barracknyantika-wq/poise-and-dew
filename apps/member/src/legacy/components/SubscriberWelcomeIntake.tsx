import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Droplets,
  Heart,
  Scissors,
  ShieldAlert,
  Sparkles,
  User,
} from 'lucide-react';
import { HAIR_PATTERN_OPTIONS } from '../../data/careCatalog';
import { useLanguage } from '../../i18n/LanguageContext';
import type { TranslationKey } from '../../i18n/en';
import type { HairPorosity, HairType, ScalpType, SkinType } from '../../types/beauty';

export type NailType = 'strong' | 'soft' | 'brittle' | 'ridged' | 'enhanced';

export type TreatmentFrequency =
  'daily' | 'alternate' | 'biweekly' | 'weekly' | 'fortnightly' | 'monthly';

export interface WelcomeIntakeData {
  displayName: string;
  skinType: SkinType;
  hairType: HairType;
  hairPorosity: HairPorosity;
  scalpType: ScalpType;
  nailType: NailType;
  hairFrequency: TreatmentFrequency;
  nailFrequency: TreatmentFrequency;
  conditions: string[];
  conditionNote: string;
  goals: string[];
  completed: boolean;
}

export const DEFAULT_WELCOME_INTAKE: WelcomeIntakeData = {
  displayName: '',
  skinType: 'combination',
  hairType: '3b',
  hairPorosity: 'medium',
  scalpType: 'balanced',
  nailType: 'strong',
  hairFrequency: 'weekly',
  nailFrequency: 'weekly',
  conditions: [],
  conditionNote: '',
  goals: [],
  completed: false,
};

export const WELCOME_GOALS: {
  id: string;
  canonical: string;
  labelKey: TranslationKey;
}[] = [
  {
    id: 'calendar',
    canonical: 'Have a personalized beauty calendar',
    labelKey: 'welcome.goal.1',
  },
  {
    id: 'regimen',
    canonical: 'Track the best personal beauty regimen',
    labelKey: 'welcome.goal.2',
  },
  {
    id: 'schedule',
    canonical: 'Keep an organized schedule of reminders, beauty care history & appointments',
    labelKey: 'welcome.goal.3',
  },
  {
    id: 'consistency',
    canonical: 'Maintain consistency in beauty routines',
    labelKey: 'welcome.goal.4',
  },
  {
    id: 'community',
    canonical: 'Join the Poise and Dew community & share beauty hacks and interests',
    labelKey: 'welcome.goal.5',
  },
  {
    id: 'performance',
    canonical: 'Monitor beauty products efficiency and performance',
    labelKey: 'welcome.goal.6',
  },
  {
    id: 'elegant',
    canonical: 'Maintain an elegant and classy personalised routine',
    labelKey: 'welcome.goal.7',
  },
];

const SKIN_CHOICES: {
  value: SkinType;
  labelKey: TranslationKey;
  descKey: TranslationKey;
}[] = [
  { value: 'normal', labelKey: 'welcome.skin.normal', descKey: 'welcome.skin.normalDesc' },
  { value: 'dry', labelKey: 'welcome.skin.dry', descKey: 'welcome.skin.dryDesc' },
  { value: 'oily', labelKey: 'welcome.skin.oily', descKey: 'welcome.skin.oilyDesc' },
  {
    value: 'combination',
    labelKey: 'welcome.skin.combination',
    descKey: 'welcome.skin.combinationDesc',
  },
  { value: 'sensitive', labelKey: 'welcome.skin.sensitive', descKey: 'welcome.skin.sensitiveDesc' },
  {
    value: 'acne-prone',
    labelKey: 'welcome.skin.acneProne',
    descKey: 'welcome.skin.acneProneDesc',
  },
  { value: 'mature', labelKey: 'welcome.skin.mature', descKey: 'welcome.skin.matureDesc' },
];

const POROSITY_CHOICES: { value: HairPorosity; labelKey: TranslationKey }[] = [
  { value: 'low', labelKey: 'welcome.porosity.low' },
  { value: 'medium', labelKey: 'welcome.porosity.medium' },
  { value: 'high', labelKey: 'welcome.porosity.high' },
];

const SCALP_CHOICES: { value: ScalpType; labelKey: TranslationKey }[] = [
  { value: 'balanced', labelKey: 'welcome.scalp.balanced' },
  { value: 'oily', labelKey: 'welcome.scalp.oily' },
  { value: 'dry', labelKey: 'welcome.scalp.dry' },
  { value: 'flaky', labelKey: 'welcome.scalp.flaky' },
  { value: 'sensitive', labelKey: 'welcome.scalp.sensitive' },
];

export const NAIL_TYPE_OPTIONS: {
  value: NailType;
  canonical: string;
  labelKey: TranslationKey;
}[] = [
  { value: 'strong', canonical: 'Natural & Strong Nails', labelKey: 'welcome.nail.strong' },
  { value: 'soft', canonical: 'Thin, Soft or Peeling Nails', labelKey: 'welcome.nail.soft' },
  {
    value: 'brittle',
    canonical: 'Dry, Brittle or Splitting Nails',
    labelKey: 'welcome.nail.brittle',
  },
  { value: 'ridged', canonical: 'Ridged or Slow-Growing Nails', labelKey: 'welcome.nail.ridged' },
  {
    value: 'enhanced',
    canonical: 'Gel, Acrylic or Dip-Treated Nails',
    labelKey: 'welcome.nail.enhanced',
  },
];

export const TREATMENT_FREQUENCY_OPTIONS: {
  value: TreatmentFrequency;
  canonical: string;
  labelKey: TranslationKey;
}[] = [
  { value: 'daily', canonical: 'Every day', labelKey: 'welcome.freq.daily' },
  { value: 'alternate', canonical: 'Every other day', labelKey: 'welcome.freq.alternate' },
  { value: 'biweekly', canonical: 'Twice a week', labelKey: 'welcome.freq.biweekly' },
  { value: 'weekly', canonical: 'Once a week', labelKey: 'welcome.freq.weekly' },
  { value: 'fortnightly', canonical: 'Every 2 weeks', labelKey: 'welcome.freq.fortnightly' },
  { value: 'monthly', canonical: 'Once a month', labelKey: 'welcome.freq.monthly' },
];

export const UNDERLYING_CONDITIONS = {
  skin: [
    'Eczema / Atopic Dermatitis',
    'Psoriasis or Seborrheic Dermatitis',
    'Rosacea or Chronic Facial Redness',
    'Cystic or Hormonal Acne History',
    'Melasma or Post-Inflammatory Marks',
    'Contact Allergies / Fragrance Sensitivity',
    'Prior Prescription Retinoids or Isotretinoin',
  ],
  hair: [
    'Alopecia, Traction or Patchy Hair Loss',
    'Post-Partum or Thyroid-Related Shedding',
    'Chronic Scalp Flaking / Seborrheic Scalp',
    'Chemical, Relaxer or Bleach Breakage',
  ],
  nail: [
    'Onycholysis (Nail Plate Lifting)',
    'Fungal Nail Sensitivity',
    'Chronic Nail Splitting / Peeling',
    'Eczema / Dermatitis Around Cuticles',
    'Paronychia / Cuticle Inflammation',
  ],
} as const;

interface SubscriberWelcomeIntakeProps {
  initialIntake: WelcomeIntakeData;
  onSaveIntake: (data: WelcomeIntakeData) => void;
  onExploreSlides: () => void;
  onEnterApp?: () => void;
  mode?: 'onboarding' | 'editor';
  onCloseEditor?: () => void;
}

export function SubscriberWelcomeIntake({
  initialIntake,
  onSaveIntake,
  onExploreSlides,
  onEnterApp,
  mode = 'onboarding',
  onCloseEditor,
}: SubscriberWelcomeIntakeProps) {
  const { t, dir } = useLanguage();

  // 0 = Welcome Cover, 1 = Name, 2 = Skin, 3 = Hair & Nails, 4 = Frequency, 5 = Conditions, 6 = Goals, 7 = Ready Summary
  const [step, setStep] = useState<number>(() => {
    if (mode === 'editor') return 1;
    return 0;
  });

  const [name, setName] = useState(initialIntake.displayName || '');
  const [skinType, setSkinType] = useState<SkinType>(initialIntake.skinType || 'combination');
  const [hairType, setHairType] = useState<HairType>(initialIntake.hairType || '3b');
  const [hairPorosity, setHairPorosity] = useState<HairPorosity>(
    initialIntake.hairPorosity || 'medium',
  );
  const [scalpType, setScalpType] = useState<ScalpType>(initialIntake.scalpType || 'balanced');
  const [nailType, setNailType] = useState<NailType>(initialIntake.nailType || 'strong');
  const [hairFrequency, setHairFrequency] = useState<TreatmentFrequency>(
    initialIntake.hairFrequency || 'weekly',
  );
  const [nailFrequency, setNailFrequency] = useState<TreatmentFrequency>(
    initialIntake.nailFrequency || 'weekly',
  );
  const [conditions, setConditions] = useState<string[]>(initialIntake.conditions || []);
  const [conditionNote, setConditionNote] = useState(initialIntake.conditionNote || '');
  const [selectedGoals, setSelectedGoals] = useState<string[]>(() =>
    initialIntake.goals.length > 0
      ? initialIntake.goals
      : [WELCOME_GOALS[0].canonical, WELCOME_GOALS[3].canonical],
  );
  const [coverImgFailed, setCoverImgFailed] = useState(false);

  useEffect(() => {
    if (!name && initialIntake.displayName && initialIntake.displayName !== 'Guest Preview') {
      setName(initialIntake.displayName);
    }
  }, [initialIntake.displayName, name]);

  const trimmedName = name.trim();
  const displayGreetingName = trimmedName || t('welcome.readyDefaultName');

  const selectedSkinMeta = useMemo(
    () => SKIN_CHOICES.find((c) => c.value === skinType) ?? SKIN_CHOICES[3],
    [skinType],
  );

  const selectedNailMeta = useMemo(
    () => NAIL_TYPE_OPTIONS.find((n) => n.value === nailType) ?? NAIL_TYPE_OPTIONS[0],
    [nailType],
  );

  const selectedHairFreqMeta = useMemo(
    () =>
      TREATMENT_FREQUENCY_OPTIONS.find((f) => f.value === hairFrequency) ??
      TREATMENT_FREQUENCY_OPTIONS[3],
    [hairFrequency],
  );

  const selectedNailFreqMeta = useMemo(
    () =>
      TREATMENT_FREQUENCY_OPTIONS.find((f) => f.value === nailFrequency) ??
      TREATMENT_FREQUENCY_OPTIONS[3],
    [nailFrequency],
  );

  const stepTabs = useMemo(
    () => [
      { idx: 0, label: t('welcome.step0Label') },
      { idx: 1, label: t('welcome.step1Label') },
      { idx: 2, label: t('welcome.step2Label') },
      { idx: 3, label: t('welcome.step3Label') },
      { idx: 4, label: t('welcome.step4Label') },
      { idx: 5, label: t('welcome.step5Label') },
      { idx: 6, label: t('welcome.step6Label') },
      { idx: 7, label: t('welcome.step7Label') },
    ],
    [t],
  );

  function buildPayload(
    completedFlag: boolean,
    overrides?: Partial<WelcomeIntakeData>,
  ): WelcomeIntakeData {
    return {
      displayName: trimmedName,
      skinType,
      hairType,
      hairPorosity,
      scalpType,
      nailType,
      hairFrequency,
      nailFrequency,
      conditions,
      conditionNote: conditionNote.trim().slice(0, 80),
      goals: selectedGoals,
      completed: completedFlag,
      ...overrides,
    };
  }

  function handleNameSubmit(e: FormEvent) {
    e.preventDefault();
    onSaveIntake(buildPayload(false));
    setStep(2);
  }

  function handleSelectSkin(value: SkinType) {
    setSkinType(value);
    onSaveIntake(buildPayload(false, { skinType: value }));
  }

  function toggleCondition(item: string) {
    setConditions((prev) => {
      const next = prev.includes(item) ? prev.filter((c) => c !== item) : [...prev, item];
      onSaveIntake(buildPayload(false, { conditions: next }));
      return next;
    });
  }

  function handleSelectNoConditions() {
    setConditions([]);
    setConditionNote('');
    onSaveIntake(buildPayload(false, { conditions: [], conditionNote: '' }));
  }

  function toggleGoal(canonical: string) {
    setSelectedGoals((prev) => {
      const next = prev.includes(canonical)
        ? prev.filter((item) => item !== canonical)
        : [...prev, canonical];
      onSaveIntake(buildPayload(false, { goals: next }));
      return next;
    });
  }

  function handleSelectAllGoals() {
    const all = WELCOME_GOALS.map((g) => g.canonical);
    setSelectedGoals(all);
    onSaveIntake(buildPayload(false, { goals: all }));
  }

  function handleClearGoals() {
    setSelectedGoals([]);
    onSaveIntake(buildPayload(false, { goals: [] }));
  }

  function handleCompleteWelcome() {
    onSaveIntake(buildPayload(true));
    setStep(7);
  }

  const translateOffset = dir === 'rtl' ? step * 100 : -(step * 100);
  const progressPercent = ((step + 1) / 8) * 100;
  const hasConditionsSelected = conditions.length > 0 || conditionNote.trim().length > 0;

  return (
    <section
      aria-label={t('welcome.badge')}
      className={
        mode === 'editor'
          ? 'w-full'
          : 'border-b border-[#E8DCD6] bg-gradient-to-b from-[#FBF0F2]/80 via-[#F7EFEA] to-[#FDF9F6]'
      }
    >
      <div
        className={mode === 'editor' ? 'w-full' : 'max-w-[1140px] mx-auto px-6 lg:px-10 pt-8 pb-10'}
      >
        <div className="bg-[#FFFEFD] border border-[#E6D7D0] rounded-2xl overflow-hidden shadow-sm">
          {/* Top Animated Progress & Stepper Bar */}
          <div className="bg-[#FAF4EF] border-b border-[#EFE4DD]">
            <div className="h-1 w-full bg-[#EFE4DD] overflow-hidden">
              <div
                className="h-full bg-[#7C3A4E] transition-all duration-500 ease-out"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
            <div className="px-5 sm:px-7 py-3.5 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <img
                  src="/images/poise_dew_realistic_emblem_1797142732939.jpg"
                  alt="Poise and Dew emblem"
                  referrerPolicy="no-referrer"
                  className="w-7 h-7 rounded-full object-cover border border-[#E2D4CC]"
                />
                <span className="text-xs font-semibold text-[#7C3A4E] tracking-wide">
                  {t('welcome.badge')}
                </span>
              </div>

              <div
                className="flex flex-wrap items-center gap-1.5"
                role="tablist"
                aria-label={t('welcome.badge')}
              >
                {stepTabs.map((item) => {
                  const active = step === item.idx;
                  const passed = step > item.idx;
                  return (
                    <button
                      key={item.idx}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setStep(item.idx)}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-all cursor-pointer ${
                        active
                          ? 'bg-[#7C3A4E] text-white shadow-2xs'
                          : passed
                            ? 'bg-[#EAF3EE] text-[#2E6F52] hover:bg-[#DDECE4]'
                            : 'bg-[#FFFEFD] text-[#6B585E] border border-[#E5D7D0] hover:text-[#2C2225]'
                      }`}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Smooth Animated Horizontal Slide Track (8 panels) */}
          <div className="relative overflow-hidden">
            <div
              className="flex transition-transform duration-700 ease-out items-stretch"
              style={{ transform: `translateX(${translateOffset}%)` }}
            >
              {/* STEP 0: Animated Welcome Opening */}
              <div className="w-full shrink-0 grid grid-cols-1 lg:grid-cols-12 items-stretch">
                <div className="lg:col-span-5 bg-[#F6EFE9] relative min-h-[240px] lg:min-h-[380px]">
                  {coverImgFailed ? (
                    <div className="h-full w-full flex flex-col items-center justify-center p-8 text-center">
                      <Sparkles className="w-8 h-8 text-[#7C3A4E] mb-2" aria-hidden="true" />
                      <p className="font-serif text-2xl text-[#2C2225]">Poise and Dew</p>
                    </div>
                  ) : (
                    <img
                      src="/images/welcome_manicure_trio_1797251324029.jpg"
                      alt="An African woman, a European woman, and a Caucasian woman smiling together in a sunlit spa while having their nails manicured"
                      referrerPolicy="no-referrer"
                      onError={() => setCoverImgFailed(true)}
                      className="h-full w-full aspect-[4/3] lg:aspect-auto object-cover"
                    />
                  )}
                </div>

                <div className="lg:col-span-7 p-6 sm:p-8 lg:p-10 flex flex-col justify-between space-y-6">
                  <div className="space-y-4">
                    <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#7C3A4E]">
                      <Sparkles className="w-3.5 h-3.5 animate-pulse" aria-hidden="true" />
                      <span>{t('welcome.badge')}</span>
                    </div>
                    <h1 className="font-serif text-3xl sm:text-4xl lg:text-[42px] font-semibold text-[#2C2225] leading-[1.12]">
                      {t('welcome.title')}
                    </h1>
                    <p className="text-sm sm:text-base text-[#5C4B50] leading-relaxed max-w-xl">
                      {t('welcome.subtitle')}
                    </p>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 pt-1">
                    <button
                      type="button"
                      onClick={() => setStep(1)}
                      className="text-start p-3 rounded-xl bg-[#FAF4EF] border border-[#E8DCD6] hover:border-[#7C3A4E] transition-colors cursor-pointer"
                    >
                      <User className="w-4 h-4 text-[#7C3A4E] mb-1" aria-hidden="true" />
                      <p className="text-xs font-semibold text-[#2C2225]">
                        {t('welcome.step1Label')}
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => setStep(2)}
                      className="text-start p-3 rounded-xl bg-[#FAF4EF] border border-[#E8DCD6] hover:border-[#7C3A4E] transition-colors cursor-pointer"
                    >
                      <Droplets className="w-4 h-4 text-[#7C3A4E] mb-1" aria-hidden="true" />
                      <p className="text-xs font-semibold text-[#2C2225]">
                        {t('welcome.step2Label')}
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => setStep(3)}
                      className="text-start p-3 rounded-xl bg-[#FAF4EF] border border-[#E8DCD6] hover:border-[#7C3A4E] transition-colors cursor-pointer"
                    >
                      <Scissors className="w-4 h-4 text-[#7C3A4E] mb-1" aria-hidden="true" />
                      <p className="text-xs font-semibold text-[#2C2225]">
                        {t('welcome.step3Label')}
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => setStep(4)}
                      className="text-start p-3 rounded-xl bg-[#FAF4EF] border border-[#E8DCD6] hover:border-[#7C3A4E] transition-colors cursor-pointer"
                    >
                      <Clock className="w-4 h-4 text-[#7C3A4E] mb-1" aria-hidden="true" />
                      <p className="text-xs font-semibold text-[#2C2225]">
                        {t('welcome.step4Label')}
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => setStep(5)}
                      className="text-start p-3 rounded-xl bg-[#FAF4EF] border border-[#E8DCD6] hover:border-[#7C3A4E] transition-colors cursor-pointer"
                    >
                      <ShieldAlert className="w-4 h-4 text-[#7C3A4E] mb-1" aria-hidden="true" />
                      <p className="text-xs font-semibold text-[#2C2225]">
                        {t('welcome.step5Label')}
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => setStep(6)}
                      className="text-start p-3 rounded-xl bg-[#FAF4EF] border border-[#E8DCD6] hover:border-[#7C3A4E] transition-colors cursor-pointer"
                    >
                      <Heart className="w-4 h-4 text-[#7C3A4E] mb-1" aria-hidden="true" />
                      <p className="text-xs font-semibold text-[#2C2225]">
                        {t('welcome.step6Label')}
                      </p>
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-[#EFE4DD]">
                    <button
                      type="button"
                      onClick={() => setStep(1)}
                      className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-[#7C3A4E] rounded-lg hover:bg-[#642C3D] transition-colors cursor-pointer min-h-[44px]"
                    >
                      <span>{t('welcome.beginBtn')}</span>
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </button>
                    {mode === 'onboarding' && (
                      <button
                        type="button"
                        onClick={onEnterApp}
                        className="text-xs font-medium text-[#6B585E] hover:text-[#2C2225] underline underline-offset-4 cursor-pointer py-2"
                      >
                        {t('welcome.skipToSub')}
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* STEP 1: Question 1 — Name */}
              <div className="w-full shrink-0 p-6 sm:p-8 lg:p-10 flex flex-col justify-between">
                <form
                  onSubmit={handleNameSubmit}
                  className="max-w-2xl mx-auto w-full flex-1 flex flex-col justify-between space-y-6"
                >
                  <div className="space-y-4">
                    <p className="text-xs font-semibold text-[#7C3A4E]">
                      {t('welcome.stepOf', { step: 1 })}
                    </p>
                    <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-[#2C2225]">
                      {t('welcome.q1Title')}
                    </h2>
                    <p className="text-sm sm:text-base text-[#5C4B50]">{t('welcome.q1Sub')}</p>

                    <div className="pt-2 space-y-3">
                      <label htmlFor="welcome-subscriber-name" className="sr-only">
                        {t('welcome.q1Title')}
                      </label>
                      <input
                        id="welcome-subscriber-name"
                        type="text"
                        maxLength={80}
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder={t('welcome.namePh')}
                        className="w-full px-4 py-3.5 text-base bg-[#FDF9F6] border border-[#D9C7C0] rounded-xl text-[#2C2225] placeholder:text-[#9A858C] focus:outline-hidden focus:border-[#7C3A4E]"
                      />
                      {trimmedName && (
                        <p className="text-sm font-medium text-[#2E6F52] bg-[#EAF3EE] border border-[#C6DFD1] rounded-lg px-4 py-2.5 transition-opacity">
                          {t('welcome.nameGreeting', { name: trimmedName })}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-[#EFE4DD]">
                    <button
                      type="button"
                      onClick={() => setStep(0)}
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs sm:text-sm font-medium text-[#6B585E] hover:text-[#2C2225] cursor-pointer min-h-[44px]"
                    >
                      <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                      {t('welcome.back')}
                    </button>
                    <button
                      type="submit"
                      className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#7C3A4E] rounded-lg hover:bg-[#642C3D] transition-colors cursor-pointer min-h-[44px]"
                    >
                      <span>{t('welcome.nextSkin')}</span>
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                </form>
              </div>

              {/* STEP 2: Question 2 — Skin Type */}
              <div className="w-full shrink-0 p-6 sm:p-8 lg:p-10 flex flex-col justify-between">
                <div className="max-w-4xl mx-auto w-full flex-1 flex flex-col justify-between space-y-6">
                  <div className="space-y-3">
                    <p className="text-xs font-semibold text-[#7C3A4E]">
                      {t('welcome.stepOf', { step: 2 })}
                    </p>
                    <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-[#2C2225]">
                      {t('welcome.q2Title')}
                    </h2>
                    <p className="text-sm sm:text-base text-[#5C4B50]">{t('welcome.q2Sub')}</p>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 pt-2">
                      {SKIN_CHOICES.map((option) => {
                        const selected = skinType === option.value;
                        return (
                          <button
                            key={option.value}
                            type="button"
                            onClick={() => handleSelectSkin(option.value)}
                            className={`text-start p-4 rounded-xl border transition-all cursor-pointer ${
                              selected
                                ? 'bg-[#FBF0F2] border-[#7C3A4E] ring-1 ring-[#7C3A4E]'
                                : 'bg-[#FDF9F6] border-[#E5D7D0] hover:border-[#C7A9B3]'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2 mb-1">
                              <span className="text-sm font-semibold text-[#2C2225]">
                                {t(option.labelKey)}
                              </span>
                              {selected && (
                                <CheckCircle2
                                  className="w-4 h-4 text-[#7C3A4E] shrink-0"
                                  aria-hidden="true"
                                />
                              )}
                            </div>
                            <p className="text-xs text-[#6B585E] leading-relaxed">
                              {t(option.descKey)}
                            </p>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-[#EFE4DD]">
                    <button
                      type="button"
                      onClick={() => setStep(1)}
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs sm:text-sm font-medium text-[#6B585E] hover:text-[#2C2225] cursor-pointer min-h-[44px]"
                    >
                      <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                      {t('welcome.back')}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onSaveIntake(buildPayload(false));
                        setStep(3);
                      }}
                      className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#7C3A4E] rounded-lg hover:bg-[#642C3D] transition-colors cursor-pointer min-h-[44px]"
                    >
                      <span>{t('welcome.nextHairNails')}</span>
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </div>

              {/* STEP 3: Question 3 — Hair Type (1A–4C, Porosity, Scalp) & Nail Type */}
              <div className="w-full shrink-0 p-6 sm:p-8 lg:p-10 flex flex-col justify-between">
                <div className="max-w-5xl mx-auto w-full flex-1 flex flex-col justify-between space-y-5">
                  <div className="space-y-5">
                    <div className="space-y-1.5">
                      <p className="text-xs font-semibold text-[#7C3A4E]">
                        {t('welcome.stepOf', { step: 3 })}
                      </p>
                      <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-[#2C2225]">
                        {t('welcome.q3HairNailTitle')}
                      </h2>
                      <p className="text-sm sm:text-base text-[#5C4B50]">
                        {t('welcome.q3HairNailSub')}
                      </p>
                    </div>

                    {/* Hair Pattern 1A-4C */}
                    <div className="space-y-2">
                      <p className="text-xs font-semibold uppercase tracking-wide text-[#6B585E]">
                        {t('welcome.hairPatternLabel')}
                      </p>
                      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
                        {HAIR_PATTERN_OPTIONS.map((pattern) => {
                          const selected = hairType === pattern.value;
                          return (
                            <button
                              key={pattern.value}
                              type="button"
                              onClick={() => {
                                setHairType(pattern.value);
                                onSaveIntake(buildPayload(false, { hairType: pattern.value }));
                              }}
                              className={`text-start px-3 py-2.5 rounded-xl border transition-all cursor-pointer ${
                                selected
                                  ? 'bg-[#FBF0F2] border-[#7C3A4E] ring-1 ring-[#7C3A4E]'
                                  : 'bg-[#FDF9F6] border-[#E5D7D0] hover:border-[#C7A9B3]'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-1.5">
                                <span className="text-xs font-bold text-[#7C3A4E]">
                                  {pattern.code}
                                </span>
                                {selected && (
                                  <Check
                                    className="w-3.5 h-3.5 text-[#7C3A4E]"
                                    aria-hidden="true"
                                  />
                                )}
                              </div>
                              <p className="text-xs font-medium text-[#2C2225] truncate mt-0.5">
                                {pattern.label.replace(`Type ${pattern.code} · `, '')}
                              </p>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Porosity & Scalp */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <p className="text-xs font-semibold uppercase tracking-wide text-[#6B585E]">
                          {t('welcome.porosityLabel')}
                        </p>
                        <div className="grid grid-cols-3 gap-2">
                          {POROSITY_CHOICES.map((opt) => {
                            const selected = hairPorosity === opt.value;
                            return (
                              <button
                                key={opt.value}
                                type="button"
                                onClick={() => {
                                  setHairPorosity(opt.value);
                                  onSaveIntake(buildPayload(false, { hairPorosity: opt.value }));
                                }}
                                className={`px-3 py-2.5 rounded-lg border text-xs font-semibold transition-all cursor-pointer ${
                                  selected
                                    ? 'bg-[#7C3A4E] text-white border-[#7C3A4E]'
                                    : 'bg-[#FDF9F6] text-[#2C2225] border-[#E5D7D0] hover:border-[#C7A9B3]'
                                }`}
                              >
                                {t(opt.labelKey)}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div className="space-y-2">
                        <p className="text-xs font-semibold uppercase tracking-wide text-[#6B585E]">
                          {t('welcome.scalpLabel')}
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          {SCALP_CHOICES.map((opt) => {
                            const selected = scalpType === opt.value;
                            return (
                              <button
                                key={opt.value}
                                type="button"
                                onClick={() => {
                                  setScalpType(opt.value);
                                  onSaveIntake(buildPayload(false, { scalpType: opt.value }));
                                }}
                                className={`px-3 py-2 rounded-lg border text-xs font-semibold transition-all cursor-pointer ${
                                  selected
                                    ? 'bg-[#7C3A4E] text-white border-[#7C3A4E]'
                                    : 'bg-[#FDF9F6] text-[#2C2225] border-[#E5D7D0] hover:border-[#C7A9B3]'
                                }`}
                              >
                                {t(opt.labelKey)}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>

                    {/* Nail Type */}
                    <div className="space-y-2">
                      <p className="text-xs font-semibold uppercase tracking-wide text-[#6B585E]">
                        {t('welcome.nailTypeLabel')}
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                        {NAIL_TYPE_OPTIONS.map((opt) => {
                          const selected = nailType === opt.value;
                          return (
                            <button
                              key={opt.value}
                              type="button"
                              onClick={() => {
                                setNailType(opt.value);
                                onSaveIntake(buildPayload(false, { nailType: opt.value }));
                              }}
                              className={`text-start px-3.5 py-2.5 rounded-xl border flex items-center justify-between gap-2 transition-all cursor-pointer ${
                                selected
                                  ? 'bg-[#FBF0F2] border-[#7C3A4E] ring-1 ring-[#7C3A4E]'
                                  : 'bg-[#FDF9F6] border-[#E5D7D0] hover:border-[#C7A9B3]'
                              }`}
                            >
                              <span className="text-xs sm:text-sm font-medium text-[#2C2225]">
                                {t(opt.labelKey)}
                              </span>
                              {selected && (
                                <CheckCircle2
                                  className="w-4 h-4 text-[#7C3A4E] shrink-0"
                                  aria-hidden="true"
                                />
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-[#EFE4DD]">
                    <button
                      type="button"
                      onClick={() => setStep(2)}
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs sm:text-sm font-medium text-[#6B585E] hover:text-[#2C2225] cursor-pointer min-h-[44px]"
                    >
                      <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                      {t('welcome.back')}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onSaveIntake(buildPayload(false));
                        setStep(4);
                      }}
                      className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#7C3A4E] rounded-lg hover:bg-[#642C3D] transition-colors cursor-pointer min-h-[44px]"
                    >
                      <span>{t('welcome.nextFrequency')}</span>
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </div>

              {/* STEP 4: Question 4 — Frequency of Hair & Nail Treatments */}
              <div className="w-full shrink-0 p-6 sm:p-8 lg:p-10 flex flex-col justify-between">
                <div className="max-w-4xl mx-auto w-full flex-1 flex flex-col justify-between space-y-6">
                  <div className="space-y-6">
                    <div className="space-y-2">
                      <p className="text-xs font-semibold text-[#7C3A4E]">
                        {t('welcome.stepOf', { step: 4 })}
                      </p>
                      <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-[#2C2225]">
                        {t('welcome.q4FreqTitle')}
                      </h2>
                      <p className="text-sm sm:text-base text-[#5C4B50]">
                        {t('welcome.q4FreqSub')}
                      </p>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      {/* Hair Frequency */}
                      <div className="p-4 sm:p-5 rounded-xl bg-[#FAF4EF] border border-[#E8DCD6] space-y-3">
                        <p className="text-sm font-semibold text-[#2C2225]">
                          {t('welcome.hairFreqLabel')}
                        </p>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {TREATMENT_FREQUENCY_OPTIONS.map((freq) => {
                            const selected = hairFrequency === freq.value;
                            return (
                              <button
                                key={freq.value}
                                type="button"
                                onClick={() => {
                                  setHairFrequency(freq.value);
                                  onSaveIntake(buildPayload(false, { hairFrequency: freq.value }));
                                }}
                                className={`text-start px-3.5 py-2.5 rounded-lg border text-xs sm:text-sm font-medium flex items-center justify-between transition-all cursor-pointer ${
                                  selected
                                    ? 'bg-[#7C3A4E] text-white border-[#7C3A4E]'
                                    : 'bg-[#FFFEFD] text-[#2C2225] border-[#E5D7D0] hover:border-[#C7A9B3]'
                                }`}
                              >
                                <span>{t(freq.labelKey)}</span>
                                {selected && (
                                  <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                )}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {/* Nail Frequency */}
                      <div className="p-4 sm:p-5 rounded-xl bg-[#FAF4EF] border border-[#E8DCD6] space-y-3">
                        <p className="text-sm font-semibold text-[#2C2225]">
                          {t('welcome.nailFreqLabel')}
                        </p>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {TREATMENT_FREQUENCY_OPTIONS.map((freq) => {
                            const selected = nailFrequency === freq.value;
                            return (
                              <button
                                key={freq.value}
                                type="button"
                                onClick={() => {
                                  setNailFrequency(freq.value);
                                  onSaveIntake(buildPayload(false, { nailFrequency: freq.value }));
                                }}
                                className={`text-start px-3.5 py-2.5 rounded-lg border text-xs sm:text-sm font-medium flex items-center justify-between transition-all cursor-pointer ${
                                  selected
                                    ? 'bg-[#7C3A4E] text-white border-[#7C3A4E]'
                                    : 'bg-[#FFFEFD] text-[#2C2225] border-[#E5D7D0] hover:border-[#C7A9B3]'
                                }`}
                              >
                                <span>{t(freq.labelKey)}</span>
                                {selected && (
                                  <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                )}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-[#EFE4DD]">
                    <button
                      type="button"
                      onClick={() => setStep(3)}
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs sm:text-sm font-medium text-[#6B585E] hover:text-[#2C2225] cursor-pointer min-h-[44px]"
                    >
                      <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                      {t('welcome.back')}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onSaveIntake(buildPayload(false));
                        setStep(5);
                      }}
                      className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#7C3A4E] rounded-lg hover:bg-[#642C3D] transition-colors cursor-pointer min-h-[44px]"
                    >
                      <span>{t('welcome.nextConditions')}</span>
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </div>

              {/* STEP 5: Question 5 — Underlying Skin, Hair & Nail Conditions */}
              <div className="w-full shrink-0 p-6 sm:p-8 lg:p-10 flex flex-col justify-between">
                <div className="max-w-5xl mx-auto w-full flex-1 flex flex-col justify-between space-y-5">
                  <div className="space-y-4">
                    <div className="space-y-1.5">
                      <p className="text-xs font-semibold text-[#7C3A4E]">
                        {t('welcome.stepOf', { step: 5 })}
                      </p>
                      <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-[#2C2225]">
                        {t('welcome.q5CondTitle')}
                      </h2>
                      <p className="text-sm sm:text-base text-[#5C4B50]">
                        {t('welcome.q5CondSub')}
                      </p>
                    </div>

                    {/* Explicit "None" option */}
                    <button
                      type="button"
                      onClick={handleSelectNoConditions}
                      className={`w-full text-start px-4 py-3 rounded-xl border flex items-center justify-between gap-3 transition-all cursor-pointer ${
                        !hasConditionsSelected
                          ? 'bg-[#EAF3EE] border-[#2E6F52] text-[#1F4F39]'
                          : 'bg-[#FDF9F6] border-[#E5D7D0] text-[#5C4B50] hover:border-[#C7A9B3]'
                      }`}
                    >
                      <span className="text-xs sm:text-sm font-semibold">
                        {t('welcome.condNone')}
                      </span>
                      {!hasConditionsSelected && (
                        <CheckCircle2
                          className="w-4 h-4 text-[#2E6F52] shrink-0"
                          aria-hidden="true"
                        />
                      )}
                    </button>

                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                      {/* Skin Conditions */}
                      <div className="space-y-2">
                        <p className="text-xs font-semibold uppercase tracking-wide text-[#6B585E]">
                          {t('welcome.condSkinLabel')}
                        </p>
                        <div className="space-y-1.5">
                          {UNDERLYING_CONDITIONS.skin.map((item) => {
                            const checked = conditions.includes(item);
                            return (
                              <button
                                key={item}
                                type="button"
                                onClick={() => toggleCondition(item)}
                                className={`w-full text-start px-3 py-2 rounded-lg border text-xs flex items-center gap-2.5 transition-all cursor-pointer ${
                                  checked
                                    ? 'bg-[#FBF0F2] border-[#7C3A4E] text-[#2C2225] font-medium'
                                    : 'bg-[#FDF9F6] border-[#E5D7D0] text-[#5C4B50] hover:border-[#C7A9B3]'
                                }`}
                              >
                                <span
                                  className={`w-4 h-4 rounded flex items-center justify-center shrink-0 border ${
                                    checked
                                      ? 'bg-[#7C3A4E] border-[#7C3A4E] text-white'
                                      : 'border-[#C9B3A9] bg-white'
                                  }`}
                                >
                                  {checked && <Check className="w-3 h-3" aria-hidden="true" />}
                                </span>
                                <span className="leading-snug">{item}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {/* Hair & Scalp Conditions */}
                      <div className="space-y-2">
                        <p className="text-xs font-semibold uppercase tracking-wide text-[#6B585E]">
                          {t('welcome.condHairLabel')}
                        </p>
                        <div className="space-y-1.5">
                          {UNDERLYING_CONDITIONS.hair.map((item) => {
                            const checked = conditions.includes(item);
                            return (
                              <button
                                key={item}
                                type="button"
                                onClick={() => toggleCondition(item)}
                                className={`w-full text-start px-3 py-2 rounded-lg border text-xs flex items-center gap-2.5 transition-all cursor-pointer ${
                                  checked
                                    ? 'bg-[#FBF0F2] border-[#7C3A4E] text-[#2C2225] font-medium'
                                    : 'bg-[#FDF9F6] border-[#E5D7D0] text-[#5C4B50] hover:border-[#C7A9B3]'
                                }`}
                              >
                                <span
                                  className={`w-4 h-4 rounded flex items-center justify-center shrink-0 border ${
                                    checked
                                      ? 'bg-[#7C3A4E] border-[#7C3A4E] text-white'
                                      : 'border-[#C9B3A9] bg-white'
                                  }`}
                                >
                                  {checked && <Check className="w-3 h-3" aria-hidden="true" />}
                                </span>
                                <span className="leading-snug">{item}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {/* Nail Conditions */}
                      <div className="space-y-2">
                        <p className="text-xs font-semibold uppercase tracking-wide text-[#6B585E]">
                          {t('welcome.condNailLabel')}
                        </p>
                        <div className="space-y-1.5">
                          {UNDERLYING_CONDITIONS.nail.map((item) => {
                            const checked = conditions.includes(item);
                            return (
                              <button
                                key={item}
                                type="button"
                                onClick={() => toggleCondition(item)}
                                className={`w-full text-start px-3 py-2 rounded-lg border text-xs flex items-center gap-2.5 transition-all cursor-pointer ${
                                  checked
                                    ? 'bg-[#FBF0F2] border-[#7C3A4E] text-[#2C2225] font-medium'
                                    : 'bg-[#FDF9F6] border-[#E5D7D0] text-[#5C4B50] hover:border-[#C7A9B3]'
                                }`}
                              >
                                <span
                                  className={`w-4 h-4 rounded flex items-center justify-center shrink-0 border ${
                                    checked
                                      ? 'bg-[#7C3A4E] border-[#7C3A4E] text-white'
                                      : 'border-[#C9B3A9] bg-white'
                                  }`}
                                >
                                  {checked && <Check className="w-3 h-3" aria-hidden="true" />}
                                </span>
                                <span className="leading-snug">{item}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>

                    {/* Optional Note */}
                    <div className="space-y-1.5">
                      <label
                        htmlFor="welcome-condition-note"
                        className="block text-xs font-semibold text-[#6B585E]"
                      >
                        {t('welcome.condOtherLabel')}
                      </label>
                      <input
                        id="welcome-condition-note"
                        type="text"
                        maxLength={80}
                        value={conditionNote}
                        onChange={(e) => setConditionNote(e.target.value)}
                        onBlur={() => onSaveIntake(buildPayload(false))}
                        placeholder={t('welcome.condOtherPh')}
                        className="w-full px-3.5 py-2.5 text-sm bg-[#FDF9F6] border border-[#D9C7C0] rounded-xl text-[#2C2225] placeholder:text-[#9A858C] focus:outline-hidden focus:border-[#7C3A4E]"
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-[#EFE4DD]">
                    <button
                      type="button"
                      onClick={() => setStep(4)}
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs sm:text-sm font-medium text-[#6B585E] hover:text-[#2C2225] cursor-pointer min-h-[44px]"
                    >
                      <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                      {t('welcome.back')}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onSaveIntake(buildPayload(false));
                        setStep(6);
                      }}
                      className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#7C3A4E] rounded-lg hover:bg-[#642C3D] transition-colors cursor-pointer min-h-[44px]"
                    >
                      <span>{t('welcome.nextGoals')}</span>
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </div>

              {/* STEP 6: Question 6 — 7 Beauty Goals */}
              <div className="w-full shrink-0 p-6 sm:p-8 lg:p-10 flex flex-col justify-between">
                <div className="max-w-4xl mx-auto w-full flex-1 flex flex-col justify-between space-y-5">
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-xs font-semibold text-[#7C3A4E]">
                        {t('welcome.stepOf', { step: 6 })}
                      </p>
                      <div className="flex items-center gap-3 text-xs">
                        <span className="font-medium text-[#2E6F52]">
                          {t('welcome.goalsSelected', { count: selectedGoals.length })}
                        </span>
                        <button
                          type="button"
                          onClick={handleSelectAllGoals}
                          className="font-semibold text-[#7C3A4E] hover:underline cursor-pointer"
                        >
                          {t('welcome.selectAll')}
                        </button>
                        {selectedGoals.length > 0 && (
                          <button
                            type="button"
                            onClick={handleClearGoals}
                            className="text-[#6B585E] hover:text-[#2C2225] cursor-pointer"
                          >
                            {t('welcome.clearAll')}
                          </button>
                        )}
                      </div>
                    </div>

                    <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-[#2C2225]">
                      {t('welcome.q3Title')}
                    </h2>
                    <p className="text-sm sm:text-base text-[#5C4B50]">{t('welcome.q3Sub')}</p>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 pt-1">
                      {WELCOME_GOALS.map((goal, idx) => {
                        const checked = selectedGoals.includes(goal.canonical);
                        return (
                          <button
                            key={goal.id}
                            type="button"
                            onClick={() => toggleGoal(goal.canonical)}
                            className={`text-start p-3.5 rounded-xl border flex items-start gap-3 transition-all cursor-pointer ${
                              checked
                                ? 'bg-[#FBF0F2] border-[#7C3A4E]'
                                : 'bg-[#FDF9F6] border-[#E5D7D0] hover:border-[#C7A9B3]'
                            }`}
                          >
                            <span
                              className={`w-6 h-6 rounded-full text-[11px] font-semibold flex items-center justify-center shrink-0 mt-0.5 transition-colors ${
                                checked ? 'bg-[#7C3A4E] text-white' : 'bg-[#F0E6E0] text-[#6B585E]'
                              }`}
                            >
                              {checked ? (
                                <Check className="w-3.5 h-3.5" aria-hidden="true" />
                              ) : (
                                idx + 1
                              )}
                            </span>
                            <span className="text-xs sm:text-sm text-[#2C2225] leading-snug">
                              {t(goal.labelKey)}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-[#EFE4DD]">
                    <button
                      type="button"
                      onClick={() => setStep(5)}
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs sm:text-sm font-medium text-[#6B585E] hover:text-[#2C2225] cursor-pointer min-h-[44px]"
                    >
                      <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                      {t('welcome.back')}
                    </button>
                    <button
                      type="button"
                      onClick={handleCompleteWelcome}
                      className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#2E6F52] rounded-lg hover:bg-[#245941] transition-colors cursor-pointer min-h-[44px]"
                    >
                      <span>{t('welcome.finishBtn')}</span>
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </div>

              {/* STEP 7: Personalized Welcome Summary */}
              <div className="w-full shrink-0 p-6 sm:p-8 lg:p-10 flex flex-col justify-between bg-gradient-to-br from-[#FBF0F2]/50 via-[#FFFEFD] to-[#FAF4EF]">
                <div className="max-w-4xl mx-auto w-full flex-1 flex flex-col justify-between space-y-6">
                  <div className="space-y-4">
                    <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#2E6F52]">
                      <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                      <span>{t('welcome.readyTag')}</span>
                    </div>
                    <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-[#2C2225]">
                      {t('welcome.readyTitle', { name: displayGreetingName })}
                    </h2>
                    <p className="text-sm sm:text-base text-[#5C4B50] leading-relaxed">
                      {t('welcome.readyDesc', {
                        skin: t(selectedSkinMeta.labelKey),
                        count: selectedGoals.length,
                      })}
                    </p>

                    {/* Care Profile Summary Grid */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                      <div className="bg-[#FFFEFD] border border-[#E8DCD6] rounded-xl p-3.5 space-y-1">
                        <p className="text-[11px] font-semibold uppercase tracking-wide text-[#7C3A4E]">
                          {t('welcome.summaryHairNail')}
                        </p>
                        <p className="text-xs sm:text-sm font-medium text-[#2C2225]">
                          Type {hairType.toUpperCase()} ·{' '}
                          {t(`welcome.porosity.${hairPorosity}` as TranslationKey)}
                        </p>
                        <p className="text-xs text-[#6B585E]">
                          {t(`welcome.scalp.${scalpType}` as TranslationKey)} ·{' '}
                          {t(selectedNailMeta.labelKey)}
                        </p>
                      </div>

                      <div className="bg-[#FFFEFD] border border-[#E8DCD6] rounded-xl p-3.5 space-y-1">
                        <p className="text-[11px] font-semibold uppercase tracking-wide text-[#7C3A4E]">
                          {t('welcome.summaryFreq')}
                        </p>
                        <p className="text-xs sm:text-sm font-medium text-[#2C2225]">
                          {t('welcome.step3Label')}: {t(selectedHairFreqMeta.labelKey)}
                        </p>
                        <p className="text-xs text-[#6B585E]">
                          {t('welcome.nailTypeLabel')}: {t(selectedNailFreqMeta.labelKey)}
                        </p>
                      </div>

                      <div className="bg-[#FFFEFD] border border-[#E8DCD6] rounded-xl p-3.5 space-y-1">
                        <p className="text-[11px] font-semibold uppercase tracking-wide text-[#7C3A4E]">
                          {t('welcome.summaryCond')}
                        </p>
                        <p className="text-xs text-[#2C2225] leading-relaxed">
                          {hasConditionsSelected
                            ? [
                                ...conditions.slice(0, 3),
                                ...(conditions.length > 3 ? [`+${conditions.length - 3}`] : []),
                                ...(conditionNote.trim() ? [conditionNote.trim()] : []),
                              ].join(', ')
                            : t('welcome.condNone')}
                        </p>
                      </div>
                    </div>

                    {selectedGoals.length > 0 && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                        {WELCOME_GOALS.filter((g) => selectedGoals.includes(g.canonical)).map(
                          (goal) => (
                            <div
                              key={goal.id}
                              className="flex items-start gap-2 text-xs sm:text-sm text-[#2C2225] bg-[#FFFEFD] border border-[#E8DCD6] rounded-lg px-3.5 py-2.5"
                            >
                              <Check
                                className="w-4 h-4 text-[#2E6F52] shrink-0 mt-0.5"
                                aria-hidden="true"
                              />
                              <span>{t(goal.labelKey)}</span>
                            </div>
                          ),
                        )}
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-[#EFE4DD]">
                    {mode === 'editor' && onCloseEditor ? (
                      <button
                        type="button"
                        onClick={onCloseEditor}
                        className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-[#7C3A4E] rounded-lg hover:bg-[#642C3D] transition-colors cursor-pointer min-h-[44px]"
                      >
                        <Calendar className="w-4 h-4" aria-hidden="true" />
                        <span>{t('welcome.closeEditor')}</span>
                      </button>
                    ) : (
                      <div className="flex flex-wrap items-center gap-3">
                        <button
                          type="button"
                          onClick={onEnterApp ?? onExploreSlides}
                          className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold text-[#2C2225] bg-[#F6EFE9] border border-[#D9C7C0] rounded-lg hover:bg-[#EFE4DD] transition-colors cursor-pointer min-h-[44px]"
                        >
                          <Calendar className="w-4 h-4" aria-hidden="true" />
                          <span>{t('welcome.exploreSlides')}</span>
                        </button>
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={() => setStep(1)}
                      className="text-xs font-medium text-[#6B585E] hover:text-[#2C2225] underline underline-offset-4 cursor-pointer py-2"
                    >
                      {t('welcome.editAnswers')}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
