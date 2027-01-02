// Loading, empty and error states for the planner lists (task 1.13). Calm: a soft skeleton, never
// a spinner; an empty list says so kindly; an error offers Retry.
import { PLANNER_MESSAGES } from '@poise/shared';
import { Button, Card, EmptyState, Skeleton } from '@poise/ui';

export function ListSkeleton({ label, rows = 3 }: { label: string; rows?: number }) {
  return (
    <Card className="mt-4 space-y-3 px-5 py-5" data-testid="list-skeleton">
      <Skeleton label={label} className="h-5 w-2/3" />
      {Array.from({ length: rows }, (_, i) => (
        <Skeleton key={i} className="h-12 w-full" />
      ))}
    </Card>
  );
}

export function EmptyLine({
  title = 'Nothing planned yet',
  body,
}: {
  title?: string;
  body?: string;
}) {
  return (
    <Card className="mt-4">
      <EmptyState title={title} {...(body ? { body } : {})} />
    </Card>
  );
}

export function RetryError({ onRetry }: { onRetry: () => void }) {
  return (
    <Card className="mt-4 px-5 py-5" role="alert">
      <p className="text-[15px] text-plum">{PLANNER_MESSAGES.load}</p>
      <Button variant="secondary" className="mt-3 min-h-12" onClick={onRetry}>
        Retry
      </Button>
    </Card>
  );
}
