import {
  AvatarRing,
  Button,
  InlineAlert,
  ListGroup,
  ListRow,
  Sheet,
  Switch,
  TextField,
} from '@poise/ui';
import {
  BarChart3,
  Bell,
  FileText,
  HeartPulse,
  Images,
  KeyRound,
  Lock,
  Mail,
  Stethoscope,
  Trash2,
  UserRound,
} from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { useAccountApi } from '../account/AccountProvider';
import type { ConsentKind } from '../account/api';
import { AuthProblem } from '../auth/api';
import { useAuth } from '../auth/AuthProvider';
import { useAvatar } from '../avatar/AvatarProvider';
import { AnalyticsExplainer } from '../auth/screens/Consent';
import { useHideNav } from '../app/NavChrome';
import { DeleteAccountSheet } from './DeleteAccountSheet';
import { useLoungeAccess } from '../lounge/LoungeProvider';
import { SurveyProblem } from '../survey/api';
import { useSurvey } from '../survey/SurveyProvider';
import { BackButton, Screen, ScreenTitle } from './parts';

const ICON = 'h-[17px] w-[17px]';
const messageOf = (e: unknown) =>
  e instanceof SurveyProblem || e instanceof AuthProblem
    ? e.message
    : new SurveyProblem('unknown').message;

/**
 * Me > Account and privacy (task 1.10): her details, how she signs in, every consent she can
 * change (each change is a new consents row), the legal pages and deleting her account.
 */
