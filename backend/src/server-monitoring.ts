import {activeAdminSession,adminCookie,hasPermission} from './server/admin-session.js';
import {requestSite} from './server/config.js';
import {readCookie} from './server/cookies.js';
import {monitoringData} from './railway-monitor.js';
export async function GET(request:Request){
  if(requestSite(request.headers)?.kind!=='dashboard')return new Response(null,{status:404});
  const session=await activeAdminSession(readCookie(request,adminCookie));
  if(!session)return new Response(null,{status:401});
  if(!hasPermission(session,'admin'))return new Response(null,{status:403});
  return Response.json(await monitoringData(),{headers:{'Cache-Control':'private, no-store'}});
}
