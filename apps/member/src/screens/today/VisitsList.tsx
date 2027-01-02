import { Card, StatusChip } from '@poise/ui';
import type { VisitRow } from '../../planner/derive';
import { Eyebrow } from '../parts';
import { EmptyLine } from '../states';

function dayLabel(key: string, today: string): string {
  if (key === today) return 'Today';
  return new Date(`${key}T12:00:00Z`).toLocaleDateString('en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  });
}

/** Her next visit and the recent ones, kept or missed. */
export function VisitsList({ visits, today }: { visits: VisitRow[]; today: string }) {
  const upcoming = visits.filter((v) => v.status === 'upcoming');
  const past = visits.filter((v) => v.status !== 'upcoming');
  const group = (title: string, list: VisitRow[]) =>
    list.length > 0 && (
      <section>
        <Eyebrow>{title}</Eyebrow>
        <Card className="mt-2 px-4 py-1">
          <ul className="divide-y divide-line">
            {list.map((v) => (
              <li key={v.id} className="flex min-h-16 items-center gap-3 py-2.5">
                <div className="min-w-0 flex-1">
                  <p className="text-[15px] font-semibold text-plum">{v.service}</p>
                  <p className="text-[13px] text-muted">
                    {v.place ? `${v.place}, ` : ''}
                    {dayLabel(v.date, today)}, {v.timeLabel}
                  </p>
                </div>
                {v.status === 'kept' && <StatusChip tone="sage">Kept</StatusChip>}
                {v.status === 'missed' && <StatusChip tone="rose">Missed</StatusChip>}
                {v.status === 'upcoming' && <StatusChip tone="burgundy">Booked</StatusChip>}
              </li>
            ))}
          </ul>
        </Card>
      </section>
    );
  if (visits.length === 0) return <EmptyLine title="No visits yet" body="Add one from Calendar." />;
  return (
    <div className="space-y-4">
      {group('Coming up', upcoming)}
      {group('Recent', past)}
    </div>
  );
}
