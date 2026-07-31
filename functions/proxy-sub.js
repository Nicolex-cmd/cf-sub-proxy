// CF Pages Function: proxy-sub
// 用 IP 直连 edgetunnel-misty Worker 拿到订阅数据，转发给请求方
// 解决 workers.dev 域名 DNS 污染导致 Clash 无法更新订阅的问题

export async function onRequest(context) {
  const { request } = context;
  const url = new URL(request.url);

  // 从请求中提取 token 参数
  const token = url.searchParams.get('token') || 'c60d325545f0e3b9995538e093b5c462';

  // 优选 IP 列表（CF 边缘节点，选可通的）
  const IPS = [
    '104.17.26.92',
    '104.26.15.92',
    '172.67.71.50',
    '162.159.38.24',
  ];

  let lastError = null;

  for (const ip of IPS) {
    try {
      const targetUrl = `https://${ip}/sub?token=${encodeURIComponent(token)}`;

      const resp = await fetch(targetUrl, {
        headers: {
          'Host': 'edgetunnel-misty.battaglinomona282.workers.dev',
          'User-Agent': request.headers.get('User-Agent') || 'Clash/1.0',
        },
        cf: {
          cacheTtl: 30,   // 缓存 30 秒，减少重复请求
        },
      });

      // 如果是订阅内容（base64 编码的节点列表），通过
      const contentType = resp.headers.get('content-type') || '';
      const text = await resp.text();

      if (resp.status === 200 && text.length > 100) {
        return new Response(text, {
          status: 200,
          headers: {
            'Content-Type': contentType || 'text/plain; charset=utf-8',
            'Cache-Control': 'public, max-age=30',
            'Access-Control-Allow-Origin': '*',
          },
        });
      }
    } catch (e) {
      lastError = e.message;
    }
  }

  // 所有 IP 不可达
  return new Response(`代理订阅暂不可用。错误：${lastError || '所有 IP 超时'}`, {
    status: 502,
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'no-cache',
    },
  });
}