/** Railway's health check: the web app is up. It doesn't call the API, so an API outage doesn't take the site down too. */
export const dynamic = "force-dynamic";

export function GET() {
  return Response.json({ ok: true });
}
