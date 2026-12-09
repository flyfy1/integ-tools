import { locales } from './i18n';
import { tools } from './tools';
import { gtmEvent, gtmPage, internalVisit, startGtm, type GtmPage } from './gtm';

const measurementId = 'G-G9R5B7MNQX';
const GA_ROLLUP_ID = 'G-S3SWEL5RC8'; // shared integ.life all-sites rollup property
const productionHost = 'tools.integ.life';
const publicPaths = new Set(['/', ...locales.flatMap(locale => [
  `/${locale}/`, ...tools.map(tool => `/${locale}/${tool.slug}/`),
])]);

type AnalyticsWindow = Window & {
  dataLayer?: unknown[];
  integAnalyticsStarted?: boolean;
};

const UTM_KEYS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content'];

/** Only the utm_* campaign params, in a fixed order; every other query param stays out of analytics. */
export function utmQuery(search: string) {
  const params = new URLSearchParams(search);
  const kept = new URLSearchParams();
  for (const key of UTM_KEYS) if (params.has(key)) kept.set(key, params.get(key)!);
  const query = kept.toString();
  return query ? `?${query}` : '';
}

/** The referring site's origin (`https://www.google.com/`) when it is another host; '' for same-host or none. */
export function externalReferrer(referrer: string, hostname: string) {
  if (!referrer) return '';
  try {
    const url = new URL(referrer);
    return url.hostname === hostname || url.origin === 'null' ? '' : `${url.origin}/`;
  } catch {
    return '';
  }
}

export function analyticsPath(pathname: string) {
  const path = pathname.endsWith('/') ? pathname : `${pathname}/`;
  return publicPaths.has(path) ? path : '/not-found';
}

export function startAnalytics(win: AnalyticsWindow = window) {
  if (win.location.hostname !== productionHost || win.top !== win.self || win.integAnalyticsStarted) return;
  // An internal device (the owner's, cookie integ_internal=1 on .integ.life; ?internal=1 / ?internal=0 set and
  // clear it): no gtag, no gtag.js, no container; toolUse() stays silent because the loader never started.
  if (internalVisit(win)) return;
  win.integAnalyticsStarted = true;
  win.dataLayer = win.dataLayer || [];
  // The Google tag consumes the standard gtag Arguments command format.
  // eslint-disable-next-line prefer-rest-params
  function gtag(..._args: unknown[]) { win.dataLayer!.push(arguments); }
  gtag('js', new Date());
  gtag('set', { allow_google_signals: false, allow_ad_personalization_signals: false });
  const pageLocation = () => `https://${productionHost}${analyticsPath(win.location.pathname)}${utmQuery(win.location.search)}`;
  let referrer = externalReferrer(win.document.referrer, win.location.hostname);
  const config = {
    send_page_view: false,
    page_location: pageLocation(),
    page_referrer: referrer,
    page_title: 'Integ Tools',
  };
  gtag('config', measurementId, config);
  gtag('config', GA_ROLLUP_ID, config);
  let previous = '';
  let first: GtmPage | null = null;
  const track = () => {
    const path = analyticsPath(win.location.pathname);
    if (path === previous) return;
    previous = path;
    // Only the first page_view of a page load carries the external referrer.
    const page = { page_location: pageLocation(), page_referrer: referrer, page_title: 'Integ Tools' };
    referrer = '';
    gtag('set', page);
    gtag('event', 'page_view', { send_to: [measurementId, GA_ROLLUP_ID], ...page });
    // the family GTM container's universal events follow the current page (it never sends page_view itself)
    if (first) gtmPage(page);
    else first = page;
  };
  for (const method of ['pushState', 'replaceState'] as const) {
    const original = win.history[method];
    win.history[method] = function (...args: Parameters<History[typeof method]>) {
      original.apply(this, args);
      track();
    };
  }
  win.addEventListener('popstate', track);
  track();
  const script = win.document.createElement('script');
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtag/js?id=${measurementId}`;
  win.document.head.append(script);
  // The family GTM container and the universal events (gtm.ts, shared file), with the same sanitized page fields.
  if (first) startGtm({ ga_id: measurementId, kind: 'tool', ...(first as GtmPage) }, win);
}

/** Run pressed on a tool page: the family "tool_use" conversion; item is the tool's slug, never its input. */
export function toolUse(win: Window = window) {
  const slug = analyticsPath(win.location.pathname).split('/')[2];
  if (slug) gtmEvent('tool_use', { item: slug });
}
