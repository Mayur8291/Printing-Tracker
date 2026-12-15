export function directoryRole(tab, actorRole) {
  return tab === 'distributors' && [0, 1].includes(Number(actorRole)) ? 10 : 3;
}
export function directoryFilters(role, search, status, extra = {}) {
  return {...extra, role, search,
    ...(status === 'pending' ? {approved:[false,null],disabled:false} :
      status === 'onboarding' ? {approved:[true],onboarded:false,disabled:false} :
      status === 'approved' ? {approved:[true],disabled:false} :
      status === 'active' ? {approved:[true],onboarded:true,disabled:false} :
      status === 'disabled' ? {disabled:true} : {})};
}
export function commercialPath(person) {
  return `/squad/${Number(person.role) === 10 ? 'distributors' : 'customers'}/${encodeURIComponent(person.id)}`;
}
export function readDirectoryState(params) {
  let filters={},cursors=[null];
  try {const value=JSON.parse(params.get('filters'));if(value&&typeof value==='object'&&!Array.isArray(value))filters=value;}catch{}
  try {const value=JSON.parse(params.get('pages'));if(Array.isArray(value)&&value.length>0&&value.length<=100&&value[0]===null&&value.slice(1).every(v=>typeof v==='string'&&v.length<=4096))cursors=value;}catch{}
  return {filters,cursors};
}

export function coordinatorView(actorRole, role, params) {
  if (actorRole !== 1 || role !== 3) return null;
  const type = params.get('customer_type');
  return {
    assignment: params.get('assignment') === 'all' ? 'all' : 'mine',
    customer_type: ['regular', 'end'].includes(type) ? type : 'all',
  };
}

export function loadDirectory(sdk, filters, view, page) {
  // Keep the existing assigned list and its cursors for the default view.
  if (!view || (view.assignment === 'mine' && view.customer_type === 'all')) {
    return sdk.people(filters, page);
  }
  const {role, ...customerFilters} = filters;
  return sdk.coordinatorCustomers({...customerFilters, ...view}, page);
}

export function directoryReadOnly(person) {
  return person.assignment === 'other' || person.assignment === 'unassigned';
}
