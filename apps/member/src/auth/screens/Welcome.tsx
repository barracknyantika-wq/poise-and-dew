import { Button, InlineAlert } from '@poise/ui';
import { useAuth } from '../AuthProvider';
import { SheetPage, StaggerForm } from '../AuthScene';

/** First screen when signed out: one line about the app and two clear ways in. */
export function Welcome({
  onCreateAccount,
  onSignIn,
  onOpenPrivacy,
  onOpenTerms,
}: {
  onCreateAccount: () => void;
  onSignIn: () => void;
  onOpenPrivacy: () => void;
  onOpenTerms: () => void;
}) {
  const { notice } = useAuth();
  return (
    <SheetPage onOpenPrivacy={onOpenPrivacy} onOpenTerms={onOpenTerms}>
      <StaggerForm className="space-y-3">
        {notice && (
          <InlineAlert tone="success" className="mb-2">
            {notice}
          </InlineAlert>
        )}
        <p className="type-body mb-4 text-[17px] leading-relaxed text-plum">
          Visits, routines and reminders, all in one calm place.
        </p>
        <Button block className="min-h-14" onClick={onCreateAccount}>
          Create an account
        </Button>
        <Button variant="secondary" block className="min-h-14" onClick={onSignIn}>
          Sign in
        </Button>
      </StaggerForm>
    </SheetPage>
  );
}
