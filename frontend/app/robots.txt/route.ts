export async function GET(request: Request) {
  const url = new URL(request.url);
  const host = request.headers.get('x-forwarded-host')?.split(',')[0]?.trim() || request.headers.get('host');
  const proto = request.headers.get('x-forwarded-proto')?.split(',')[0]?.trim() || url.protocol.replace(':', '');
  const origin = host && !/^localhost(?::|$)/i.test(host) ? `${proto}://${host}` : (process.env.SITE_ORIGIN || (host ? `${proto}://${host}` : url.origin));
  return new Response(`User-agent: *\nAllow: /\nDisallow: /dashboard/\nDisallow: /accounts/\nDisallow: /internalAdmin/\nDisallow: /api/\nSitemap: ${origin}/tutorials/sitemap.xml\n`, {headers:{'Content-Type':'text/plain; charset=utf-8'}});
}
