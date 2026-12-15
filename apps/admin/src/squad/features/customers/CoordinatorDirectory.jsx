import {Dialog, DialogDescription, DialogHeader, DialogTitle} from '@/components/ui/dialog';
import {SquadDialogContent} from '../../components/SquadDialogContent';
import ContactActions from '../../components/ContactActions';
import {SelectField} from '../orders/CommerceUI';
import {accountStatus} from '../people/peopleModel';

export function CoordinatorFilters({view, navigate}) {
  return <div className="grid grid-cols-2 gap-3">
    <SelectField label="Assignment" value={view.assignment}
      onChange={e=>navigate({assignment:e.target.value==='all'?'all':''})}>
      <option value="mine">Assigned to Me</option>
      <option value="all">All Customers</option>
    </SelectField>
    <SelectField label="Customer type" value={view.customer_type}
      onChange={e=>navigate({customer_type:e.target.value==='all'?'':e.target.value})}>
      <option value="all">All types</option>
      <option value="regular">Regular</option>
      <option value="end">End Customer</option>
    </SelectField>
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
