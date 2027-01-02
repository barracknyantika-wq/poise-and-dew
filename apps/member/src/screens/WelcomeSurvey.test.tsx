import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { AuthProvider } from '../auth/AuthProvider';
import { DEMO_MEMBER } from '../auth/fakeApi';
import { EMPTY_ANSWERS, type SurveyAnswers } from '../survey/api';
import { CONDITION_GROUPS, MAX_CONDITIONS } from '../survey/content';
import { DEMO_ANSWERS, type FakeSurveyApi } from '../survey/fakeApi';
import { SurveyProvider, surveyStoreKey } from '../survey/SurveyProvider';
import { testServices } from '../test/services';
import { WelcomeSurvey } from './WelcomeSurvey';

const QUESTIONS = [
  'What is your name?',
  'What is your skin type?',
  'What is your hair and nail type?',
  'How often do you do hair & nail treatments?',
  'Any underlying skin, hair, or nail conditions?',
  'What are your beauty & care goals?',
  'Welcome, Dear Guest',
];

function renderSurvey({
  answers = EMPTY_ANSWERS,
  onClose,
  setup,
}: {
  answers?: SurveyAnswers;
  onClose?: () => void;
  /** Changes the fake server before the survey loads. */
  setup?: (survey: FakeSurveyApi) => void;
} = {}) {
  const t = testServices({ signedInAs: DEMO_MEMBER, surveyAnswers: answers });
  setup?.(t.survey);
  const onDone = vi.fn();
  render(
    <AuthProvider api={t.api} store={t.store}>
      <SurveyProvider api={t.survey} store={t.store}>
        <WelcomeSurvey onDone={onDone} onClose={onClose} />
      </SurveyProvider>
    </AuthProvider>,
  );
  return { ...t, onDone };
}

const atStep = (n: number) => screen.findByText(`Step ${n} of 7`);
const click = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));
const radio = (name: string | RegExp) => screen.getByRole('radio', { name });

/** Continue from step `from` (1-based) until step `to`. */
async function continueTo(to: number, from = 1) {
  await atStep(from);
  for (let n = from; n < to; n++) {
    click('Continue');
    await atStep(n + 1);
  }
}

/** Reaches step 5 with Continue, passing nothing. */
const toConditions = () => continueTo(5);

