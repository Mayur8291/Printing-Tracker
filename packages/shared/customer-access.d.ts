import type { Person, PersonDetail, createSquadClient } from './squad.js';

export type AccessPurpose = 'login' | 'reset';
export type AccessPerson = Person & Pick<PersonDetail, 'invitation_required'>;
export type AccessClient = Pick<ReturnType<typeof createSquadClient>, 'sendCustomerAccessEmail' | 'customerAccessEmailStatus'>;
export type AccessView = {
  purpose: AccessPurpose;
  state: 'choose' | 'unknown' | 'queued' | 'unchecked' | 'accepted' | 'failed' | 'unavailable' | 'limited';
  busy: boolean;
  blocked: string;
  message: [string, string] | null;
};
export function canOfferAccountHelp(actorRole: number, person: Person, allowed?: boolean): boolean;
export function maskedDestination(email?: string | null): string | null;
export const accessChoices: readonly {id: AccessPurpose; title: string; detail: string}[];
export function customerAccessIntent(client: AccessClient, person: AccessPerson, writable: boolean, newId: () => string, isCurrent: () => boolean): {
  subscribe(fn: () => void): () => void;
  snapshot(): AccessView;
  choose(purpose: AccessPurpose): void;
  submit(): Promise<void>;
};
export function accessAction(view: AccessView): string | null;
