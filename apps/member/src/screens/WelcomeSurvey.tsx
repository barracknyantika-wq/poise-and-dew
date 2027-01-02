import { displayName } from '@poise/shared';
import { Button, cn, useReducedMotionSafe } from '@poise/ui';
import { ArrowLeft, Check, ShieldCheck } from 'lucide-react';
import { AnimatePresence, m } from 'motion/react';
import { useEffect, useReducer, useRef, useState, type ReactNode } from 'react';
import { useAuth } from '../auth/AuthProvider';
import {
  EMPTY_ANSWERS,
  SurveyProblem,
  type HealthAnswers,
  type SurveyAnswers,
} from '../survey/api';
import {
  CONDITIONS_STEP,
  CONDITION_GROUPS,
  FREQUENCY_OPTIONS,
  FREQUENCY_STEP,
  GOALS_STEP,
  GOAL_OPTIONS,
  HAIR_NAIL_STEP,
  HAIR_PATTERN_OPTIONS,
  HEALTH_CONSENT,
  MAX_CONDITIONS,
  MAX_NOTE,
  NAIL_OPTIONS,
  NAME_STEP,
  POROSITY_OPTIONS,
  SCALP_OPTIONS,
  SKIN_OPTIONS,
  SKIN_STEP,
  STEP_LABELS,
  SUMMARY_STEP,
  SURVEY_TOTAL_STEPS,
  labelOf,
  type Option,
} from '../survey/content';
import { useSurvey } from '../survey/SurveyProvider';
import { ImageChoiceGroup } from './survey/ImageChoiceGroup';

// ---- State ---------------------------------------------------------------------------------

type SingleKey = Exclude<keyof SurveyAnswers, 'goals' | 'displayName'>;

interface Draft {
  step: number;
  answers: SurveyAnswers;
  /** Kept in memory only; sent to the server only when consent is granted. */
  health: HealthAnswers;
  /** "None" chosen on the conditions step. */
  noConditions: boolean;
  /** Her latest health consent: null = never chose. */
  consent: boolean | null;
  /** She tapped "Not now" in this survey: the step shows a short note instead of the card. */
  declined: boolean;
}

type Action =
  | {
      type: 'loaded';
      answers: SurveyAnswers;
      health: HealthAnswers | null;
      consent: boolean | null;
    }
  | { type: 'next' }
  | { type: 'back' }
  | { type: 'skip' }
  | { type: 'name'; value: string }
  | { type: 'single'; key: SingleKey; value: string }
  | { type: 'goal'; value: string }
  | { type: 'condition'; value: string }
  | { type: 'noConditions' }
  | { type: 'note'; value: string }
  | { type: 'consent'; granted: boolean };

const EMPTY_HEALTH: HealthAnswers = { conditions: [], note: '' };
const LAST = SURVEY_TOTAL_STEPS - 1;

const toggle = (list: string[], value: string) =>
  list.includes(value) ? list.filter((v) => v !== value) : [...list, value];

/** What Skip clears on each question step. */
function clearStep(d: Draft): Draft {
  const a = d.answers;
  switch (d.step) {
    case 0:
      return { ...d, answers: { ...a, displayName: null } };
    case 1:
      return { ...d, answers: { ...a, skinType: null } };
    case 2:
      return {
        ...d,
        answers: { ...a, hairType: null, hairPorosity: null, scalpType: null, nailType: null },
      };
    case 3:
      return { ...d, answers: { ...a, hairFrequency: null, nailFrequency: null } };
    case 4:
      return { ...d, health: EMPTY_HEALTH, noConditions: false };
    case 5:
      return { ...d, answers: { ...a, goals: [] } };
    default:
      return d;
  }
}

