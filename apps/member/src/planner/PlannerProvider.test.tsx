import { EMPTY_SNAPSHOT, type PlannerSnapshot } from '@poise/shared';
import { act, render, screen, waitFor } from '@testing-library/react';
import { useEffect } from 'react';
import { memoryStore, type KeyValueStore } from '../auth/storage';
import { createFakePlannerApi, sampleSteps, type FakePlannerApi } from './fakeApi';
import {
  PlannerApiProvider,
  PlannerProvider,
  usePlanner,
  type PlannerContextValue,
} from './PlannerProvider';

const NOW = new Date('2026-12-22T11:30:00+03:00');
const TODAY = '2026-12-22';
let planner: PlannerContextValue;

const capture = (value: PlannerContextValue) => {
  planner = value;
};

function Probe({ onValue }: { onValue: (value: PlannerContextValue) => void }) {
  const planner = usePlanner();
  useEffect(() => onValue(planner));
  return (
    <div>
      <p data-testid="status">{planner.status}</p>
      <p data-testid="pending">{planner.pending}</p>
      <p data-testid="notice">{planner.notice ?? ''}</p>
      <ul>
        {planner.snapshot.steps.map((s) => (
          <li key={s.id}>{s.name}</li>
        ))}
      </ul>
      <p data-testid="ticks">
        {planner.snapshot.completions
          .filter((c) => c.date === planner.today)
          .map((c) => c.stepId)
          .sort()
          .join(',')}
      </p>
    </div>
  );
}

function mount(api: FakePlannerApi, store: KeyValueStore = memoryStore()) {
  render(
    <PlannerApiProvider api={api} store={store}>
      <PlannerProvider memberId="amara" now={NOW}>
        <Probe onValue={capture} />
      </PlannerProvider>
    </PlannerApiProvider>,
  );
  return store;
}

const ready = () => waitFor(() => expect(screen.getByTestId('status')).toHaveTextContent('ready'));

describe('PlannerProvider (task 1.13)', () => {
  it('shows the cached planner at once, before the server answers', async () => {
    const cached: PlannerSnapshot = {
      ...EMPTY_SNAPSHOT,
      steps: [{ ...sampleSteps(TODAY)[0]!, name: 'Cached cleanser' }],
    };
    const api = createFakePlannerApi({ now: NOW, preset: 'loading' });
    mount(api, memoryStore({ 'pnd.planner.amara': JSON.stringify(cached) }));
    expect(await screen.findByText('Cached cleanser')).toBeInTheDocument();
    expect(screen.getByTestId('status')).toHaveTextContent('ready');
  });

  it('replaces the cache with the server read and caches it', async () => {
    const api = createFakePlannerApi({ now: NOW });
    const store = mount(api);
    expect(await screen.findByText('Gentle cleanser')).toBeInTheDocument();
    await waitFor(async () =>
      expect(await store.getItem('pnd.planner.amara')).toContain('Gentle cleanser'),
    );
  });

  it('with no cache and no connection, the lists show the error state', async () => {
    const api = createFakePlannerApi({ now: NOW });
    api.offline = true;
    mount(api);
    await waitFor(() => expect(screen.getByTestId('status')).toHaveTextContent('error'));
  });

  it('a tick made offline shows at once, waits in the queue, and syncs when back online', async () => {
    const api = createFakePlannerApi({ now: NOW });
    const store = mount(api);
    await ready();
    expect(screen.getByTestId('ticks')).toHaveTextContent('m1,m2,m3');

    api.offline = true;
    act(() => planner.toggle('m4', true));
    expect(screen.getByTestId('ticks')).toHaveTextContent('m1,m2,m3,m4');
    await waitFor(() => expect(screen.getByTestId('pending')).toHaveTextContent('1'));
    expect(await store.getItem('pnd.planner.queue.amara')).toContain('m4');
    expect(api.writes).toEqual([]);

    api.offline = false;
    await act(async () => {
      window.dispatchEvent(new Event('online'));
    });
    await waitFor(() => expect(screen.getByTestId('pending')).toHaveTextContent('0'));
    expect(api.writes).toEqual([`tick m4 ${TODAY}`]);
    expect(api.state.completions).toContainEqual({ stepId: 'm4', date: TODAY });
  });

  it('ticking twice on the same day is one row on the server', async () => {
    const api = createFakePlannerApi({ now: NOW });
    mount(api);
    await ready();
    await act(async () => planner.toggle('m4', true));
    await act(async () => planner.toggle('m4', true));
    await waitFor(() => expect(screen.getByTestId('pending')).toHaveTextContent('0'));
    expect(api.state.completions.filter((c) => c.stepId === 'm4' && c.date === TODAY)).toHaveLength(
      1,
    );
  });

  it('online, a step over the plan limit is refused with the server wording and never shows', async () => {
    const api = createFakePlannerApi({ now: NOW, maxSteps: 9 });
    mount(api);
    await ready();
    let message: string | null = null;
    await act(async () => {
      message = await planner.addStep({ name: 'Lip balm', part: 'evening' });
    });
    expect(message).toBe('Your plan allows 9 routine steps. Upgrade for more.');
    expect(screen.queryByText('Lip balm')).toBeNull();
  });

  it('offline, a step over the limit shows, then is undone at sync with the server wording', async () => {
    const api = createFakePlannerApi({ now: NOW, maxSteps: 9 });
    mount(api);
    await ready();
    api.offline = true;
    await act(async () => {
      expect(await planner.addStep({ name: 'Lip balm', part: 'evening' })).toBeNull();
    });
    expect(screen.getByText('Lip balm')).toBeInTheDocument();

    api.offline = false;
    await act(async () => {
      window.dispatchEvent(new Event('online'));
    });
    await waitFor(() =>
      expect(screen.getByTestId('notice')).toHaveTextContent(
        'Your plan allows 9 routine steps. Upgrade for more.',
      ),
    );
    await waitFor(() => expect(screen.queryByText('Lip balm')).toBeNull());
    expect(screen.getByTestId('pending')).toHaveTextContent('0');
  });

  it('a queued write left from last time is sent when the app opens', async () => {
    const api = createFakePlannerApi({ now: NOW });
    const store = memoryStore({
      'pnd.planner.queue.amara': JSON.stringify([
        {
          id: 'q1',
          queuedAt: NOW.toISOString(),
          op: { kind: 'tick', completion: { stepId: 'e1', date: TODAY } },
        },
      ]),
    });
    mount(api, store);
    await waitFor(() => expect(api.writes).toEqual([`tick e1 ${TODAY}`]));
    await waitFor(() => expect(screen.getByTestId('ticks')).toHaveTextContent('e1'));
  });
});
