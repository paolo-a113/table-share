import { env } from 'cloudflare:workers';
import { z } from 'zod';
import {venmoLink} from '../../../lib/venmo';
import {zelleRecipient} from '../../../lib/zelle';
import {getUser} from '../../../lib/auth';
const token=z.string().uuid();
const zelle=z.string().max(254).default('').refine(v=>{try{zelleRecipient(v);return true}catch{return false}});
const payload=z.discriminatedUnion('action',[
 z.object({action:z.literal('create'),saveProfile:z.boolean().optional(),title:z.string().max(100),organizer:z.string().trim().min(1).max(30).optional(),guests:z.array(z.string().trim().min(1).max(30)).max(39).default([]),currency:z.enum(['USD','EUR','GBP','CHF']),venmo:z.string().max(2048).refine(v=>{try{venmoLink(v);return true}catch{return false}}),zelle,tax:z.number().int().min(0).max(10000000),tip:z.number().int().min(0).max(10000000),items:z.array(z.object({name:z.string().trim().min(1).max(100),cents:z.number().int().positive().max(10000000)})).min(1).max(200)}),
 z.object({action:z.literal('manage'),isFinal:z.boolean().default(false),knownPeople:z.array(token).max(100).optional(),id:token,hostToken:token.optional(),title:z.string().trim().min(1).max(100),venmo:z.string().max(2048).refine(v=>{try{venmoLink(v);return true}catch{return false}}),zelle,currency:z.enum(['USD','EUR','GBP','CHF']).optional(),tax:z.number().int().min(0).max(10000000),tip:z.number().int().min(0).max(10000000),items:z.array(z.object({id:token.optional(),name:z.string().trim().min(1).max(100),cents:z.number().int().positive().max(10000000)})).min(1).max(200),people:z.array(z.object({id:token.optional(),name:z.string().trim().min(1).max(30)})).min(1).max(40)}),
 z.object({action:z.literal('lookup'),code:z.string().max(20)}),
 z.object({action:z.literal('reopen'),id:token,hostToken:token.optional()}),
 z.object({action:z.literal('finalize'),id:token,hostToken:token.optional()}),
 z.object({action:z.literal('adopt'),keys:z.array(z.object({id:token,hostToken:token})).max(100)}),
 z.object({action:z.literal('select'),id:token,personId:token}),
 z.object({action:z.literal('join'),id:token,name:z.string().trim().min(1).max(30)}),
 z.object({action:z.literal('claim'),id:token,personId:token,token:token.optional(),hostToken:token.optional(),itemId:token,selected:z.boolean()}),
 z.object({action:z.literal('profile'),displayName:z.string().trim().max(30),venmo:z.string().max(2048).refine(v=>{try{venmoLink(v);return true}catch{return false}}),zelle})]);
