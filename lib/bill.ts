export type Item={id:string;name:string;cents:number};
export type Person={id:string;name:string;joined?:number;you?:number};
export type Table={isFinal:number;id:string;title:string;currency:string;venmo:string;zelle:string;fxRate:number;fxDate:string;joinCode:string;isOwner?:boolean;created?:string;ownerSeat?:string;tax:number;tip:number;items:Item[];people:Person[];claims:{item_id:string;person_id:string;added_by?:string}[]};
// Allocate every cent deterministically, including when a shared dish does not divide evenly.
export function allocation(t:Table){
 const itemShares:Record<string,Record<string,number>>={};
 const food:Record<string,number>=Object.fromEntries(t.people.map(p=>[p.id,0]));let unclaimed=0;
 for(const item of t.items){const ids=t.claims.filter(c=>c.item_id===item.id).map(c=>c.person_id).filter(id=>id in food).sort();if(!ids.length){unclaimed+=item.cents;continue} itemShares[item.id]={};ids.forEach((id,i)=>{const share=Math.floor(item.cents/ids.length)+(i<item.cents%ids.length?1:0);itemShares[item.id][id]=share;food[id]+=share})}
 const subtotal=t.items.reduce((a,i)=>a+i.cents,0);const extra=t.tax+t.tip;
 const weights=[...t.people.map(p=>({id:p.id,weight:food[p.id]})),{id:'unclaimed',weight:unclaimed}];
 const additions:Record<string,number>={};let remaining=t.tax;
 const fractions=weights.map(w=>{const raw=subtotal?t.tax*w.weight/subtotal:0;additions[w.id]=Math.floor(raw);remaining-=additions[w.id];return {id:w.id,f:raw-Math.floor(raw)}}).sort((a,b)=>b.f-a.f||a.id.localeCompare(b.id));
 if(subtotal)for(let i=0;i<remaining;i++)additions[fractions[i%fractions.length].id]++;
 const taxShares={...additions};const tipShares:Record<string,number>={};const ids=t.people.map(p=>p.id).sort();ids.forEach((id,i)=>tipShares[id]=Math.floor(t.tip/ids.length)+(i<t.tip%ids.length?1:0));if(!ids.length)tipShares.unclaimed=t.tip;for(const [id,n] of Object.entries(tipShares))additions[id]=(additions[id]||0)+n;
 return {food,itemShares,additions,taxShares,tipShares,totals:Object.fromEntries(t.people.map(p=>[p.id,food[p.id]+(additions[p.id]||0)])),unclaimed:unclaimed+(additions.unclaimed||0),subtotal,total:subtotal+extra};
}
export {parseReceipt} from './receipt';
