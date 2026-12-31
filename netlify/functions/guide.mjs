import {handle} from "../../esa/entry.js";

// 合并首屏请求。原站仍分别校验用户和加载公开内容，个性化响应禁止共享缓存。
export default async function guide(req) {
  const url = new URL(req.url);
  if (url.pathname !== '/api/bootstrap' || req.method !== 'GET') return handle(req, fetch);
  const read = async name => {
    const input = new Request(new URL('/api/' + name, url), {headers:req.headers});
    const result = await handle(input, fetch);
    return result.ok ? result.json() : null;
  };
  const [content,user] = await Promise.all([read('content'),read('me')]);
  return Response.json({content,user}, {headers:{'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});
}
export const config = { path: "/api/*" };