describe('WelcomeSurvey', () => {
  it('shows each of the 7 steps with its question and "Step n of 7"', async () => {
    renderSurvey();
    for (let n = 1; n <= 7; n++) {
      await atStep(n);
      expect(
        await screen.findByRole('heading', { level: 1, name: QUESTIONS[n - 1] }),
      ).toBeInTheDocument();
      expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', String(n));
      if (n === 5) click('Not now');
      if (n < 7) {
        await screen.findByRole('button', { name: 'Continue' });
        click('Continue');
      }
    }
    expect(screen.getByRole('button', { name: 'Finish' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Skip' })).not.toBeInTheDocument();
  });

  it('marks a choice selected (burgundy fill, check icon, 48 px) and keeps it after Back', async () => {
    renderSurvey();
    await continueTo(2);
    fireEvent.click(radio(/^Dry/));
    const dry = radio(/^Dry/);
    expect(dry).toHaveAttribute('aria-checked', 'true');
    expect(dry.className).toMatch(/bg-burgundy/);
    expect(dry.querySelector('svg')).not.toBeNull();
    expect(radio(/^Oily/)).toHaveAttribute('aria-checked', 'false');

    click('Continue');
    await atStep(3);
    fireEvent.click(radio(/^4C/));
    fireEvent.click(radio('High Porosity'));
    // Every option is at least 48 px tall.
    for (const r of screen.getAllByRole('radio')) expect(r.className).toMatch(/min-h-1[24]/);

    click('Back');
    await atStep(2);
    expect(radio(/^Dry/)).toHaveAttribute('aria-checked', 'true');
    click('Continue');
    await atStep(3);
    expect(radio(/^4C/)).toHaveAttribute('aria-checked', 'true');
    expect(radio('High Porosity')).toHaveAttribute('aria-checked', 'true');
  });

  it('hair pattern and nail type use picture cards; a missing picture shows its code', async () => {
    renderSurvey();
    await continueTo(3);
    const hair = screen.getByRole('radiogroup', { name: 'Hair Pattern (Type 1A–4C)' });
    expect(within(hair).getAllByRole('radio')).toHaveLength(12);
    const threeB = within(hair).getByRole('radio', { name: /3B.*Springy Ringlets/ });
    expect(within(threeB).getByTestId('image-fallback')).toHaveTextContent('3B');
    expect(within(threeB).queryByTestId('image-check')).toBeNull();
    fireEvent.click(threeB);
    expect(threeB).toHaveAttribute('aria-checked', 'true');
    expect(threeB.className).toContain('border-burgundy');
    expect(within(threeB).getByTestId('image-check')).toBeInTheDocument();

    const nails = screen.getByRole('radiogroup', { name: 'Nail Type' });
    expect(
      within(nails)
        .getAllByTestId('image-fallback')
        .map((t) => t.textContent),
    ).toEqual(['Strong', 'Soft', 'Brittle', 'Ridged', 'Gel']);
    fireEvent.click(within(nails).getByRole('radio', { name: /Gel, Acrylic or Dip-Treated/ }));
    // Porosity and scalp keep their chips (no picture).
    expect(
      screen
        .getByRole('radiogroup', { name: /Porosity/i })
        .querySelector('[data-testid="image-fallback"]'),
    ).toBeNull();

    click('Continue');
    await atStep(4);
    click('Back');
    await atStep(3);
    expect(screen.getByRole('radio', { name: /3B.*Springy Ringlets/ })).toHaveAttribute(
      'aria-checked',
      'true',
    );
    expect(screen.getByRole('radio', { name: /Gel, Acrylic/ })).toHaveAttribute(
      'aria-checked',
      'true',
    );
  });

  it('Skip clears that step and moves on; Continue never blocks', async () => {
    renderSurvey();
    await continueTo(2);
    fireEvent.click(radio(/^Oily/));
    click('Skip');
    await atStep(3);
    click('Back');
    await atStep(2);
    expect(radio(/^Oily/)).toHaveAttribute('aria-checked', 'false');

    // Nothing selected anywhere, and every step still lets her through.
    await continueTo(5, 2);
    click('Skip'); // past the consent card, without choosing
    await continueTo(7, 6);
    const summary = screen.getByTestId('survey-summary');
    expect(within(summary).getAllByText('Skipped').length).toBeGreaterThanOrEqual(3);
    expect(within(summary).getByText('Not shared')).toBeInTheDocument();
  });

  it('Back on the first step returns to Me only when opened from there', async () => {
    const onClose = vi.fn();
    renderSurvey({ onClose });
    await atStep(1);
    click('Back');
    expect(onClose).toHaveBeenCalled();
  });

  it('has no Back on the first step at first launch', async () => {
    renderSurvey();
    await atStep(1);
    expect(screen.queryByRole('button', { name: 'Back' })).not.toBeInTheDocument();
  });

  describe('health consent', () => {
    it('asks for consent before any health question', async () => {
      renderSurvey();
      await toConditions();
      expect(
        await screen.findByRole('heading', { name: 'Before we ask about your health' }),
      ).toBeInTheDocument();
      expect(screen.queryByTestId('health-questions')).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: /Eczema/ })).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Continue' })).not.toBeInTheDocument();
    });

    it('"Not now" records the choice, never asks, and saves no health answers', async () => {
      const { survey, onDone } = renderSurvey();
      const save = vi.spyOn(survey, 'save');
      await toConditions();
      await screen.findByRole('button', { name: 'Not now' });
      click('Not now');
      expect(await screen.findByText(/You can add these later/)).toBeInTheDocument();
      expect(survey.consents).toEqual([false]);
      expect(screen.queryByTestId('health-questions')).not.toBeInTheDocument();

      await continueTo(7, 5);
      click('Finish');
      await waitFor(() => expect(onDone).toHaveBeenCalled());
      expect(save).toHaveBeenCalledWith(expect.any(Object), null);
      expect(survey.health).toBeNull();
    });

    it('"I agree" records consent, shows the questions and saves them', async () => {
      const { survey, store, onDone } = renderSurvey();
      const save = vi.spyOn(survey, 'save');
      await toConditions();
      await screen.findByRole('button', { name: 'I agree' });
      click('I agree');
      expect(await screen.findByTestId('health-questions')).toBeInTheDocument();
      expect(survey.consents).toEqual([true]);

      const eczema = screen.getByRole('button', { name: 'Eczema / Atopic Dermatitis' });
      fireEvent.click(eczema);
      expect(eczema).toHaveAttribute('aria-pressed', 'true');
      fireEvent.change(screen.getByLabelText('Additional Care Note (Optional)'), {
        target: { value: 'Allergic to lanolin' },
      });

      await continueTo(7, 5);
      expect(
        screen.getByText('Eczema / Atopic Dermatitis, Allergic to lanolin'),
      ).toBeInTheDocument();
      click('Finish');
      await waitFor(() => expect(onDone).toHaveBeenCalled());
      expect(save).toHaveBeenCalledWith(expect.any(Object), {
        conditions: ['Eczema / Atopic Dermatitis'],
        note: 'Allergic to lanolin',
      });
      expect(survey.health).toEqual({
        conditions: ['Eczema / Atopic Dermatitis'],
        note: 'Allergic to lanolin',
      });
      // The phone keeps no health answers.
      const local = (await store.getItem(surveyStoreKey(DEMO_MEMBER.id))) ?? '';
      expect(local).not.toMatch(/Eczema|lanolin/);
    });

    it(`allows at most ${MAX_CONDITIONS} conditions (the table's limit)`, async () => {
      renderSurvey();
      await toConditions();
      await screen.findByRole('button', { name: 'I agree' });
      click('I agree');
      await screen.findByTestId('health-questions');
      const all = CONDITION_GROUPS.flatMap((g) => g.options);
      for (const item of all) fireEvent.click(screen.getByRole('button', { name: item }));
      const pressed = all.filter(
        (item) =>
          screen.getByRole('button', { name: item }).getAttribute('aria-pressed') === 'true',
      );
      expect(pressed).toHaveLength(MAX_CONDITIONS);
      expect(screen.getByRole('status')).toHaveTextContent('You can choose up to 12.');
    });

    it('skips the card when she already agreed', async () => {
      renderSurvey({
        setup: (survey) => {
          survey.consents.push(true);
          survey.health = { conditions: ['Fungal Nail Sensitivity'], note: '' };
        },
      });
      await toConditions();
      expect(await screen.findByTestId('health-questions')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Fungal Nail Sensitivity' })).toHaveAttribute(
        'aria-pressed',
        'true',
      );
    });
  });

  it('Finish saves her answers, keeps a local copy and marks the survey done', async () => {
    const { survey, store, onDone } = renderSurvey();
    await atStep(1);
    fireEvent.change(screen.getByLabelText('What is your name?'), { target: { value: 'Wanjiru' } });
    click('Continue');
    await atStep(2);
    fireEvent.click(radio(/^Sensitive/));
    await continueTo(5, 2);
    click('Skip');
    await atStep(6);
    fireEvent.click(
      screen.getByRole('button', { name: 'Maintain consistency in beauty routines.' }),
    );
    click('Continue');
    expect(await screen.findByRole('heading', { name: 'Welcome, Wanjiru' })).toBeInTheDocument();

    click('Finish');
    await waitFor(() => expect(onDone).toHaveBeenCalled());
    expect(survey.completed).toBe(true);
    expect(survey.answers).toMatchObject({
      displayName: 'Wanjiru',
      skinType: 'sensitive',
      goals: ['consistency'],
    });
    const local = JSON.parse((await store.getItem(surveyStoreKey(DEMO_MEMBER.id))) ?? '{}');
    expect(local).toMatchObject({ skinType: 'sensitive', goals: ['consistency'] });
    expect(local).not.toHaveProperty('conditions');
  });

  it('keeps her answers on the phone and offers to finish later when offline', async () => {
    const { survey, store, onDone } = renderSurvey();
    await continueTo(2);
    fireEvent.click(radio(/^Dry/));
    survey.setOffline(true);
    await continueTo(5, 2);
    click('Skip');
    await continueTo(7, 6);
    click('Finish');
    expect(await screen.findByRole('alert')).toHaveTextContent(/offline/);
    expect(onDone).not.toHaveBeenCalled();
    const local = JSON.parse((await store.getItem(surveyStoreKey(DEMO_MEMBER.id))) ?? '{}');
    expect(local.skinType).toBe('dry');
    click('Finish later');
    expect(onDone).toHaveBeenCalled();
  });

  it('opens with her saved answers when she edits them from Me', async () => {
    renderSurvey({ answers: DEMO_ANSWERS, onClose: () => undefined });
    await atStep(1);
    expect(screen.getByLabelText('What is your name?')).toHaveValue('Amara');
    click('Continue');
    await atStep(2);
    expect(radio(/^Combination/)).toHaveAttribute('aria-checked', 'true');
  });
});