function reducer(d: Draft, action: Action): Draft {
  switch (action.type) {
    case 'loaded':
      return {
        ...d,
        answers: action.answers,
        health: action.health ?? EMPTY_HEALTH,
        consent: action.consent,
      };
    case 'next':
      return { ...d, step: Math.min(LAST, d.step + 1) };
    case 'back':
      return { ...d, step: Math.max(0, d.step - 1) };
    case 'skip':
      return { ...clearStep(d), step: Math.min(LAST, d.step + 1) };
    case 'name':
      return { ...d, answers: { ...d.answers, displayName: action.value } };
    case 'single': {
      const current = d.answers[action.key];
      // Tapping the chosen option again clears it (unanswered is always allowed).
      const value = current === action.value ? null : action.value;
      return { ...d, answers: { ...d.answers, [action.key]: value } };
    }
    case 'goal':
      return { ...d, answers: { ...d.answers, goals: toggle(d.answers.goals, action.value) } };
    case 'condition': {
      const has = d.health.conditions.includes(action.value);
      if (!has && d.health.conditions.length >= MAX_CONDITIONS) return d;
      return {
        ...d,
        noConditions: false,
        health: { ...d.health, conditions: toggle(d.health.conditions, action.value) },
      };
    }
    case 'noConditions':
      return { ...d, noConditions: !d.noConditions, health: EMPTY_HEALTH };
    case 'note':
      return {
        ...d,
        noConditions: action.value.trim() ? false : d.noConditions,
        health: { ...d.health, note: action.value.slice(0, MAX_NOTE) },
      };
    case 'consent':
      return action.granted
        ? { ...d, consent: true, declined: false }
        : { ...d, consent: false, declined: true, health: EMPTY_HEALTH, noConditions: false };
  }
}

// ---- Pieces --------------------------------------------------------------------------------

function SelectedCheck({ on }: { on: boolean }) {
  return on ? <Check aria-hidden="true" className="h-4 w-4 shrink-0" strokeWidth={2.4} /> : null;
}

const optionBase =
  'cursor-pointer border text-start transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-burgundy';
const optionOn = 'border-burgundy bg-burgundy text-surface';
const optionOff = 'border-line bg-surface text-plum';

/** A tappable card with a title and one line of detail. */
function ChoiceCard({
  option,
  selected,
  onSelect,
}: {
  option: Option;
  selected: boolean;
  onSelect: () => void;
}) {
  return (
    <m.button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={onSelect}
      whileTap={{ scale: 0.98 }}
      className={cn(
        optionBase,
        'flex min-h-14 w-full items-center gap-3 rounded-[var(--radius-field)] px-4 py-3 shadow-card',
        selected ? optionOn : optionOff,
      )}
    >
      <span className="min-w-0 flex-1">
        <span className="block text-[16px] font-semibold">{option.label}</span>
        {option.detail && (
          <span className={cn('block text-[13px]', selected ? 'text-surface/85' : 'text-muted')}>
            {option.detail}
          </span>
        )}
      </span>
      <SelectedCheck on={selected} />
    </m.button>
  );
}

/** A tappable chip: radio in a single-choice group, toggle in a multi-choice one. */
function ChoiceChip({
  label,
  detail,
  selected,
  multi = false,
  disabled = false,
  wide = false,
  onSelect,
}: {
  label: string;
  detail?: string;
  selected: boolean;
  multi?: boolean;
  disabled?: boolean;
  wide?: boolean;
  onSelect: () => void;
}) {
  return (
    <m.button
      type="button"
      {...(multi ? { 'aria-pressed': selected } : { role: 'radio', 'aria-checked': selected })}
      aria-disabled={disabled || undefined}
      onClick={onSelect}
      whileTap={disabled ? undefined : { scale: 0.97 }}
      className={cn(
        optionBase,
        'inline-flex min-h-12 items-center gap-2 rounded-2xl px-3.5 py-2 text-[14px] font-medium',
        wide && 'w-full',
        selected ? optionOn : optionOff,
        disabled && 'opacity-50',
      )}
    >
      <span className="min-w-0 flex-1">
        <span className="block leading-snug">{label}</span>
        {detail && (
          <span className={cn('block text-[12px]', selected ? 'text-surface/85' : 'text-muted')}>
            {detail}
          </span>
        )}
      </span>
      <SelectedCheck on={selected} />
    </m.button>
  );
}

function Group({
  label,
  children,
  multi = false,
}: {
  label: string;
  children: ReactNode;
  multi?: boolean;
}) {
  return (
    <section className="mt-5">
      <h2 className="font-sans text-[12px] font-semibold uppercase tracking-[0.14em] text-muted">
        {label}
      </h2>
      <div
        role={multi ? 'group' : 'radiogroup'}
        aria-label={label}
        className="mt-2 flex flex-wrap gap-2"
      >
        {children}
      </div>
    </section>
  );
}

