export async function GET() {
  return new Response(null, {
    status: 307,
    headers: {
      Location: '/static/dashboard/images/brand-logos/favicon.ico',
      'Cache-Control': 'public, max-age=86400',
    },
  });
}
