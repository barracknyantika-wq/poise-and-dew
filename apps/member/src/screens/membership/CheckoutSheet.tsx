import { Button, InlineAlert, Segmented, Sheet, TextField } from '@poise/ui';
import {
  CHECKOUT_NOT_AVAILABLE_MESSAGE,
  createCheckout,
  normaliseKenyanPhone,
  type PaidPlanKey,
  type PayChannel,
} from '@poise/shared';
import { ShieldCheck, Smartphone } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useHideNav } from '../../app/NavChrome';
import { formatKes } from './plans';

const ICON = 'h-[18px] w-[18px]';

/**
 * Pay for a plan (task 1.10, UI only). M-Pesa asks for her phone number; Card only hands over
 * to Paystack's hosted page. This app never asks for a card number, expiry or CVC.
 */
export function CheckoutSheet({
  open,
  onClose,
  plan,
  planName,
  price,
}: {
  open: boolean;
  onClose: () => void;
  plan: PaidPlanKey;
  planName: string;
  price: number | null;
}) {
  const [channel, setChannel] = useState<PayChannel>('mpesa');
  const [phone, setPhone] = useState('');
  const [phoneError, setPhoneError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  useHideNav(open);

  function close() {
    setPhoneError(null);
    setMessage(null);
    onClose();
  }

  async function start(normalised?: string) {
    setBusy(true);
    setMessage(null);
    try {
      const result = await createCheckout({ plan, channel, phone: normalised });
      // Phase 4: open result.authorizationUrl (Card) or wait for the webhook (M-Pesa).
      if (!result.ok) setMessage(CHECKOUT_NOT_AVAILABLE_MESSAGE);
    } catch {
      setMessage(CHECKOUT_NOT_AVAILABLE_MESSAGE);
    } finally {
      setBusy(false);
    }
  }

  function payWithMpesa(e: FormEvent) {
    e.preventDefault();
    const normalised = normaliseKenyanPhone(phone);
    if (!normalised) {
      setPhoneError('Please enter a Kenyan number, like 0712 345 678.');
      return;
    }
    setPhoneError(null);
    void start(normalised);
  }

  const payLabel = price === null ? 'Pay' : `Pay ${formatKes(price)}`;

  return (
    <Sheet open={open} onClose={close} title={`Pay for ${planName}`}>
      <Segmented
        label="Pay with"
        size="lg"
        value={channel}
        onChange={(next) => {
          setChannel(next);
          setMessage(null);
        }}
        options={[
          { value: 'mpesa', label: 'M-Pesa' },
          { value: 'card', label: 'Card' },
        ]}
      />

      {channel === 'mpesa' ? (
        <form onSubmit={payWithMpesa} noValidate className="mt-5 space-y-4">
          <TextField
            variant="filled"
            label="M-Pesa phone number"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            value={phone}
            onChange={(next) => {
              setPhone(next);
              setPhoneError(null);
            }}
            leading={
              <span className="flex items-center gap-1.5 text-[15px] font-semibold text-plum">
                <Smartphone className={ICON} strokeWidth={1.8} aria-hidden="true" />
                +254
              </span>
            }
            hint="We send the payment prompt to this phone."
            error={phoneError}
          />
          <Button type="submit" className="min-h-12 w-full" disabled={busy}>
            {payLabel}
          </Button>
        </form>
      ) : (
        <div className="mt-5 space-y-3">
          <p className="type-body text-plum">
            You enter your card on Paystack&apos;s secure page, then come back here.
          </p>
          <Button className="min-h-12 w-full" disabled={busy} onClick={() => void start()}>
            Continue to Paystack
          </Button>
        </div>
      )}

      {message && (
        <div className="mt-4">
          <InlineAlert tone="info">{message}</InlineAlert>
        </div>
      )}

      <p className="type-meta mt-5 flex items-start gap-2 text-muted">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-sage" strokeWidth={1.8} />
        Secure payment by Paystack. Card details are entered on their page, never in this app.
      </p>
    </Sheet>
  );
}
