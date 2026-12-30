import { nicknameProblem, suggestNicknames } from '@poise/shared';
import { Button, InlineAlert } from '@poise/ui';
import { Shuffle } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { LoungeProblem } from '../../lounge/api';
import { AgreeBox } from './parts';

function initials(nickname: string) {
  const caps = nickname.match(/[A-Z]/g);
  return (
    caps && caps.length >= 2 ? caps.slice(0, 2).join('') : nickname.slice(0, 2)
  ).toUpperCase();
}

/**
 * After a paid plan is active: pick a nickname and accept the community rules. Circle choices
 * come with the Lounge task.
 */
export function JoinLounge({
  onJoin,
  random,
}: {
  onJoin: (nickname: string) => Promise<void>;
  /** Injectable for tests and screenshots. */
  random?: () => number;
}) {
  const [suggestions, setSuggestions] = useState(() => suggestNicknames(4, random));
  const [nickname, setNickname] = useState(suggestions[0] ?? '');
  const [agreed, setAgreed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const local = nicknameProblem(nickname);
  const localMessage =
    local === 'length'
      ? 'Use 3 to 24 characters.'
      : local === 'characters'
        ? 'Use letters or numbers. A dot, dash or underscore is fine.'
        : null;

  function shuffle() {
    const next = suggestNicknames(4, random);
    setSuggestions(next);
    setNickname(next[0] ?? '');
    setError(null);
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (local || !agreed) return;
    setBusy(true);
    setError(null);
    try {
      await onJoin(nickname.trim());
    } catch (err) {
      setError(err instanceof LoungeProblem ? err.message : new LoungeProblem('unknown').message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit}>
      <h1 className="type-title text-[34px] leading-[1.05] text-burgundy">Join the Lounge</h1>
      <p className="mt-1.5 text-[14px] text-muted">
        Pick a nickname. Other members only ever see this, never your name or photo.
      </p>

      <div className="mt-4 flex items-center gap-3 rounded-[18px] border-[1.5px] border-burgundy bg-surface py-2.5 ps-3.5 pe-3">
        <span
          aria-hidden="true"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#E9C6CC] text-[15px] font-semibold text-plum shadow-[0_0_0_2px_#fff,0_0_0_3px_var(--color-line)]"
        >
          {initials(nickname || '?')}
        </span>
        <label className="min-w-0 flex-1">
          <span className="block text-[11.5px] text-muted">Your nickname</span>
          <input
            value={nickname}
            onChange={(e) => {
              setNickname(e.target.value);
              setError(null);
            }}
            maxLength={24}
            autoCapitalize="off"
            autoComplete="off"
            spellCheck={false}
            className="w-full bg-transparent text-[18px] font-bold text-plum outline-none"
          />
        </label>
        <button
          type="button"
          onClick={shuffle}
          className="inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-full bg-pale-rose px-3.5 text-[13.5px] font-semibold text-burgundy"
        >
          <Shuffle className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
          Shuffle
        </button>
      </div>
      {localMessage && nickname.length > 0 && (
        <p className="mt-1.5 text-[12.5px] text-burgundy">{localMessage}</p>
      )}

      <div className="mt-2.5 flex flex-wrap gap-2" aria-label="Suggested nicknames">
        {suggestions.slice(1).map((name) => (
          <button
            key={name}
            type="button"
            onClick={() => {
              setNickname(name);
              setError(null);
            }}
            className="inline-flex min-h-11 cursor-pointer items-center rounded-full border border-line bg-surface px-3.5 text-[12.5px] font-semibold text-muted"
          >
            {name}
          </button>
        ))}
      </div>

      <p className="mt-5 text-[13px] text-muted">
        Joining never shows your survey answers to anyone. You can leave any time.
      </p>
      <div className="mt-3">
        <AgreeBox checked={agreed} onChange={setAgreed}>
          I agree to the <b className="text-burgundy">community rules</b>: be kind, no medical
          advice, no selling.
        </AgreeBox>
      </div>
      {error && (
        <InlineAlert tone="error" className="mt-3">
          {error}
        </InlineAlert>
      )}
      <Button
        type="submit"
        block
        className="mt-5 min-h-[52px]"
        disabled={busy || !agreed || Boolean(local)}
      >
        {busy ? 'Joining…' : 'Join the Lounge'}
      </Button>
    </form>
  );
}
