import { accountMail } from './account-mail.ts';
import { accountCrypto } from '../_shared/squad-account-crypto.ts';
import { proofMailer } from '../_shared/squad-mail.ts';
import type { Rpc } from './handler.ts';

const flow = '11111111-1111-4111-8111-111111111111';
const address = 'synthetic@example.invalid';
const code = '48602513';
const crypto = accountCrypto('test-only-never-production-mail-secret');
const job = { id: 'synthetic-job', lease_token: 'private-lease' };

for (
  const [status, command, response, reason, outcome] of [
    [
      450,
      'DATA',
      '450 Message not queued: recipient is suppressed',
      'recipient_suppressed',
      'MAIL_REJECTED',
    ],
    [
      450,
      'RCPT TO',
      'Recipient is SUPPRESSED.',
      'recipient_suppressed',
      'MAIL_REJECTED',
    ],
    [
      450,
      'DATA',
      '450 Requested mail action not taken',
      'temporary',
      'PROVIDER_UNAVAILABLE',
    ],
    [451, 'DATA', '451 Try again later', 'temporary', 'PROVIDER_UNAVAILABLE'],
    [
      550,
      'RCPT TO',
      '550 No such mailbox',
      'message_rejected',
      'MAIL_REJECTED',
    ],
    [
      554,
      'DATA',
      '554 Transaction failed',
      'message_rejected',
      'MAIL_REJECTED',
    ],
    [
      undefined,
      'CONN',
      'connection lost',
      'unconfirmed',
      'PROVIDER_UNAVAILABLE',
    ],
  ] as const
) {
  Deno.test('account email handles ' + response, async () => {
    const logs: string[] = [];
    const finish: Record<string, unknown>[] = [];
    const original = console.error;
    let closed = false;
    const cipher = await crypto.seal(flow, address, code);
    const rpc: Rpc = async (name, args) => {
      if (name === 'squad_account_mail_prepare') {
        return {
          flow_id: flow,
          email: address,
          purpose: 'login',
          ciphertext: cipher,
          expires_at: new Date(Date.now() + 600000).toISOString(),
        };
      }
      if (name !== 'squad_account_mail_finish') throw Error('unexpected RPC');
      finish.push(args);
      return {
        id: job.id,
        state: args.p_error === 'MAIL_REJECTED' ? 'dead' : 'pending',
      };
    };
    const send = proofMailer({
      projectRef: 'levwrmvqdntngeasrtnb',
      host: 'smtp.invalid',
      port: 465,
      username: 'fixture',
      password: 'fixture',
      sender: 'sender@example.invalid',
    }, () => ({
      close() {
        closed = true;
      },
      async sendMail() {
        throw Object.assign(new Error('private details'), {
          responseCode: status,
          command,
          response: response + ' ' + address + ' ' + code,
        });
      },
    }));
    try {
      console.error = (...values) => logs.push(values.join(' '));
      await accountMail(rpc, crypto, send)(job);
    } finally {
      console.error = original;
    }
    if (
      !closed || finish.length !== 1 || finish[0].p_sent !== false ||
      finish[0].p_error !== outcome
    ) {
      throw Error('wrong disposition');
    }
    const log = logs.find((line) =>
      line.startsWith('SCOTT_PROOF_MAIL_FAILURE')
    );
    if (!log?.includes(job.id) || !log.includes(reason)) {
      throw Error('missing safe job diagnostics');
    }
    if (
      [address, code, cipher, 'private details', job.lease_token, response]
        .some((v) => logs.join('').includes(v))
    ) {
      throw Error('sensitive data in logs');
    }
  });
}
