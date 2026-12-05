const ADS_TXT = 'google.com, pub-6096088794151191, DIRECT, f08c47fec0942fa0\n';

export async function GET() {
  return new Response(ADS_TXT, {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'public, max-age=3600',
    },
  });
}
