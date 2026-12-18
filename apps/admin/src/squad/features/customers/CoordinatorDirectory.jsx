import {CountBadge} from '../../components/FilterCounts';
import {Dialog, DialogDescription, DialogHeader, DialogTitle} from '@/components/ui/dialog';
import {SquadDialogContent} from '../../components/SquadDialogContent';
import ContactActions from '../../components/ContactActions';
import {accountStatus} from '../people/peopleModel';

export function CoordinatorFilters({badges,view,navigate}) {
  const rail=(label,field,group,options)=><div className="flex flex-wrap gap-2" role="group" aria-label={label}>
    {options.map(([key,text])=><button key={key} type="button" aria-pressed={view[field]===key}
      className={`squad-count-tab ${view[field]===key?'is-active':''}`}
      onClick={()=>navigate({[field]:key===options[0][0]?'':key})}>
      {text}<CountBadge value={badges[group+'.'+key]}/>
    </button>)}
  </div>;
  return <div className="grid gap-2">
    {rail('Assignment','assignment','assignment',[['mine','Assigned to Me'],['all','All Customers']])}
    {rail('Customer type','customer_type','type',[['all','All types'],['regular','Regular'],['end','End Customer']])}
  </div>;
}

export function CustomerPreview({person, environment, onClose}) {
  const name = person.company_name || person.name || `Customer #${person.id}`;
  return <Dialog open onOpenChange={open=>{if(!open) onClose();}}>
    <SquadDialogContent className="max-h-[90dvh] overflow-y-auto">
      <DialogHeader>
        <DialogTitle className="break-words">{name}</DialogTitle>
        <DialogDescription>
          {person.assignment==='unassigned'?'Unassigned':'Assigned to another coordinator'} · Read only
        </DialogDescription>
      </DialogHeader>
      <dl className="grid gap-3 text-sm">
        {[['Contact',person.name],['Phone',person.phone],['Email',person.email],
          ['Customer type',person.price_type],['Account status',accountStatus(person)]].map(([label,value])=>
          <div key={label}><dt className="text-xs text-muted-foreground">{label}</dt>
            <dd className="break-words">{value || 'Not provided'}</dd></div>)}
      </dl>
      <ContactActions phone={person.phone} name={name} environment={environment}/>
    </SquadDialogContent>
  </Dialog>;
}
