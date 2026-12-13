import { env } from 'cloudflare:workers';
import {GOOGLE_CLIENT_ID,canonicalUrl,cookie,createSession,decodeIdToken,setCookie,tokenUrl,upsertUser} from '../../../lib/auth';

const home=(req:Request,query='')=>new URL('/'+query,req.url).toString();
function fail(req:Request,reason:string){
 const headers=new Headers({Location:home(req,'?signin='+reason),'Cache-Control':'no-store'});
 headers.append('Set-Cookie',setCookie(req,'oauth','',0));
 return new Response(null,{status:302,headers});
}

export async function GET(req:Request){
 try{
  const url=new URL(req.url);
  if(url.searchParams.get('error'))return fail(req,'cancelled');
  const [state,verifier]=cookie(req,'oauth').split('.');
  const code=url.searchParams.get('code');
  if(!state||!verifier||!code||url.searchParams.get('state')!==state)return fail(req,'failed');
  if(!env.GOOGLE_CLIENT_SECRET){console.error('GOOGLE_CLIENT_SECRET is not set');return fail(req,'failed')}
  const res=await fetch(tokenUrl(),{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({code,client_id:GOOGLE_CLIENT_ID,client_secret:env.GOOGLE_CLIENT_SECRET,redirect_uri:canonicalUrl(req).origin+'/auth/callback',grant_type:'authorization_code',code_verifier:verifier})});
  if(!res.ok){console.error('Token exchange failed',res.status,await res.text());return fail(req,'failed')}
  const {id_token}=await res.json() as {id_token?:string};
  // The ID token arrives directly from Google's token endpoint over TLS, so its claims are trusted once checked here.
  const claims=decodeIdToken(id_token||'') as {iss?:string;aud?:string;exp?:number;sub?:string;email?:string;email_verified?:boolean;name?:string;picture?:string};
  if(claims.aud!==GOOGLE_CLIENT_ID||(!['https://accounts.google.com','accounts.google.com'].includes(claims.iss||'')&&!env.GOOGLE_TOKEN_URL)||!claims.exp||claims.exp*1000<Date.now()||!claims.sub||!claims.email||claims.email_verified===false)return fail(req,'failed');
  const userId=await upsertUser({sub:claims.sub,email:claims.email,name:claims.name||claims.email.split('@')[0],picture:claims.picture||''});
  const headers=new Headers({Location:home(req),'Cache-Control':'no-store'});
  headers.append('Set-Cookie',setCookie(req,'session',await createSession(userId),30*86400));
  headers.append('Set-Cookie',setCookie(req,'oauth','',0));
  return new Response(null,{status:302,headers});
 }catch(e){console.error(e);return fail(req,'failed')}
}
