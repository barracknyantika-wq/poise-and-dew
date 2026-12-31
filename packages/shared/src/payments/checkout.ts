/**
 * Checkout, client side (task 1.10, UI only). The app never collects card details: Card opens
 * Paystack's hosted page and M-Pesa sends a prompt to her phone. Payment is confirmed only by
 * the server webhook after signature verification (Phase 4).
 */

export type PaidPlanKey = 'member' | 'pro';
export type PayChannel = 'mpesa' | 'card';

export interface CheckoutRequest {
  plan: PaidPlanKey;
  channel: PayChannel;
  /** Normalised 2547XXXXXXXX or 2541XXXXXXXX; required for M-Pesa. */
  phone?: string;
}

export type CheckoutResult =
  | { ok: true; reference: string; authorizationUrl?: string }
  | { ok: false; reason: 'not_available' };

/** Shown whenever checkout is not open yet. Nothing is charged. */
export const CHECKOUT_NOT_AVAILABLE_MESSAGE = 'Payments open soon. Nothing was charged.';

/**
 * Normalises a Kenyan mobile number to 254XXXXXXXXX (12 digits, no plus), the form M-Pesa
 * expects. Accepts 07XXXXXXXX, 01XXXXXXXX, 7XXXXXXXX, 1XXXXXXXX, 2547..., 2541... and +254...
 * Spaces, dashes, dots and brackets are ignored. Returns null for anything else.
 */
export function normaliseKenyanPhone(input: string): string | null {
  const compact = input.trim().replace(/[\s\-.()]/g, '');
  if (!/^\+?\d+$/.test(compact)) return null;
  const digits = compact.replace(/^\+/, '');
  let local: string;
  if (compact.startsWith('+')) {
    if (!digits.startsWith('254')) return null;
    local = digits.slice(3);
  } else if (digits.startsWith('254')) {
    local = digits.slice(3);
  } else if (digits.startsWith('0')) {
    local = digits.slice(1);
  } else {
    local = digits;
  }
  return /^[17]\d{8}$/.test(local) ? `254${local}` : null;
}

/**
 * Starts a checkout. A stub until the Phase 4 Edge Function exists: it always answers
 * "not available yet" and never charges anything.
 */
export async function createCheckout(request: CheckoutRequest): Promise<CheckoutResult> {
  void request;
  return { ok: false, reason: 'not_available' };
}
