import {CountBadge, useFilterCounts, peopleArgs} from '../../components/FilterCounts';
import AssignmentTransfer from "./AssignmentTransfer";
import { useSquad } from "../../data/hooks";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { ResourceState } from "../../components";
import { SearchHeader, LoadMore, useInfiniteSquadList } from "../../components/parity";
import { CommandDialog, Field } from "../orders/CommerceUI";
import PeoplePicker from "../people/PeoplePicker";
import { selectVisiblePeople } from "../people/peopleModel";
import { Sc1StaffHead } from "../coordinators/Sc1Staff";

/** Flutter ChangeCustomersScView: filter by Sales Co, select customers (Select All), choose the new SC and apply. */
export default function ChangeScPage({ sdk, identity, environment, canWrite, scott }) {
  const { scope } = useSquad();
  const [filter, setFilter] = useState(""), [term, setTerm] = useState(""), [selected, setSelected] = useState({}), [open, setOpen] = useState(false);
  const filters = { role: 3, search: term, ...(filter ? { coordinator_id: filter } : {}) };
  const totals=useFilterCounts([{key:'total',source:'people_list',args:peopleArgs(filters)}]);
  const list = useInfiniteSquadList(["change-sc", filters], (sdk, cursor) => sdk.people(filters, { cursor, limit: 30 }));
  const count = Object.keys(selected).length, all = count === 100 || (list.rows.length > 0 && list.rows.every((p) => selected[p.id]));
  const search = (t) => { setTerm(t); setSelected({}); };
  const picker = <PeoplePicker sdk={sdk} identity={identity} environment={environment} kind="coordinators" label="Filter by Sales Co" name="filter" value={filter} onChange={(v) => { setFilter(v); setSelected({}); }} />;
  const update = count > 0 && <Button disabled={!canWrite} className={scott ? "w-full" : undefined} onClick={() => setOpen(true)}>Select SC to Update</Button>;
  return <div className={scott ? "space-y-4 sc1-staff" : "space-y-4"}>
    {scott ? <Sc1StaffHead title="Change SC" caption={<CountBadge value={totals.total}/>} searchLabel="Search Customers" onSearch={search} onRefresh={list.refetch} refreshing={list.isFetching} filters={picker} filterCount={filter ? 1 : 0} /> : <>
    {picker}
    <SearchHeader title="Customers" count={totals.total} placeholder="Search Customers" onSearch={search} onRefresh={list.refetch} refreshing={list.isFetching} />
    </>}
    <AssignmentTransfer key={JSON.stringify([scope,identity.id,canWrite])} filters={filters} total={totals.total}
      selected={selected} onChanged={()=>setSelected({})}/>
    <div className="flex flex-wrap items-center gap-3">
      <label className={scott ? "sc1-staff-select" : "flex items-center gap-2 text-sm"}><input type="checkbox" checked={all} onChange={() => setSelected((cur) => selectVisiblePeople(cur, list.rows, !all))} />Select loaded customers (up to 100)</label>
      <span className="text-sm text-muted-foreground">{count} selected · maximum 100</span>
      {!scott && update}
    </div>
    {list.isLoading ? <ResourceState status="loading" /> : list.error ? <ResourceState status="error" error={list.error} onRetry={list.refetch} /> : list.rows.length === 0 ? <ResourceState title="No customers found" /> :
      <ul className={scott ? "sc1-staff-cards" : "divide-y rounded-xl border"}>{list.rows.map((p) => <li key={p.id}><label className={scott ? undefined : "flex cursor-pointer items-center gap-3 p-3"}>
        <input type="checkbox" checked={!!selected[p.id]} disabled={!selected[p.id] && count >= 100} onChange={(e) => setSelected((cur) => selectVisiblePeople(cur, [p], e.target.checked))} />
        <span className="min-w-0"><strong className="block truncate">{p.company_name || p.name || `Account #${p.id}`}</strong><span className="block truncate text-xs text-muted-foreground">{p.email}</span></span></label></li>)}</ul>}
    <LoadMore hasMore={list.hasNextPage} loading={list.isFetchingNextPage} onMore={() => list.fetchNextPage()} />
    {scott && update && <div className="sc1-cart-bar">{update}</div>}
    {open && <CommandDialog title="Assign coordinator" description="Eligible pending orders follow the new coordinator. Coverage orders and completed history stay unchanged." open onClose={() => setOpen(false)} disabled={!canWrite}
      onSubmit={(v, c) => sdk.reassignCustomers(Object.values(selected), v.coordinator, v.reason, c.idempotencyKey)} onSuccess={() => { setSelected({}); list.refetch(); }}>
      <PeoplePicker sdk={sdk} identity={identity} environment={environment} kind="coordinators" label="Sales Co" name="coordinator" required />
      <Field label="Reason" name="reason" minLength={3} required />
    </CommandDialog>}
  </div>;
}
