/**
 * 极轻量边缘延迟探测端点 (零数据库读取，0ms 即时响应)
 * 用于各前端页面底部的网络健康度与延迟监控
 */
export async function onRequest(context) {
  if (context.request.method === 'OPTIONS') {
    return new Response(null, {
      status: 204,
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, HEAD, OPTIONS',
        'Access-Control-Allow-Headers': '*',
        'Access-Control-Max-Age': '86400',
      }
    });
  }

  const cf = context.request.cf || {};
  const data = {
    code: 0,
    message: 'pong',
    colo: cf.colo || 'LOCAL', // Cloudflare 机房代码，例如 HKG, TPE, NRT, SJC 等
    country: cf.country || 'CN',
    city: cf.city || '',
    asn: cf.asn || '',
    asOrganization: cf.asOrganization || 'Cloudflare Edge',
    httpProtocol: cf.httpProtocol || 'HTTP/2',
    timestamp: Date.now()
  };

  return new Response(JSON.stringify(data), {
    status: 200,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Access-Control-Allow-Origin': '*',
      'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate, max-age=0',
      'Pragma': 'no-cache',
      'X-Content-Type-Options': 'nosniff'
    }
  });
}