export function Account({
  onBack,
  onOpenTerms,
  onOpenPrivacyPolicy,
}: {
  onBack: () => void;
  onOpenTerms?: () => void;
  onOpenPrivacyPolicy?: () => void;
}) {
  const auth = useAuth();
  const { api: avatarApi, state: avatar, photoUrl: photo, setState: setAvatar } = useAvatar();
  const photoInLounge = avatar?.showInLounge ?? true;
  const account = useAccountApi();
  const survey = useSurvey();
  const { state: lounge, reload: reloadLounge } = useLoungeAccess();
  const [consents, setConsents] = useState<Partial<Record<ConsentKind, boolean>>>({});
  const [name, setName] = useState('');
  const [nameSaved, setNameSaved] = useState(false);
  const [nameTouched, setNameTouched] = useState(false);
  // Her answers can load after this screen opens: show the saved name until she types.
  const shownName = nameTouched ? name : (survey.answers?.displayName ?? '');
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirmHealthOff, setConfirmHealthOff] = useState(false);
  const [deleting, setDeleting] = useState(false);
  useHideNav(confirmHealthOff);

  useEffect(() => {
    let active = true;
    account.loadConsents().then(
      (latest) => active && setConsents(latest),
      () => undefined,
    );
    return () => {
      active = false;
    };
  }, [account]);

  async function attempt(key: string, fn: () => Promise<void>) {
    setBusy(key);
    setError(null);
    try {
      await fn();
    } catch (e) {
      setError(messageOf(e));
    } finally {
      setBusy(null);
    }
  }

  const setPush = (granted: boolean) =>
    attempt('push', async () => {
      await account.saveConsent('push_reminders', granted);
      setConsents((c) => ({ ...c, push_reminders: granted }));
    });

  const setHealth = (granted: boolean) =>
    attempt('health', async () => {
      // "Off" writes granted = false; the server's withdrawal trigger deletes her health answers.
      await survey.api.saveHealthConsent(granted);
      setConsents((c) => ({ ...c, health_answers: granted }));
      setConfirmHealthOff(false);
    });

  const setCare = (granted: boolean) =>
    attempt('care', async () => {
      await account.saveConsent('care', granted);
      setConsents((c) => ({ ...c, care: granted }));
      await reloadLounge();
    });

  function saveName(e: FormEvent) {
    e.preventDefault();
    const trimmed = shownName.trim();
    if (!trimmed) return;
    void attempt('name', async () => {
      await account.saveDisplayName(trimmed);
      await survey.rename(trimmed);
      setNameSaved(true);
    });
  }

  const access = lounge.status === 'ready' ? lounge.access : null;
  const showCare = Boolean(access?.careFlag && access.canAddCare);
  const careOn = consents.care ?? access?.careConsent ?? false;
  const healthOn = consents.health_answers === true;
  const pushOn = consents.push_reminders === true;
  const analyticsOn = auth.analyticsChoice === true;
  const method = auth.user?.provider === 'google' ? 'Google' : 'Email';

  return (
    <Screen>
      <BackButton label="Me" onClick={onBack} />
      <ScreenTitle>Account and privacy</ScreenTitle>

      <div className="mt-6 space-y-6">
        <section aria-label="Your details">
          <h2 className="type-eyebrow mb-2 ps-1 text-muted">Your details</h2>
          <div className="mb-3 flex items-center gap-3 ps-1" data-testid="account-avatar">
            <AvatarRing name={shownName || 'Me'} size={52} photo={photo ?? undefined} />
            <p className="type-meta text-muted">
              Lounge members see your photo next to your nickname. Change it on Me.
            </p>
          </div>
          <form onSubmit={saveName} className="flex items-start gap-2">
            <TextField
              className="flex-1"
              label="First name"
              value={shownName}
              autoComplete="given-name"
              maxLength={100}
              onChange={(next) => {
                setName(next);
                setNameTouched(true);
                setNameSaved(false);
              }}
              leading={<UserRound className={ICON} strokeWidth={1.8} />}
            />
            <Button
              type="submit"
              variant="secondary"
              className="min-h-14 px-5"
              disabled={busy !== null || !shownName.trim()}
            >
              Save
            </Button>
          </form>
          {nameSaved && (
            <p role="status" className="type-meta mt-2 ps-1 text-sage">
              Saved
            </p>
          )}
          <ListGroup className="mt-3">
            <ListRow
              icon={<Mail className={ICON} strokeWidth={1.8} />}
              label="Email"
              value={auth.user?.email ?? ''}
            />
            <ListRow
              icon={<KeyRound className={ICON} strokeWidth={1.8} />}
              label="Sign in method"
              value={method}
            />
          </ListGroup>
        </section>

        <ListGroup title="Your choices">
          <ListRow
            icon={<Images className={ICON} strokeWidth={1.8} />}
            label="Show my photo in the Lounge"
            detail={
              photoInLounge ? 'Members see it next to your nickname' : 'Hidden from other members'
            }
            trailing={
              <Switch
                checked={photoInLounge}
                onChange={(next) => {
                  if (busy === 'photo' || !avatar) return;
                  void attempt('photo', async () =>
                    setAvatar(await avatarApi.setShowInLounge(next)),
                  );
                }}
                label="Show my photo in the Lounge"
              />
            }
          />
          <ListRow
            icon={<Bell className={ICON} strokeWidth={1.8} />}
            label="Push reminders"
            detail={pushOn ? 'On, even when the app is closed' : 'Off'}
            trailing={
              <Switch
                checked={pushOn}
                onChange={(next) => void setPush(next)}
                label="Push reminders"
              />
            }
          />
          <ListRow
            icon={<HeartPulse className={ICON} strokeWidth={1.8} />}
            label="Health answers"
            detail="Seen only by you, never shared"
            trailing={
              <Switch
                checked={healthOn}
                onChange={(next) => (next ? void setHealth(true) : setConfirmHealthOff(true))}
                label="Health answers"
              />
            }
          />
          {showCare && (
            <ListRow
              icon={<Stethoscope className={ICON} strokeWidth={1.8} />}
              label="Care appointments"
              detail="Keep care visits private in your planner"
              trailing={
                <Switch
                  checked={careOn}
                  onChange={(next) => void setCare(next)}
                  label="Care appointments"
                />
              }
            />
          )}
          <ListRow
            icon={<BarChart3 className={ICON} strokeWidth={1.8} />}
            label="Share anonymous usage"
            detail={analyticsOn ? 'On, thank you' : 'Off'}
            trailing={
              <Switch
                checked={analyticsOn}
                onChange={(next) => void attempt('analytics', () => auth.chooseAnalytics(next))}
                label="Share anonymous usage"
              />
            }
          />
        </ListGroup>
        <div className="px-1">
          <AnalyticsExplainer />
        </div>
        {error && <InlineAlert tone="error">{error}</InlineAlert>}

        <ListGroup title="Legal">
          <ListRow
            icon={<FileText className={ICON} strokeWidth={1.8} />}
            label="Terms of Use"
            onPress={onOpenTerms ?? (() => undefined)}
          />
          <ListRow
            icon={<Lock className={ICON} strokeWidth={1.8} />}
            label="Privacy Policy"
            onPress={onOpenPrivacyPolicy ?? (() => undefined)}
          />
        </ListGroup>

        <ListGroup>
          <ListRow
            icon={<Trash2 className={ICON} strokeWidth={1.8} />}
            label="Delete my account"
            detail="Removes your account and everything in it"
            tone="danger"
            onPress={() => setDeleting(true)}
          />
        </ListGroup>
      </div>

      <Sheet
        open={confirmHealthOff}
        onClose={() => setConfirmHealthOff(false)}
        title="Turn off health answers?"
      >
        <p className="type-body text-plum">
          We delete your health answers straight away. You can add them again later from the survey.
        </p>
        <div className="mt-5 grid grid-cols-2 gap-3">
          <Button
            variant="secondary"
            className="min-h-12"
            onClick={() => setConfirmHealthOff(false)}
          >
            Keep them
          </Button>
          <Button
            className="min-h-12 bg-danger"
            disabled={busy !== null}
            onClick={() => void setHealth(false)}
          >
            Turn off
          </Button>
        </div>
      </Sheet>
      <DeleteAccountSheet open={deleting} onClose={() => setDeleting(false)} />
    </Screen>
  );
}
