import { env } from 'cloudflare:workers';
import {cookie,setCookie,sha256Hex} from '../../../lib/auth';

export async function POST(req:Request){
 const token=cookie(req,'session');
 if(token&&env.DB)await env.DB.prepare('DELETE FROM sessions WHERE id=?').bind(await sha256Hex(token)).run();
 return new Response(JSON.stringify({ok:true}),{headers:{'Content-Type':'application/json','Set-Cookie':setCookie(req,'session','',0),'Cache-Control':'no-store'}});
}
