import {useFilterCounts} from '../../components/FilterCounts';
import {useState} from 'react';
import {Button} from '@/components/ui/button';
import {SelectField} from '../orders/CommerceUI';
import PeoplePicker from './PeoplePicker';
import {peopleFilterValues} from './peopleModel';

/** Options are fetched only when opened; every selector retains its server scope. */
export default function PeopleFilters({countExtra,sdk,identity,environment,onApply,hideCoordinator=false,mode="people",values={}}){
 const [open,setOpen]=useState(false),[revision,setRevision]=useState(0);
 const commercial=[0,1,10].includes(identity.role),workforce=mode!=="commercial"&&[0,2,4].includes(identity.role);
 const badges=useFilterCounts(open&&commercial&&countExtra?[
  ...['onboarded','direct'].flatMap(field=>[undefined,true,false].map(value=>countExtra(field,value))),
  ...[undefined,0,1,2,3].map(id=>countExtra('registered_by',id==null?undefined:[id]))
 ]:[]);
 const picker={sdk,identity,environment,countExtra};
 return <details className="border-b" onToggle={event=>setOpen(event.currentTarget.open)}><summary className="cursor-pointer px-5 py-4 text-sm font-medium">More filters</summary>{open&&<form key={revision} className="space-y-4 px-5 pb-5" onSubmit={event=>{event.preventDefault();onApply(peopleFilterValues(Object.fromEntries(new FormData(event.currentTarget))));}}><div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
 {commercial&&<><SelectField label="Onboarding progress" counts={badges} group="onboarded" name="onboarded" defaultValue={values.onboarded===undefined?'':String(values.onboarded)}><option value="">Any progress</option><option value="true">Complete</option><option value="false">Incomplete</option></SelectField><SelectField label="Fulfillment relationship" counts={badges} group="direct" name="direct" defaultValue={values.direct===undefined?'':String(values.direct)}><option value="">Any relationship</option><option value="true">Direct</option><option value="false">Through dealer</option></SelectField><SelectField label="Registered by" counts={badges} group="registered_by" name="registered_by" defaultValue={values.registered_by===undefined?'':String(values.registered_by)}><option value="">Any origin</option><option value="0">Customer</option><option value="1">Sales coordinator</option><option value="2">Dealer</option><option value="3">Admin</option></SelectField></>}
 {[0,1].includes(identity.role)&&<>{!hideCoordinator&&<PeoplePicker {...picker} kind="coordinators" label="Assigned sales coordinator" name="coordinator_id" defaultValue={values.coordinator_id??''}/>}<PeoplePicker {...picker} kind="dealers" label="Linked dealer" name="dealer_id" defaultValue={values.dealer_id??''}/><PeoplePicker {...picker} kind="zones" label="Commercial zone" name="zone_id" defaultValue={values.zone_id??''}/><PeoplePicker {...picker} kind="price_types" label="Assigned price type" name="price_type_id" defaultValue={values.price_type_id??''}/></>}
 {workforce&&<><PeoplePicker {...picker} factory label="Factory" name="factory_id" defaultValue={values.factory_id??''}/><PeoplePicker {...picker} role={4} label="Factory manager" name="manager_id" defaultValue={values.manager_id??''}/><PeoplePicker {...picker} role={5} label="Parent tailor" name="parent_tailor_id" defaultValue={values.parent_tailor_id??''}/></>}
 </div><div className="flex gap-2"><Button type="submit" variant="outline">Apply filters</Button><Button type="button" variant="ghost" onClick={()=>{setRevision(value=>value+1);onApply({});}}>Clear extra filters</Button></div></form>}</details>;
}
