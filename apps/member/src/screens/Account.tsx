import { ListGroup, ListRow } from '@poise/ui';
import { Mail, Trash2 } from 'lucide-react';
import { useAuth } from '../auth/AuthProvider';
import { BackButton, Screen, ScreenTitle } from './parts';

/** Me > Account: her sign-in email and the way to delete her account. */
export function Account({ onBack, onDelete }: { onBack: () => void; onDelete: () => void }) {
  const { user } = useAuth();
  return (
    <Screen>
      <BackButton label="Me" onClick={onBack} />
      <ScreenTitle>Account</ScreenTitle>
      <div className="mt-6 space-y-6">
        <ListGroup title="Signed in as">
          <ListRow
            icon={<Mail className="h-[17px] w-[17px]" strokeWidth={1.8} />}
            label={user?.email ?? 'Your account'}
          />
        </ListGroup>
        <ListGroup>
          <ListRow
            icon={<Trash2 className="h-[17px] w-[17px]" strokeWidth={1.8} />}
            label="Delete my account"
            detail="Removes your account and everything in it"
            tone="accent"
            onPress={onDelete}
          />
        </ListGroup>
      </div>
    </Screen>
  );
}
