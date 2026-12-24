import { methods, siteOrigin } from '../../src/site-events';

interface Context {
  request: Request;
  env: { SITE_EVENTS?: { writeDataPoint(point: { blobs: string[] }): void } };
}

export function onRequest({ request, env }: Context) {
  if (request.method !== 'POST') return new Response(null, { status: 405, headers: { Allow: 'POST' } });
  const headers = request.headers;
  if (new URL(request.url).origin !== siteOrigin || headers.get('Origin') !== siteOrigin) {
    return new Response(null, { status: 403 });
  }

  const event = headers.get('X-Event');
  const page = headers.get('X-Page');
  const lang = headers.get('X-Lang');
  const method = headers.get('X-Method') ?? '';
  const valid = event === 'install_copy' ? methods.some(value => value === method) :
    !method && (event === 'download_click' || (event === 'demo_start' && page === 'home') ||
      (event === 'quickstart_view' && page === 'quickstart'));
  if (!valid || !event || (page !== 'home' && page !== 'quickstart') || (lang !== 'zh' && lang !== 'en')) {
    return new Response(null, { status: 400 });
  }
  if (!env.SITE_EVENTS) return new Response(null, { status: 503 });
  env.SITE_EVENTS.writeDataPoint({ blobs: [event, page, lang, method] });
  return new Response(null, { status: 204 });
}
