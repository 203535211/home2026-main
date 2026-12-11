// 首页 SEO 中间件：按访问域名自动补全分享图地址与 canonical，永不写死域名。
//
// 首页 HTML 里的 og:image / twitter:image 写的是相对路径（如 /images/icon/512.png），
// 而微信、QQ 等平台抓取分享预览图时要求完整地址。这里在服务器层用本次请求实际
// 访问的域名（origin）把相对路径拼成绝对地址——以后换域名、加域名都不用改代码，
// 零维护。canonical 同理，按当前域名指向根路径。
//
// 只处理首页（/ 与 /index.html）的 HTML 响应；其余路径和非 HTML 响应一律原样
// 放行，不影响 /api/* 等任何接口的行为。

export async function onRequest(context) {
  const url = new URL(context.request.url);

  // 只处理首页，其余请求直接放行
  if (url.pathname !== '/' && url.pathname !== '/index.html') {
    return context.next();
  }

  const response = await context.next();

  // 只改 HTML 响应，其他类型原样返回
  const contentType = response.headers.get('content-type') || '';
  if (!contentType.includes('text/html')) {
    return response;
  }

  const origin = url.origin;

  const safeOrigin = url.origin
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

  // 把相对路径的分享图地址拼成当前域名下的绝对地址（已是绝对地址的不动，
  // 协议相对地址 // 开头的也不动）
  const absolutizeImage = {
    element(element) {
      const content = element.getAttribute('content');
      if (content && content.startsWith('/') && !content.startsWith('//')) {
        element.setAttribute('content', origin + content);
      }
    },
  };

  return new HTMLRewriter()
    .on('meta[property="og:image"]', absolutizeImage)
    .on('meta[name="twitter:image"]', absolutizeImage)
    .on('head', {
      element(element) {
        // 在 head 末尾补 canonical，指向当前域名的根路径
        element.append(`<link rel="canonical" href="${safeOrigin}/">`, { html: true });
      },
    })
    .transform(response);
}
