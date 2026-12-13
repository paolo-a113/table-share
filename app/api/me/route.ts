import {getUser} from '../../../lib/auth';

export async function GET(req:Request){
 try{const user=await getUser(req);return Response.json({user:user&&{name:user.name,email:user.email,picture:user.picture}},{headers:{'Cache-Control':'no-store'}})}
 catch(e){console.error(e);return Response.json({user:null},{status:503})}
}
