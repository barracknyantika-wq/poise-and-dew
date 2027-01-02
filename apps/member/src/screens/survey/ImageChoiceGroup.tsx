import { cn } from '@poise/ui';
import { Check } from 'lucide-react';
import { m } from 'motion/react';
import { surveyImage, surveyImageCode, type SurveyImageKind } from '../../assets/survey/manifest';
import type { Option } from '../../survey/content';

/**
 * A single-choice survey question with a picture on every option (task 1.14): hair pattern and
 * nail type. Two columns of cards, a square picture (16 px corners) above the label and Paula's
 * descriptor. Selected: a 2 px burgundy border and a Check badge. A missing picture shows a
 * soft rose tile with the option's short code, so the survey never breaks.
 */
export function ImageChoiceGroup({
  label,
  kind,
  options,
  value,
  onSelect,
}: {
  label: string;
  kind: SurveyImageKind;
  options: Option[];
  value: string | null;
  onSelect: (value: string) => void;
}) {
  return (
    <section className="mt-5">
      <h2 className="font-sans text-[12px] font-semibold tracking-[0.14em] text-muted uppercase">
        {label}
      </h2>
      <div role="radiogroup" aria-label={label} className="mt-2 grid grid-cols-2 gap-3">
        {options.map((o) => (
          <ImageChoiceCard
            key={o.value}
            kind={kind}
            option={o}
            selected={value === o.value}
            onSelect={() => onSelect(o.value)}
          />
        ))}
      </div>
    </section>
  );
}

function ImageChoiceCard({
  kind,
  option,
  selected,
  onSelect,
}: {
  kind: SurveyImageKind;
  option: Option;
  selected: boolean;
  onSelect: () => void;
}) {
  const src = surveyImage(kind, option.value);
  return (
    <m.button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={onSelect}
      whileTap={{ scale: 0.98 }}
      data-testid={`image-option-${option.value}`}
      className={cn(
        'relative flex min-h-12 w-full cursor-pointer flex-col rounded-[20px] border-2 bg-surface p-2 text-start shadow-card transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-burgundy',
        selected ? 'border-burgundy' : 'border-transparent',
      )}
    >
      <span className="relative block aspect-square w-full overflow-hidden rounded-[16px] bg-rose">
        {src ? (
          <img
            src={src}
            alt=""
            loading="lazy"
            decoding="async"
            className="h-full w-full object-cover"
          />
        ) : (
          <span
            aria-hidden="true"
            data-testid="image-fallback"
            className="flex h-full w-full items-center justify-center bg-[linear-gradient(145deg,#F6E4E6_0%,#F1DDD9_100%)] font-serif text-[30px] font-semibold text-burgundy/80"
          >
            {surveyImageCode(kind, option.value)}
          </span>
        )}
        {selected && (
          <span
            aria-hidden="true"
            data-testid="image-check"
            className="absolute top-2 right-2 flex h-7 w-7 items-center justify-center rounded-full bg-burgundy text-surface shadow-card"
          >
            <Check className="h-4 w-4" strokeWidth={2.6} />
          </span>
        )}
      </span>
      <span className="block px-1 pt-2 pb-0.5">
        <span className="block text-[14.5px] leading-snug font-semibold text-plum">
          {option.label}
        </span>
        {option.detail && (
          <span className="block text-[12.5px] leading-snug text-muted">{option.detail}</span>
        )}
      </span>
    </m.button>
  );
}
