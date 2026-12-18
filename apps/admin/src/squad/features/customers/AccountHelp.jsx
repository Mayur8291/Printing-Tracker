import React, { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { ArrowLeft, CheckCircle2, ChevronRight, CircleAlert, Clock3, KeyRound, Loader2, LogIn, Mail, Search, Send } from 'lucide-react';
import { accessAction, accessChoices, canOfferAccountHelp, customerAccessIntent, maskedDestination } from '@canto/shared/customer-access';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { useSquad, useSquadQuery } from '../../data/hooks';

const displayName = p => p.company_name || p.name || 'Customer #' + p.id;

export default function AccountHelp({ person, compact = false }) {
  const { identity, canWrite, scope } = useSquad();
  const [open, setOpen] = useState(false);
  const [selection, select] = useState(null);
  const allowed = identity.capabilities?.can_send_customer_access_email;
  if (person ? !canOfferAccountHelp(identity.role, person, allowed) : identity.role !== 1 || allowed === false) return null;
  const target = person || selection;
  return <Dialog open={open} onOpenChange={value => {setOpen(value); if (!value) select(null);}}>
    <DialogTrigger asChild>
      <Button type="button" size={compact ? 'sm' : 'default'} variant={compact ? 'ghost' : 'outline'}
        aria-label={person ? 'Account help for ' + displayName(person) : 'Account help for any customer'}>
        <Mail aria-hidden/>{person ? 'Account help' : 'Help any customer'}
      </Button>
    </DialogTrigger>
    {open && <DialogContent className="max-h-[92dvh] w-[calc(100%-2rem)] max-w-md gap-5 overflow-y-auto rounded-2xl p-5 sm:rounded-2xl sm:p-6">
      <DialogHeader className="pr-6 text-left">
        <DialogTitle className="text-xl">Account help</DialogTitle>
        <DialogDescription>{target ? 'Links go only to the customer’s registered email.' : 'Find a customer, including those assigned to another coordinator.'}</DialogDescription>
      </DialogHeader>
      {target && <Delivery key={JSON.stringify([scope,target.id,target.version,canWrite])} person={target} back={!person ? () => select(null) : null}/>}
      {!person && <CustomerLookup hidden={!!target} select={select}/>}
    </DialogContent>}
  </Dialog>;
}

function CustomerLookup({hidden, select}) {
  const [search, setSearch] = useState('');
  const [term, setTerm] = useState('');
  const [stack, setStack] = useState([null]);
  const cursor = stack.at(-1);
  const query = useSquadQuery(['access-lookup', term, cursor], ({sdk}) =>
    sdk.coordinatorCustomers({assignment:'all', search:term}, {limit:5,cursor}),
    {enabled:!!term && !hidden, staleTime:0, gcTime:0});
  const rows = query.data?.data?.filter(row => row.role === 3) || [];
  if (hidden) return null;
  return <div className="min-w-0 space-y-3">
    <form className="flex gap-2" onSubmit={e => {
      e.preventDefault();
      if (!search.trim()) return;
      setStack([null]);
      if (term === search.trim() && !cursor) void query.refetch();
      setTerm(search.trim());
    }}>
      <Input aria-label="Find a customer" placeholder="Name, company, email or ID" className="min-w-0"
        value={search} maxLength={100} onChange={e => {setSearch(e.target.value); setTerm('');}}/>
      <Button type="submit" aria-label="Search all customers" disabled={!search.trim()}><Search/></Button>
    </form>
    <div role="status" className="text-sm text-muted-foreground">
      {!term ? null : query.isFetching ? 'Searching…' : query.error ? 'Couldn’t load customers. Search again.' : !rows.length ? 'No matches. Try a different name or customer ID.' : null}
    </div>
    {!!term && !query.isFetching && !query.error && <>
      <div className="divide-y">
        {rows.map(p => <button type="button" key={p.id} onClick={() => select(p)}
          className="flex w-full items-center gap-3 rounded-lg px-2 py-3 text-left hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring">
          <span className="min-w-0 flex-1 text-sm">
            <strong className="block break-words">{displayName(p)}</strong>
            <span className="block break-all text-muted-foreground">#{p.id} · {maskedDestination(p.email) || 'No email'}</span>
            <span className="text-xs text-muted-foreground">{p.assignment === 'mine' ? 'Assigned to you' : p.assignment === 'unassigned' ? 'Unassigned' : p.coordinator_name || 'Assigned to another coordinator'}</span>
          </span>
          <ChevronRight className="size-4 text-muted-foreground"/>
        </button>)}
      </div>
      {(cursor || query.data?.next_cursor) && <div className="flex justify-between">
        <Button variant="ghost" disabled={!cursor} onClick={() => setStack(stack.slice(0,-1))}>Previous</Button>
        <Button variant="ghost" disabled={!query.data?.next_cursor} onClick={() => setStack([...stack,query.data.next_cursor])}>Next</Button>
      </div>}
    </>}
  </div>;
}

function Delivery({person, back}) {
  const { sdk, canWrite } = useSquad();
  const active = useRef(true);
  useEffect(() => { active.current = true; return () => { active.current = false; }; }, []);
  const [intent] = useState(() => customerAccessIntent(sdk, person, canWrite, () => crypto.randomUUID(), () => active.current));
  const view = useSyncExternalStore(intent.subscribe, intent.snapshot);
  const action = accessAction(view);
  const StateIcon = view.state === 'accepted' ? CheckCircle2 : view.state === 'queued' ? Clock3 : CircleAlert;
  return <>
    <div className="flex min-w-0 items-center gap-3 rounded-xl bg-muted/70 p-4">
      <span className="grid size-10 shrink-0 place-items-center rounded-full border bg-background"><Mail className="size-5"/></span>
      <div className="min-w-0">
        <div className="text-xs text-muted-foreground">Customer #{person.id}</div>
        <strong className="block break-words">{displayName(person)}</strong>
        <div className="break-all text-sm text-muted-foreground">{maskedDestination(person.email) || 'No registered email'}</div>
      </div>
    </div>
    {view.blocked ? <p role="alert" className="text-sm">{view.blocked}</p>
      : view.message ? <div role="status" className="flex flex-col items-center gap-2 px-3 py-4 text-center">
        <StateIcon aria-hidden className={view.state === 'accepted' ? 'size-7 text-emerald-600' : 'size-7'}/>
        <h3 className="font-semibold">{view.message[0]}</h3>
        <p className="text-sm text-muted-foreground">{view.message[1]}</p>
      </div>
      : <fieldset disabled={view.busy} className="grid min-w-0 gap-2"><legend className="sr-only">Choose an email</legend>
        {accessChoices.map(({id,title,detail}) => {
          const Icon = id === 'login' ? LogIn : KeyRound;
          return <label key={id} className={'flex cursor-pointer items-center gap-3 rounded-xl border p-3 transition-colors focus-within:ring-2 focus-within:ring-ring ' +
            (view.purpose === id ? 'border-primary bg-muted/40' : 'hover:bg-muted/60')}>
            <Icon className="size-5 shrink-0" aria-hidden/>
            <span className="flex-1 text-sm"><span className="block font-semibold">{title}</span>
              <span className="text-muted-foreground">{detail}</span></span>
            <input type="radio" className="size-4 shrink-0 accent-primary" name="purpose"
              checked={view.purpose === id} onChange={() => intent.choose(id)}/>
          </label>;
        })}
      </fieldset>}
    <DialogFooter className="gap-2 sm:space-x-0">
      {back && !view.message && <Button type="button" variant="ghost" disabled={view.busy} onClick={back}><ArrowLeft/>Back</Button>}
      <DialogClose asChild><Button type="button" variant={action ? 'outline' : 'default'}>{view.message || view.blocked ? 'Done' : 'Cancel'}</Button></DialogClose>
      {action && <Button type="button" disabled={view.busy} onClick={() => void intent.submit()}>
        {view.busy ? <Loader2 className="animate-spin motion-reduce:animate-none"/> : !view.message && <Send/>}
        {action}
      </Button>}
    </DialogFooter>
  </>;
}
