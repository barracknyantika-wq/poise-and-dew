import { describe, expect, it, vi } from 'vitest';
import { createAnalytics } from './analytics';

describe('analytics', () => {
  it('sends nothing without consent', () => {
    const a = createAnalytics();
    const transport = vi.fn();
    a.setTransport(transport);
    expect(a.track('screen_opened', { screen: 'today' })).toBe(false);
    expect(transport).not.toHaveBeenCalled();
  });

  it('sends allowed events after she opts in, and stops when she opts out', () => {
    const a = createAnalytics();
    const transport = vi.fn();
    a.setTransport(transport);
    a.setConsent(true);
    expect(a.track('screen_opened', { screen: 'calendar' })).toBe(true);
    expect(a.track('visit_added', {})).toBe(true);
    expect(transport).toHaveBeenCalledWith('screen_opened', { screen: 'calendar' });
    a.setConsent(false);
    expect(a.track('routine_step_completed', { part: 'morning' })).toBe(false);
    expect(transport).toHaveBeenCalledTimes(2);
  });

  it('sends nothing without a transport (no provider yet)', () => {
    const a = createAnalytics();
    a.setConsent(true);
    expect(a.track('survey_completed', {})).toBe(false);
  });

  it('rejects names, emails, answers or any free text, at compile time and at run time', () => {
    const a = createAnalytics();
    const transport = vi.fn();
    a.setTransport(transport);
    a.setConsent(true);
    // @ts-expect-error an email is not an allowed property
    expect(a.track('screen_opened', { screen: 'today', email: 'amara@example.test' })).toBe(false);
    // @ts-expect-error a free-text screen name is not allowed
    expect(a.track('screen_opened', { screen: 'Amara profile' })).toBe(false);
    // @ts-expect-error survey answers are not an allowed property
    expect(a.track('survey_completed', { skin_type: 'combination' })).toBe(false);
    expect(transport).not.toHaveBeenCalled();
  });
});
