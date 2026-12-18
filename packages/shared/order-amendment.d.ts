import type { OrderPlacementDetails, OrderSummary, QuoteLineInput, Version, createSquadClient } from './squad.js';
export type AmendmentRow = {
  key: string;
  label: string;
  line: QuoteLineInput;
  settings: NonNullable<OrderPlacementDetails['line_settings']>[string];
  source: {itemId:string;version:Version;baseline:string};
};
export function loadAmendmentSelection(client:ReturnType<typeof createSquadClient>,order:OrderSummary):Promise<AmendmentRow[]>;
export function amendmentLineState(row:AmendmentRow):string;
export function positiveQuantity(value:unknown):number;
