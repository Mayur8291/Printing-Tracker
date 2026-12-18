/** Customer access sends are independent of profile management and assignment. */
export function canOfferAccountHelp(actorRole, person, allowed = true) {
  return [0, 1].includes(actorRole) && person?.role === 3 && allowed === true;
}

export function maskedDestination(email) {
  if (typeof email !== 'string') return null;
  const match = /^([^\s@]+)@([^\s@]+\.[^\s@]+)$/.exec(email.trim());
  if (!match) return null;
  return (match[1].length > 1 ? Array.from(match[1])[0] : '') + '•••@' + match[2];
}

export const accessChoices = [
  { id: 'login', title: 'Sign-in link', detail: 'Sign in once and keep the current password.' },
  { id: 'reset', title: 'Password reset', detail: 'Let the customer choose a new password.' },
];

function unavailable(person, writable) {
  if (!writable) return 'This workspace is read-only. Email actions are unavailable.';
  if (person.disabled) return 'Sign-in is disabled for this customer.';
  if (!maskedDestination(person.email)) return 'A registered email address is required. Contact support to verify the account.';
  if (person.invitation_required) return 'This customer needs to accept an invitation first.';
  return '';
}

function message(state, wait) {
  switch (state) {
    case 'queued': return ['Email queued', 'Check the status in a moment or close this screen.'];
    case 'accepted': return ['Email accepted for delivery', 'Ask the customer to check their inbox and spam folder.'];
    case 'failed': return ['Couldn’t send email', 'Check the customer’s account before trying again.'];
    case 'unavailable': return ['Account help unavailable', 'Check the account or contact support.'];
    case 'limited': return ['Please wait', wait > 0 ? 'Try again in ' + Math.ceil(wait) + ' seconds.' : 'Please try again later.'];
    case 'unknown': return ['Request unconfirmed', 'Retry this same request to avoid sending an extra email.'];
    case 'unchecked': return ['Status unavailable', 'The email was queued. Check again in a moment.'];
  }
}

/** A single confirmation dialog owns one idempotent intent. No background sends.
 * A status refresh can never resubmit, even if the refresh itself failed. */
export function customerAccessIntent(client, person, writable, newId, isCurrent) {
  const blocked = unavailable(person, writable);
  const listeners = new Set();
  let requestId, receiptId;
  let view = { purpose: 'login', busy: false, blocked, state: 'choose', message: null };
  function update(patch) {
    view = { ...view, ...patch };
    for (const fn of listeners) fn();
  }
  function show(state, wait) {
    update({ state, busy: false, message: message(state, wait) });
  }
  return {
    subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    snapshot() { return view; },
    choose(purpose) {
      if (view.busy || blocked || view.state !== 'choose' || !accessChoices.some(item => item.id === purpose)) return;
      update({ purpose });
    },
    async submit() {
      if (view.busy || blocked || person.role !== 3 || !isCurrent()) return;
      if (!['choose', 'unknown', 'queued', 'unchecked'].includes(view.state)) return;
      update({ busy: true });
      try {
        requestId ??= newId();
        const result = receiptId
          ? await client.customerAccessEmailStatus(receiptId)
          : await client.sendCustomerAccessEmail(person.id, view.purpose, requestId);
        if (!isCurrent()) return;
        if (!result || typeof result.receipt_id !== 'string' || !result.receipt_id || !['queued','accepted','failed','limited','unavailable'].includes(result.state)
          || (receiptId && result.receipt_id !== receiptId)
        ) {
          throw new Error('Missing receipt');
        }
        receiptId = result.receipt_id;
        show(result.state, result.retry_after);
      } catch (error) {
        if (!isCurrent()) return;
        if (['forbidden','session','not_found','validation','conflict','unavailable'].includes(error?.kind)) show('unavailable');
        else show(receiptId ? 'unchecked' : 'unknown');
      }
    },
  };
}

export function accessAction(view) {
  if (view.blocked) return null;
  if (view.state === 'queued' || view.state === 'unchecked') return view.busy ? 'Checking…' : 'Check status';
  if (view.state === 'unknown') return view.busy ? 'Retrying…' : 'Retry request';
  if (view.state !== 'choose') return null;
  if (view.busy) return 'Sending…';
  return view.purpose === 'login' ? 'Send sign-in link' : 'Send reset link';
}
