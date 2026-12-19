import {getUser} from '../../../lib/auth';

export async function GET(req:Request){
 try{const user=await getUser(req);return Response.json({user:user&&{name:user.name,email:user.email,picture:user.picture,displayName:user.displayName,venmo:user.venmo,zelle:user.zelle}},{headers:{'Cache-Control':'no-store'}})}
 catch(e){console.error(e);return Response.json({user:null},{status:503})}
}