const db=()=>{if(!env.DB)throw Error('Database unavailable');return env.DB};
// Rate to US dollars (ECB, via Frankfurter), saved when a table is finalized so everyone pays the same amount. 0 means unavailable.
async function usdRate(currency:string):Promise<{rate:number;date:string}>{
 if(currency==='USD')return {rate:1,date:new Date().toISOString().slice(0,10)};
 try{const r=await fetch('https://api.frankfurter.dev/v1/latest?base='+currency+'&symbols=USD',{signal:AbortSignal.timeout(4000)});const d=await r.json() as {date?:string;rates?:{USD?:number}};const rate=d.rates?.USD;if(r.ok&&typeof rate==='number'&&rate>0)return {rate,date:String(d.date||'')}}catch(e){console.error(e)}
 return {rate:0,date:''}
}
// Six capital letters, without I and O so they cannot be mistaken for 1 and 0.
const CODE_LETTERS='ABCDEFGHJKLMNPQRSTUVWXYZ';
const newCode=()=>Array.from(crypto.getRandomValues(new Uint8Array(6)),n=>CODE_LETTERS[n%CODE_LETTERS.length]).join('');
async function uniqueCode(){for(let i=0;i<8;i++){const code=newCode();if(!await db().prepare('SELECT 1 FROM tables WHERE join_code=?').bind(code).first())return code}throw Error('Could not allocate a table code')}
const str=(v:unknown,max=100)=>typeof v==='string'?v.trim().slice(0,max):'';
async function state(id:string,viewer=''){const row=await db().prepare('SELECT id,title,currency,venmo,zelle,fx_rate AS fxRate,fx_date AS fxDate,join_code AS joinCode,tax,tip,created,is_final AS isFinal,owner_id AS ownerId FROM tables WHERE id=?').bind(id).first<{id:string;title:string;currency:string;venmo:string;zelle:string;fxRate:number;fxDate:string;joinCode:string;tax:number;tip:number;isFinal:number;ownerId:string}>();if(!row)return null;const {ownerId,...table}=row;const isOwner=!!viewer&&ownerId===viewer;const [items,people,claims,seat]=await Promise.all([db().prepare('SELECT id,name,cents FROM items WHERE table_id=? ORDER BY position').bind(id).all<{id:string;name:string;cents:number}>(),db().prepare("SELECT id,name,user_id AS userId,CASE WHEN token='' THEN 0 ELSE 1 END AS joined FROM people WHERE table_id=? ORDER BY rowid").bind(id).all<{id:string;name:string;userId:string;joined:number}>(),db().prepare('SELECT c.item_id,c.person_id,c.added_by FROM claims c JOIN items i ON c.item_id=i.id WHERE i.table_id=?').bind(id).all(),isOwner?db().prepare('SELECT p.id FROM people p JOIN tables t ON t.id=p.table_id AND p.token=t.host_token WHERE t.id=?').bind(id).first<{id:string}>():Promise.resolve(null)]);return {...table,isOwner,ownerSeat:seat?.id||'',items:items.results,people:people.results.map(({id,name,userId:account,joined})=>({id,name,joined,you:account&&account===viewer||(!!seat&&seat.id===id)?1:0})),claims:claims.results}}
// Tables made without signing in are deleted after 30 days. Tables created before accounts existed are kept.
const UNSAVED_FROM='2026-12-12T00:00:00.000Z';
async function purgeUnsaved(){
 const rows=await db().prepare("SELECT id FROM tables WHERE owner_id='' AND created<? AND created>=? LIMIT 20").bind(new Date(Date.now()-30*864e5).toISOString(),UNSAVED_FROM).all<{id:string}>();
 for(const {id} of rows.results)await db().batch([db().prepare('UPDATE tables SET is_final=0 WHERE id=?').bind(id),db().prepare('DELETE FROM claims WHERE item_id IN (SELECT id FROM items WHERE table_id=?)').bind(id),db().prepare('DELETE FROM items WHERE table_id=?').bind(id),db().prepare('DELETE FROM people WHERE table_id=?').bind(id),db().prepare('DELETE FROM tables WHERE id=?').bind(id)]);
}
export async function GET(req:Request){try{const me=await getUser(req);const s=await state(new URL(req.url).searchParams.get('id')||'',me?.id);return s?Response.json(s,{headers:{'Cache-Control':'no-store'}}):Response.json({error:'This table could not be found.'},{status:404})}catch(e){console.error(e);return Response.json({error:'Your table is temporarily unavailable. Please retry.'},{status:503})}}
export async function POST(req:Request){try{const parsed=payload.safeParse(await req.json());if(!parsed.success){const issue=parsed.error.issues[0];const field=issue.path;let message='Check the table details and try again.';if(field[0]==='items'){const row=Number(field[1])+1;message=field[2]==='name'?`Item ${row} needs a name of 1–100 characters.`:field[2]==='cents'?`Item ${row} needs a valid price greater than zero.`:'Add between 1 and 200 items.'}else if(field[0]==='people')message='Each guest needs a name of 1–30 characters.';else if(field[0]==='zelle')message='Enter a Zelle email address or 10-digit US phone number, or leave it blank.';else if(field[0]==='venmo')message='Enter a valid https://venmo.com/ link, or leave it blank.';else if(field[0]==='tax'||field[0]==='tip')message='Tax and tip must be valid amounts of zero or more.';else if(field[0]==='title')message='Enter a table name of 1–100 characters.';else if(field[0]==='hostToken')message='Organizer access is missing. Open this table in the browser where you created it.';return Response.json({error:message},{status:400});}const p=parsed.data;const me=await getUser(req);if(p.action==='create'){if(!Array.isArray(p.items)||p.items.length<1||p.items.length>200)return Response.json({error:'Add between 1 and 200 items.'},{status:400});const entries=p.items.map((i:any)=>({name:str(i.name),cents:i.cents}));if(entries.some((i:any)=>!i.name||!Number.isSafeInteger(i.cents)||i.cents<=0||i.cents>10000000)||![p.tax,p.tip].every(n=>Number.isSafeInteger(n)&&n>=0&&n<=10000000)||!['USD','EUR','GBP','CHF'].includes(p.currency))return Response.json({error:'Check the item prices, tax, and tip.'},{status:400});const names=[...(p.organizer?[p.organizer]:[]),...p.guests];if(new Set(names.map(n=>n.toLowerCase())).size!==names.length)return Response.json({error:'Use a different name for each person.'},{status:400});const seats:{name:string;id:string;token:string;userId?:string}[]=names.map((name,i)=>({name,id:crypto.randomUUID(),token:i===0&&p.organizer?crypto.randomUUID():''}));if(me)seats[0].userId=me.id;const id=crypto.randomUUID(),token=p.organizer?seats[0].token:crypto.randomUUID();await db().batch([db().prepare('INSERT INTO tables (id,host_token,title,currency,venmo,zelle,tax,tip,created,join_code,owner_id) VALUES (?,?,?,?,?,?,?,?,?,?,?)').bind(id,token,str(p.title)||'Dinner together',p.currency,venmoLink(p.venmo),zelleRecipient(p.zelle),p.tax,p.tip,new Date().toISOString(),await uniqueCode(),me?.id||''),...entries.map((i:any,pos:number)=>db().prepare('INSERT INTO items (id,table_id,name,cents,position) VALUES (?,?,?,?,?)').bind(crypto.randomUUID(),id,i.name,i.cents,pos)),...seats.map(person=>db().prepare('INSERT INTO people (id,table_id,name,token,user_id) VALUES (?,?,?,?,?)').bind(person.id,id,person.name,person.token,person.userId||''))]);if(me&&p.saveProfile)await db().prepare('UPDATE users SET display_name=?,venmo=?,zelle=? WHERE id=?').bind(str(p.organizer,30),venmoLink(p.venmo),zelleRecipient(p.zelle),me.id).run();try{await purgeUnsaved()}catch(e){console.error(e)}return Response.json({id,hostToken:token,identity:p.organizer?{personId:seats[0].id,token:seats[0].token}:null})}
 if(p.action==='lookup'){
 const ip=req.headers.get('cf-connecting-ip')||'local';
 const hit=await db().prepare('INSERT INTO rate_limits (key,window,count) VALUES (?,?,1) ON CONFLICT(key) DO UPDATE SET count=CASE WHEN window=excluded.window THEN count+1 ELSE 1 END,window=excluded.window RETURNING count').bind('lookup:'+ip,Math.floor(Date.now()/60000)).first<{count:number}>();
 if((hit?.count||0)>10)return Response.json({error:'Too many attempts. Wait a minute and try again.'},{status:429});
 const code=p.code.trim().toUpperCase();
 const row=/^[A-Z]{6}$/.test(code)?await db().prepare('SELECT id FROM tables WHERE join_code=? AND is_final=0 AND created>?').bind(code,new Date(Date.now()-7*864e5).toISOString()).first<{id:string}>():null;
 return row?Response.json({id:row.id}):Response.json({error:'No open table with that code. Codes stop working once the table is final.'},{status:404})
 }
 if(p.action==='profile'){
  if(!me)return Response.json({error:'Sign in first.'},{status:401});
  await db().prepare('UPDATE users SET display_name=?,venmo=?,zelle=? WHERE id=?').bind(p.displayName,venmoLink(p.venmo),zelleRecipient(p.zelle),me.id).run();
  return Response.json({displayName:p.displayName,venmo:venmoLink(p.venmo),zelle:zelleRecipient(p.zelle)})
 }
 if(p.action==='adopt'){
  if(!me)return Response.json({error:'Sign in first.'},{status:401});
  let adopted=0;for(const k of p.keys){const r=await db().prepare("UPDATE tables SET owner_id=? WHERE id=? AND host_token=? AND owner_id=''").bind(me.id,k.id,k.hostToken).run();adopted+=r.meta.changes}
  return Response.json({adopted})
 }
 const table=await state(str(p.id),me?.id);if(!table)return Response.json({error:'Table not found.'},{status:404});
 if(p.action==='reopen'){const host=await db().prepare('SELECT id FROM tables WHERE id=? AND (host_token=? OR (owner_id!=\'\' AND owner_id=?))').bind(p.id,p.hostToken||'-',me?.id||'-').first();if(!host)return Response.json({error:'Only the organizer can reopen this table.'},{status:403});await db().prepare('UPDATE tables SET is_final=0 WHERE id=?').bind(p.id).run();return Response.json(await state(p.id,me?.id))}
 if(table.isFinal&&p.action!=='select')return Response.json({error:'This table is locked. To make changes, ask the organizer to unlock it.'},{status:409});
 if(p.action==='finalize'){
  // Locks the table without resending the bill, so a guest's last-second pick or an organizer edit is never overwritten.
  const host=await db().prepare("SELECT id FROM tables WHERE id=? AND (host_token=? OR (owner_id!='' AND owner_id=?))").bind(p.id,p.hostToken||'-',me?.id||'-').first();
  if(!host)return Response.json({error:'Only the organizer can finalize this table.'},{status:403});
  const fx=await usdRate(table.currency);
  await db().batch([db().prepare('UPDATE tables SET fx_rate=?,fx_date=? WHERE id=? AND is_final=0').bind(fx.rate,fx.date,p.id),db().prepare('UPDATE tables SET is_final=1 WHERE id=?').bind(p.id)]);
  return Response.json(await state(p.id,me?.id))
 }
 if(p.action==='manage'){
 const host=await db().prepare('SELECT id FROM tables WHERE id=? AND (host_token=? OR (owner_id!=\'\' AND owner_id=?))').bind(p.id,p.hostToken||'-',me?.id||'-').first();if(!host)return Response.json({error:'Only the organizer can manage this table.'},{status:403});
 const existing=table as {items:{id:string}[];people:{id:string}[]};
 const owner=await db().prepare('SELECT p.id FROM people p JOIN tables t ON t.id=p.table_id AND p.token=t.host_token WHERE t.id=?').bind(p.id).first<{id:string}>();
 if(owner&&!p.people.some(person=>person.id===owner.id))return Response.json({error:'Keep the organizer in the guest list.'},{status:400});
 if(p.items.some(i=>i.id&&!existing.items.some(old=>old.id===i.id))||p.people.some(i=>i.id&&!existing.people.some(old=>old.id===i.id))||new Set(p.people.map(i=>i.name.toLowerCase())).size!==p.people.length||new Set(p.items.filter(i=>i.id).map(i=>i.id)).size!==p.items.filter(i=>i.id).length||new Set(p.people.filter(i=>i.id).map(i=>i.id)).size!==p.people.filter(i=>i.id).length)return Response.json({error:'Check the guest names and bill items.'},{status:400});
 const ops=[db().prepare('UPDATE tables SET title=?,currency=?,venmo=?,zelle=?,tax=?,tip=? WHERE id=?').bind(p.title,p.currency||table.currency,venmoLink(p.venmo),zelleRecipient(p.zelle),p.tax,p.tip,p.id)];
 for(const old of existing.items)if(!p.items.some(i=>i.id===old.id)){ops.push(db().prepare('DELETE FROM claims WHERE item_id=?').bind(old.id),db().prepare('DELETE FROM items WHERE id=? AND table_id=?').bind(old.id,p.id))}
 // Only remove guests the organizer's form had seen, so someone who joined while it was open is not deleted.
 for(const old of existing.people)if(!p.people.some(i=>i.id===old.id)&&(!p.knownPeople||p.knownPeople.includes(old.id))){ops.push(db().prepare('DELETE FROM claims WHERE person_id=?').bind(old.id),db().prepare('DELETE FROM people WHERE id=? AND table_id=?').bind(old.id,p.id))}
 p.items.forEach((i,pos)=>ops.push(i.id?db().prepare('UPDATE items SET name=?,cents=?,position=? WHERE id=? AND table_id=?').bind(i.name,i.cents,pos,i.id,p.id):db().prepare('INSERT INTO items (id,table_id,name,cents,position) VALUES (?,?,?,?,?)').bind(crypto.randomUUID(),p.id,i.name,i.cents,pos)));
 p.people.forEach(i=>ops.push(i.id?db().prepare('UPDATE people SET name=? WHERE id=? AND table_id=?').bind(i.name,i.id,p.id):db().prepare('INSERT INTO people (id,table_id,name,token,user_id) VALUES (?,?,?,?,?)').bind(crypto.randomUUID(),p.id,i.name,'','')));
 if(p.isFinal){const fx=await usdRate(p.currency||table.currency);ops.push(db().prepare('UPDATE tables SET fx_rate=?,fx_date=? WHERE id=?').bind(fx.rate,fx.date,p.id))}
 if(p.isFinal)ops.push(db().prepare('UPDATE tables SET is_final=1 WHERE id=?').bind(p.id));
 await db().batch(ops);return Response.json(await state(p.id,me?.id))
 }
 if(p.action==='select'){const nextToken=crypto.randomUUID();const result=await db().prepare("UPDATE people SET token=?,user_id=CASE WHEN ?='' THEN user_id ELSE ? END WHERE id=? AND table_id=? AND token=''").bind(nextToken,me?.id||'',me?.id||'',p.personId,p.id).run();if(!result.meta.changes){const own=me?await db().prepare('SELECT p.token FROM people p JOIN tables t ON t.id=p.table_id AND p.token=t.host_token WHERE p.id=? AND t.id=? AND t.owner_id=?').bind(p.personId,p.id,me.id).first<{token:string}>():null;if(own)return Response.json({personId:p.personId,token:own.token})}
 if(!result.meta.changes)return Response.json({error:'This seat has already been joined. Use the browser you joined with, or add your name below.'},{status:409});return Response.json({personId:p.personId,token:nextToken})}
 if(p.action==='join'){const name=str(p.name,30);if(!name)return Response.json({error:'Enter your name.'},{status:400});const count=await db().prepare('SELECT COUNT(*) AS n FROM people WHERE table_id=?').bind(p.id).first<{n:number}>();if((count?.n||0)>=40)return Response.json({error:'This table is full.'},{status:400});const personId=crypto.randomUUID(),token=crypto.randomUUID();await db().prepare('INSERT INTO people (id,table_id,name,token,user_id) VALUES (?,?,?,?,?)').bind(personId,p.id,name,token,me?.id||'').run();return Response.json({personId,token})}
 if(p.action==='claim'){
  const person=await db().prepare('SELECT id,token FROM people WHERE id=? AND table_id=?').bind(str(p.personId),p.id).first<{id:string;token:string}>();
  const item=await db().prepare('SELECT id FROM items WHERE id=? AND table_id=?').bind(str(p.itemId),p.id).first();
  // A seat's own token always works; the organizer (host key or signed-in owner) may also choose for anyone.
  const own=!!person&&!!p.token&&person.token!==''&&person.token===p.token;
  const organizer=own?null:await db().prepare("SELECT id FROM tables WHERE id=? AND ((?<>'-' AND host_token=?) OR (owner_id!='' AND owner_id=?))").bind(p.id,p.hostToken||'-',p.hostToken||'-',me?.id||'-').first();
  if(!person||!item||(!own&&!organizer))return Response.json({error:'Join this table before selecting dishes.'},{status:403});
  let addedBy='';
  if(organizer){const seat=await db().prepare('SELECT p.id FROM people p JOIN tables t ON t.id=p.table_id AND p.token=t.host_token WHERE t.id=?').bind(p.id).first<{id:string}>();if(!seat||seat.id!==person.id)addedBy=seat?.id||'host'}
  await db().prepare(p.selected?'INSERT OR IGNORE INTO claims (item_id,person_id,added_by) VALUES (?,?,?)':'DELETE FROM claims WHERE item_id=? AND person_id=?').bind(...(p.selected?[p.itemId,p.personId,addedBy]:[p.itemId,p.personId])).run();
  return Response.json(await state(p.id,me?.id))
 }
 return Response.json({error:'Unknown action.'},{status:400});
 }catch(e){console.error(e);if(String(e).includes('TABLE_FINAL')||String((e as Error).cause).includes('TABLE_FINAL'))return Response.json({error:'This table is locked. To make changes, ask the organizer to unlock it.'},{status:409});return Response.json({error:'Could not save your changes. Please retry.'},{status:503})}}
