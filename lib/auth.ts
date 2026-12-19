import { env } from 'cloudflare:workers';

export const GOOGLE_CLIENT_ID='109616197525-13j6d6rfgp3thh2qdpbtqe94gmortb9o.apps.googleusercontent.com';
export const SESSION_DAYS=30;
// The unset defaults point at Google; tests point them at a local stand-in.
export const authUrl=()=>env.GOOGLE_AUTH_URL||'https://accounts.google.com/o/oauth2/v2/auth';
export const tokenUrl=()=>env.GOOGLE_TOKEN_URL||'https://oauth2.googleapis.com/token';

// A hostname may arrive as "example.dev." (trailing dot); Google compares redirect URIs as exact text, so always use the dot-free form.
export const canonicalUrl=(req:Request)=>{const u=new URL(req.url);u.hostname=u.hostname.replace(/\.+$/,'');return u};

export type User={id:string;name:string;email:string;picture:string;displayName:string;venmo:string;zelle:string};

const db=()=>{if(!env.DB)throw Error('Database unavailable');return env.DB};
const b64url=(bytes:Uint8Array)=>btoa(String.fromCharCode(...bytes)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
export const randomToken=(bytes=32)=>b64url(crypto.getRandomValues(new Uint8Array(bytes)));
export async function sha256(value:string){return new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value)))}
export const sha256Hex=async(value:string)=>[...await sha256(value)].map(b=>b.toString(16).padStart(2,'0')).join('');
export const pkceChallenge=async(verifier:string)=>b64url(await sha256(verifier));

export function cookie(req:Request,name:string){
 for(const part of (req.headers.get('cookie')||'').split(';')){const i=part.indexOf('=');if(i>0&&part.slice(0,i).trim()===name)return decodeURIComponent(part.slice(i+1).trim())}
 return '';
}
export function setCookie(req:Request,name:string,value:string,maxAgeSeconds:number){
 const secure=new URL(req.url).protocol==='https:'?'; Secure':'';
 return `${name}=${encodeURIComponent(value)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAgeSeconds}${secure}`;
}

export async function getUser(req:Request):Promise<User|null>{
 const token=cookie(req,'session');if(!token)return null;
 const row=await db().prepare('SELECT u.id,u.name,u.email,u.picture,u.display_name AS displayName,u.venmo,u.zelle FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.id=? AND s.expires>?').bind(await sha256Hex(token),Date.now()).first<User>();
 return row||null;
}

export async function createSession(userId:string){
 const token=randomToken();
 await db().prepare('INSERT INTO sessions (id,user_id,expires) VALUES (?,?,?)').bind(await sha256Hex(token),userId,Date.now()+SESSION_DAYS*864e5).run();
 await db().prepare('DELETE FROM sessions WHERE expires<?').bind(Date.now()).run();
 return token;
}

export function decodeIdToken(idToken:string):Record<string,unknown>{
 const part=idToken.split('.')[1];if(!part)throw Error('Malformed ID token');
 const json=atob(part.replace(/-/g,'+').replace(/_/g,'/').padEnd(Math.ceil(part.length/4)*4,'='));
 return JSON.parse(new TextDecoder().decode(Uint8Array.from(json,c=>c.charCodeAt(0))));
}

export async function upsertUser(profile:{sub:string;email:string;name:string;picture:string}){
 const existing=await db().prepare('SELECT id FROM users WHERE google_sub=?').bind(profile.sub).first<{id:string}>();
 if(existing){await db().prepare('UPDATE users SET email=?,name=?,picture=? WHERE id=?').bind(profile.email,profile.name,profile.picture,existing.id).run();return existing.id}
 const id=crypto.randomUUID();
 await db().prepare('INSERT INTO users (id,google_sub,email,name,picture,created) VALUES (?,?,?,?,?,?)').bind(id,profile.sub,profile.email,profile.name,profile.picture,new Date().toISOString()).run();
 return id;
}
