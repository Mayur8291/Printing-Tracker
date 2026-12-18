import {useEffect,useState} from 'react';
import {choiceKey} from './readyMadeSelection';
const empty = () => ({choices:[],drafts:{},previous:null});
function read(key) {
  try {
    const data=JSON.parse(sessionStorage.getItem(key));
    if(Array.isArray(data?.choices)&&data.choices.every(row=>typeof row?.id==='string'&&typeof row.name==='string')&&data.drafts&&typeof data.drafts==='object')return {...data,previous:null};
  }catch{/* The live selection still works when browser storage is unavailable. */}
  return empty();
}
export default function useReadySelection(key) {
  const [state,setState]=useState(()=>({key,...read(key)}));
  if (state.key!==key) setState({key,...read(key)});
  useEffect(()=>{
    if(state.key!==key)return;
    try{
      if(state.choices.length)sessionStorage.setItem(key,JSON.stringify({choices:state.choices.map(({id,name,categoryId,brandId,categoryName,brandName,color_name,images})=>({id,name,categoryId,brandId,categoryName,brandName,color_name,images})),drafts:state.drafts}));
      else sessionStorage.removeItem(key);
    }catch{/* Storage quota does not prevent ordering during this visit. */}
  },[state,key]);
  function change(edit){
    setState(old=>{
      const choices=edit(old.choices),keys=new Set(choices.map(choiceKey)),removed=old.choices.some(row=>!keys.has(choiceKey(row)));
      return {...old,choices,drafts:Object.fromEntries(Object.entries(old.drafts).filter(([k])=>keys.has(k))),previous:removed?{choices:old.choices,drafts:old.drafts}:null};
    });
  }
  function moveTo(nextKey,keep){
    const saved=keep?read(nextKey):empty();
    try{sessionStorage.removeItem(key);}catch{}
    setState(old=>({key:nextKey,...saved,choices:keep?[...new Map([...saved.choices,...old.choices].map(row=>[choiceKey(row),row])).values()]:[]}));

  }
  return {...state,change,moveTo,finish:()=>setState({key,...empty()}),undo:state.previous?()=>setState(old=>({...old,...old.previous,previous:null})):null,
    draft:(k,value)=>setState(old=>({...old,drafts:{...old.drafts,[k]:value},previous:null}))};
}
