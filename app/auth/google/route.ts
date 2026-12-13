import {GOOGLE_CLIENT_ID,authUrl,canonicalUrl,pkceChallenge,randomToken,setCookie} from '../../../lib/auth';

export async function GET(req:Request){
 // Cookies are per-host, so move a dotted host to the canonical one before starting; the callback must land on the same host.
 if(new URL(req.url).hostname.endsWith('.'))return new Response(null,{status:302,headers:{Location:canonicalUrl(req).toString(),'Cache-Control':'no-store'}});
 const origin=canonicalUrl(req).origin;
 const state=randomToken(16),verifier=randomToken(48);
 const url=new URL(authUrl());
 url.search=new URLSearchParams({client_id:GOOGLE_CLIENT_ID,redirect_uri:origin+'/auth/callback',response_type:'code',scope:'openid email profile',state,code_challenge:await pkceChallenge(verifier),code_challenge_method:'S256',prompt:'select_account'}).toString();
 const headers=new Headers({Location:url.toString(),'Cache-Control':'no-store'});
 headers.append('Set-Cookie',setCookie(req,'oauth',state+'.'+verifier,600));
 return new Response(null,{status:302,headers});
}