function SingleGroup({
  label,
  options,
  value,
  onSelect,
  columns,
}: {
  label: string;
  options: Option[];
  value: string | null;
  onSelect: (value: string) => void;
  columns?: 2 | 3;
}) {
  return (
    <Group label={label}>
      <div className={cn('grid w-full gap-2', columns === 3 ? 'grid-cols-3' : 'grid-cols-2')}>
        {options.map((o) => (
          <ChoiceChip
            key={o.value}
            label={o.label}
            detail={o.detail}
            selected={value === o.value}
            wide
            onSelect={() => onSelect(o.value)}
          />
        ))}
      </div>
    </Group>
  );
}

function SummaryRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="py-3">
      <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-burgundy">{label}</p>
      <div className="mt-1 text-[14px] text-plum">{children}</div>
    </div>
  );
}

// ---- Screen --------------------------------------------------------------------------------

/**
 * The 7 step welcome survey (task 1.9). Every step can be skipped; health questions appear only
 * after an explicit consent. Finish keeps a local copy, saves to Supabase and marks it done.
 */
export function WelcomeSurvey({
  onClose,
  onDone,
}: {
  /** Opened from Me: Back on the first step returns there. */
  onClose?: () => void;
  /** Called after a successful Finish (from Me). At first launch the app moves on by itself. */
  onDone?: () => void;
}) {
  const reduced = useReducedMotionSafe();
  const survey = useSurvey();
  const auth = useAuth();
  const [draft, dispatch] = useReducer(reducer, {
    step: 0,
    answers: EMPTY_ANSWERS,
    health: EMPTY_HEALTH,
    noConditions: false,
    consent: null,
    declined: false,
  });
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState<null | 'consent' | 'finish'>(null);
  const [error, setError] = useState<string | null>(null);
  const [finishFailed, setFinishFailed] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const firstRender = useRef(true);

  const { load } = survey;
  useEffect(() => {
    let active = true;
    void load().then((data) => {
      if (!active) return;
      dispatch({
        type: 'loaded',
        answers: data.answers,
        health: data.health,
        consent: data.healthConsent,
      });
      setLoaded(true);
    });
    return () => {
      active = false;
    };
    // Load once when the survey opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Each new step starts at the top, with focus on its question.
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    window.scrollTo({ top: 0 });
    heading.current?.focus();
    setError(null);
  }, [draft.step]);

  const { step, answers, health } = draft;
  const isSummary = step === LAST;
  const single = (key: SingleKey) => (value: string) => dispatch({ type: 'single', key, value });

  async function chooseConsent(granted: boolean) {
    setBusy('consent');
    setError(null);
    try {
      await survey.api.saveHealthConsent(granted);
      dispatch({ type: 'consent', granted });
    } catch (e) {
      setError(e instanceof SurveyProblem ? e.message : new SurveyProblem('unknown').message);
    } finally {
      setBusy(null);
    }
  }

  async function finish() {
    setBusy('finish');
    setError(null);
    try {
      const name = answers.displayName?.trim() || null;
      await survey.finish(
        { ...answers, displayName: name },
        draft.consent === true ? health : null,
      );
      onDone?.();
    } catch (e) {
      setError(e instanceof SurveyProblem ? e.message : new SurveyProblem('unknown').message);
      setFinishFailed(true);
    } finally {
      setBusy(null);
    }
  }

  /** After a failed save: her answers are on this phone; she can carry on and finish later. */
  function finishLater() {
    if (onDone) onDone();
    else void auth.markSurveyCompleted();
  }

  let title: string;
  let sub: string | null = null;
  let body: ReactNode;

  if (step === 0) {
    title = NAME_STEP.title;
    sub = NAME_STEP.sub;
    body = (
      <div className="mt-5">
        <label htmlFor="survey-name" className="sr-only">
          {NAME_STEP.title}
        </label>
        <input
          id="survey-name"
          type="text"
          maxLength={80}
          autoComplete="given-name"
          value={answers.displayName ?? ''}
          onChange={(e) => dispatch({ type: 'name', value: e.target.value })}
          placeholder={NAME_STEP.placeholder}
          className="min-h-14 w-full rounded-[var(--radius-field)] border border-line bg-surface px-4 text-[16px] text-plum placeholder:text-muted focus:border-burgundy focus:outline-none"
        />
      </div>
    );
  } else if (step === 1) {
    title = SKIN_STEP.title;
    sub = SKIN_STEP.sub;
    body = (
      <div role="radiogroup" aria-label="Skin type" className="mt-5 space-y-2.5">
        {SKIN_OPTIONS.map((o) => (
          <ChoiceCard
            key={o.value}
            option={o}
            selected={answers.skinType === o.value}
            onSelect={() => single('skinType')(o.value)}
          />
        ))}
      </div>
    );
  } else if (step === 2) {
    title = HAIR_NAIL_STEP.title;
    sub = HAIR_NAIL_STEP.sub;
    body = (
      <>
        <ImageChoiceGroup
          kind="hair"
          label={HAIR_NAIL_STEP.hairPatternLabel}
          options={HAIR_PATTERN_OPTIONS}
          value={answers.hairType}
          onSelect={single('hairType')}
        />
        <SingleGroup
          label={HAIR_NAIL_STEP.porosityLabel}
          options={POROSITY_OPTIONS}
          value={answers.hairPorosity}
          onSelect={single('hairPorosity')}
          columns={3}
        />
        <SingleGroup
          label={HAIR_NAIL_STEP.scalpLabel}
          options={SCALP_OPTIONS}
          value={answers.scalpType}
          onSelect={single('scalpType')}
        />
        <ImageChoiceGroup
          kind="nails"
          label={HAIR_NAIL_STEP.nailLabel}
          options={NAIL_OPTIONS}
          value={answers.nailType}
          onSelect={single('nailType')}
        />
      </>
    );
  } else if (step === 3) {
    title = FREQUENCY_STEP.title;
    sub = FREQUENCY_STEP.sub;
    body = (
      <>
        <SingleGroup
          label={FREQUENCY_STEP.hairLabel}
          options={FREQUENCY_OPTIONS}
          value={answers.hairFrequency}
          onSelect={single('hairFrequency')}
        />
        <SingleGroup
          label={FREQUENCY_STEP.nailLabel}
          options={FREQUENCY_OPTIONS}
          value={answers.nailFrequency}
          onSelect={single('nailFrequency')}
        />
      </>
    );
  } else if (step === 4) {
    title = CONDITIONS_STEP.title;
    if (draft.consent === true) {
      sub = CONDITIONS_STEP.sub;
      const atLimit = health.conditions.length >= MAX_CONDITIONS;
      body = (
        <div data-testid="health-questions">
          <div className="mt-5">
            <ChoiceChip
              label={CONDITIONS_STEP.none}
              selected={draft.noConditions}
              multi
              wide
              onSelect={() => dispatch({ type: 'noConditions' })}
            />
          </div>
          {CONDITION_GROUPS.map((g) => (
            <Group
              key={g.key}
              multi
              label={
                g.key === 'skin'
                  ? CONDITIONS_STEP.skinLabel
                  : g.key === 'hair'
                    ? CONDITIONS_STEP.hairLabel
                    : CONDITIONS_STEP.nailLabel
              }
            >
              {g.options.map((item) => {
                const on = health.conditions.includes(item);
                return (
                  <ChoiceChip
                    key={item}
                    label={item}
                    selected={on}
                    multi
                    wide
                    disabled={!on && atLimit}
                    onSelect={() => dispatch({ type: 'condition', value: item })}
                  />
                );
              })}
            </Group>
          ))}
          {atLimit && (
            <p role="status" className="mt-3 text-[13px] text-muted">
              {CONDITIONS_STEP.limit}
            </p>
          )}
          <div className="mt-5">
            <label htmlFor="survey-note" className="block text-[13px] font-semibold text-muted">
              {CONDITIONS_STEP.noteLabel}
            </label>
            <input
              id="survey-note"
              type="text"
              maxLength={MAX_NOTE}
              value={health.note}
              onChange={(e) => dispatch({ type: 'note', value: e.target.value })}
              placeholder={CONDITIONS_STEP.notePlaceholder}
              className="mt-1.5 min-h-12 w-full rounded-[var(--radius-field)] border border-line bg-surface px-4 text-[15px] text-plum placeholder:text-muted focus:border-burgundy focus:outline-none"
            />
          </div>
        </div>
      );
    } else if (draft.declined) {
      body = (
        <p className="mt-5 rounded-[var(--radius-field)] border border-line bg-surface px-4 py-4 text-[15px] text-plum">
          {CONDITIONS_STEP.declined}
        </p>
      );
    } else {
      body = (
        <section
          aria-labelledby="health-consent-title"
          className="mt-5 rounded-[var(--radius-card)] border border-line bg-surface p-5 shadow-card"
        >
          <ShieldCheck aria-hidden="true" className="h-6 w-6 text-sage" strokeWidth={1.8} />
          <div className="mt-2">
            <h2
              id="health-consent-title"
              className="font-serif text-[24px] leading-[1.15] text-plum"
            >
              {HEALTH_CONSENT.title}
            </h2>
          </div>
          <ul className="mt-3 space-y-2 text-[14.5px] text-plum">
            {HEALTH_CONSENT.body.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
          <div className="mt-5 grid grid-cols-2 gap-3">
            <Button
              variant="secondary"
              className="min-h-12"
              disabled={busy !== null}
              onClick={() => void chooseConsent(false)}
            >
              {HEALTH_CONSENT.notNow}
            </Button>
            <Button
              className="min-h-12"
              disabled={busy !== null}
              onClick={() => void chooseConsent(true)}
            >
              {HEALTH_CONSENT.agree}
            </Button>
          </div>
        </section>
      );
    }
  } else if (step === 5) {
    title = GOALS_STEP.title;
    sub = GOALS_STEP.sub;
    body = (
      <div role="group" aria-label="Goals" className="mt-5 space-y-2">
        {GOAL_OPTIONS.map((g) => (
          <ChoiceChip
            key={g.value}
            label={g.label}
            selected={answers.goals.includes(g.value)}
            multi
            wide
            onSelect={() => dispatch({ type: 'goal', value: g.value })}
          />
        ))}
      </div>
    );
  } else {
    const name = displayName(answers.displayName) || SUMMARY_STEP.defaultName;
    title = SUMMARY_STEP.title(name);
    const skipped = <span className="text-muted">{SUMMARY_STEP.notAnswered}</span>;
    const hair = [
      answers.hairType ? `Type ${labelOf(HAIR_PATTERN_OPTIONS, answers.hairType)}` : null,
      labelOf(POROSITY_OPTIONS, answers.hairPorosity),
      labelOf(SCALP_OPTIONS, answers.scalpType),
      labelOf(NAIL_OPTIONS, answers.nailType),
    ].filter(Boolean);
    const freq = [
      answers.hairFrequency ? `Hair: ${labelOf(FREQUENCY_OPTIONS, answers.hairFrequency)}` : null,
      answers.nailFrequency ? `Nails: ${labelOf(FREQUENCY_OPTIONS, answers.nailFrequency)}` : null,
    ].filter(Boolean);
    const conditions =
      draft.consent !== true ? (
        <span className="text-muted">{SUMMARY_STEP.notShared}</span>
      ) : health.conditions.length || health.note.trim() ? (
        [...health.conditions, ...(health.note.trim() ? [health.note.trim()] : [])].join(', ')
      ) : draft.noConditions ? (
        'None'
      ) : (
        skipped
      );
    body = (
      <>
        <p className="mt-2 inline-flex items-center gap-1.5 text-[13px] font-semibold text-sage">
          <Check aria-hidden="true" className="h-4 w-4" />
          {SUMMARY_STEP.tag}
        </p>
        <div
          data-testid="survey-summary"
          className="mt-4 divide-y divide-line/70 rounded-[var(--radius-card)] border border-line bg-surface px-4"
        >
          <SummaryRow label={SUMMARY_STEP.skin}>
            {labelOf(SKIN_OPTIONS, answers.skinType) ?? skipped}
          </SummaryRow>
          <SummaryRow label={SUMMARY_STEP.hairNails}>
            {hair.length ? hair.join(' · ') : skipped}
          </SummaryRow>
          <SummaryRow label={SUMMARY_STEP.frequency}>
            {freq.length ? freq.join(' · ') : skipped}
          </SummaryRow>
          <SummaryRow label={SUMMARY_STEP.conditions}>{conditions}</SummaryRow>
          <SummaryRow label={SUMMARY_STEP.goals}>
            {answers.goals.length ? (
              <ul className="space-y-1">
                {GOAL_OPTIONS.filter((g) => answers.goals.includes(g.value)).map((g) => (
                  <li key={g.value} className="flex gap-2">
                    <Check aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-sage" />
                    {g.label}
                  </li>
                ))}
              </ul>
            ) : (
              skipped
            )}
          </SummaryRow>
        </div>
      </>
    );
  }

  const showBack = step > 0 || Boolean(onClose);
  const consentPending = step === 4 && draft.consent !== true && !draft.declined;

  return (
    <div
      className="mx-auto flex min-h-dvh w-full max-w-md flex-col px-6"
      aria-busy={!loaded || busy !== null}
      style={{
        paddingTop: 'calc(env(safe-area-inset-top) + 0.75rem)',
        paddingBottom: 'calc(env(safe-area-inset-bottom) + 1.5rem)',
      }}
    >
      <header className="flex items-center justify-between gap-2">
        <div className="w-16">
          {showBack && (
            <button
              type="button"
              aria-label="Back"
              onClick={() => (step === 0 ? onClose?.() : dispatch({ type: 'back' }))}
              className="-ms-2 flex h-12 w-12 cursor-pointer items-center justify-center rounded-full text-plum"
            >
              <ArrowLeft aria-hidden="true" className="h-5 w-5" />
            </button>
          )}
        </div>
        <p className="text-[12px] font-semibold uppercase tracking-[0.16em] text-muted">
          Step {step + 1} of {SURVEY_TOTAL_STEPS}
        </p>
        <div className="flex w-16 justify-end">
          {!isSummary && (
            <button
              type="button"
              onClick={() => dispatch({ type: 'skip' })}
              disabled={busy !== null}
              className="-me-2 min-h-12 min-w-12 cursor-pointer px-2 text-[15px] text-muted"
            >
              Skip
            </button>
          )}
        </div>
      </header>

      <div
        role="progressbar"
        aria-label="Survey progress"
        aria-valuemin={1}
        aria-valuemax={SURVEY_TOTAL_STEPS}
        aria-valuenow={step + 1}
        className="mt-2 h-1 overflow-hidden rounded-full bg-line"
      >
        <m.div
          className="h-full origin-left rounded-full bg-burgundy"
          initial={false}
          animate={{ scaleX: (step + 1) / SURVEY_TOTAL_STEPS }}
          transition={reduced ? { duration: 0 } : { duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
        />
      </div>

      {loaded && (
        <AnimatePresence mode="wait" initial={false}>
          <m.div
            key={step}
            className="flex flex-1 flex-col"
            initial={reduced ? { opacity: 0 } : { opacity: 0, x: 24 }}
            animate={{ opacity: 1, x: 0 }}
            exit={reduced ? { opacity: 0 } : { opacity: 0, x: -24 }}
            transition={{ duration: reduced ? 0.12 : 0.28, ease: [0.22, 1, 0.36, 1] }}
          >
            <p className="mt-6 text-[12px] font-semibold uppercase tracking-[0.16em] text-burgundy">
              {STEP_LABELS[step]}
            </p>
            <h1
              ref={heading}
              tabIndex={-1}
              className="mt-1 text-[32px] leading-[1.1] text-burgundy outline-none"
            >
              {title}
            </h1>
            {sub && <p className="mt-2 text-[15px] text-muted">{sub}</p>}
            {body}

            <div className="min-h-6 flex-1" />
            {error && (
              <p role="alert" className="mt-4 text-[14px] text-burgundy">
                {error}
              </p>
            )}
            {isSummary ? (
              <>
                <Button
                  block
                  className="mt-4 min-h-14"
                  disabled={busy !== null}
                  onClick={() => void finish()}
                >
                  {busy === 'finish' ? 'Saving' : SUMMARY_STEP.finish}
                </Button>
                {finishFailed && (
                  <Button variant="ghost" block className="mt-2 min-h-12" onClick={finishLater}>
                    Finish later
                  </Button>
                )}
              </>
            ) : (
              !consentPending && (
                <Button
                  block
                  className="mt-4 min-h-14"
                  disabled={busy !== null}
                  onClick={() => dispatch({ type: 'next' })}
                >
                  Continue
                </Button>
              )
            )}
          </m.div>
        </AnimatePresence>
      )}
    </div>
  );
}
