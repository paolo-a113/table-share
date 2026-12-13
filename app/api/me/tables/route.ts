import { env } from 'cloudflare:workers';
import {getUser} from '../../../../lib/auth';

export async function GET(req:Request){
 try{
  const user=await getUser(req);
  if(!user||!env.DB)return Response.json({tables:[]},{headers:{'Cache-Control':'no-store'}});
  const rows=await env.DB.prepare('SELECT t.id,t.title,t.currency,t.created,t.is_final AS isFinal,t.join_code AS joinCode,(SELECT COUNT(*) FROM people WHERE table_id=t.id) AS people,(SELECT COALESCE(SUM(cents),0) FROM items WHERE table_id=t.id)+t.tax+t.tip AS total FROM tables t WHERE t.owner_id=? ORDER BY t.created DESC LIMIT 50').bind(user.id).all();
  return Response.json({tables:rows.results},{headers:{'Cache-Control':'no-store'}});
 }catch(e){console.error(e);return Response.json({tables:[]},{status:503})}
}
