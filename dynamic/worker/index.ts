import {recordView} from './cms.mjs'
import guide from '../app/guide.html?raw'
import {community} from './community.mjs'
import spots from './spots.json'
const validSpots=new Set(spots)
import handler from "vinext/server/fetch-handler";
import { runWithConnectorBinding } from "../lib/connector-context";
import type { ConnectorBinding } from "../lib/connector-contract.mjs";

const worker = {
  fetch(request: Request, env: Cloudflare.Env, ctx: ExecutionContext<{ CONNECTORS?: ConnectorBinding }>) {
    const path=new URL(request.url).pathname
    if(request.method==='GET'&&(path==='/'||path==='/index.html'))ctx.waitUntil(recordView(env.DB).catch(()=>{}))
    if(path==='/'||path==='/index.html')return new Response(guide,{headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-cache','Referrer-Policy':'strict-origin-when-cross-origin'}})
    if(path.startsWith('/api/'))return community(request,env,validSpots,ctx).catch(()=>Response.json({error:'服务暂不可用，请稍后重试'},{status:503,headers:{'Cache-Control':'no-store'}}))
    let binding = ctx.props?.CONNECTORS;
    // Local preview emulates the same request-scoped capability. This branch and
    // the auxiliary service binding are absent from production builds.
    if (import.meta.env.DEV && !binding && env.CONNECTORS) {
      const preview = env.CONNECTORS;
      const expiresAt = Date.now() + 60_000;
      binding = {
        async getContext() {
          if (Date.now() >= expiresAt) return { status: "request_context_expired" };
          return preview.getContext?.() ?? { status: "binding_unavailable" };
        },
        async invoke(connectorId, actionName, args) {
          if (Date.now() >= expiresAt) {
            return { status: "request_context_expired", message: "This request has expired. Please try again." };
          }
          return preview.invoke(connectorId, actionName, args);
        },
      };
    }
    return runWithConnectorBinding(binding, () => handler.fetch(request, env, ctx));
  },
};

export default worker;
