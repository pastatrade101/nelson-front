<script lang="ts">
  import { browser } from '$app/environment';
  import { navigating, page } from '$app/stores';
  import { afterNavigate } from '$app/navigation';
  import { env as publicEnv } from '$env/dynamic/public';
  import { onDestroy, onMount } from 'svelte';
  import '../app.css';
  import Navbar from '$lib/components/public/Navbar.svelte';
  import Footer from '$lib/components/public/Footer.svelte';
  import ConsentBanner from '$lib/components/public/ConsentBanner.svelte';
  import JsonLd from '$lib/components/public/JsonLd.svelte';
  import { organizationGraph } from '$lib/organizationLd';
  import ShortlistFab from '$lib/components/public/ShortlistFab.svelte';
  import EnquiryModal from '$lib/components/public/EnquiryModal.svelte';
  import { consent, getConsent } from '$lib/consent';
  import { setupPwaInstall } from '$lib/pwa';
  import { initSmoothScrolling, setupGsap } from '$lib/animations';
  import { api } from '$lib/api/client';
  import { applyBranding, branding, brandColorStyleTag, settingsNames } from '$lib/branding';
  import { cdnUrl } from '$lib/img';
  import { SITE_URL } from '$lib/config/env';
  import { canonicalForPath, isEnglishOnlyPath, isPrivateOrUtilityPath, resolvePageSeo, safeSiteOrigin } from '$lib/seo-policy';
  import { CARD_DESCRIPTION_MAX, clampDescription, fitTitle } from '$lib/seo-text';
  import { DEFAULT_LOCALE, LOCALE_TAGS, isKnownLocale, localeNavigationHref, localizeHref, stripLocale } from '$lib/i18n/locale';
  import { locale as pageLocale, t } from '$lib/i18n/ui';
  import type { LayoutData } from './$types';

  export let data: LayoutData;

  // The page's language, set before anything below renders (see $lib/i18n/ui).
  pageLocale.set(data.locale);
  $: pageLocale.set(data.locale);
  // On the server one store serves every visitor. A server render runs from
  // start to finish without pausing, and this runs at its end, so code that
  // runs between renders (load functions, llms.txt) always finds English.
  onDestroy(() => {
    if (typeof window === 'undefined') pageLocale.set(DEFAULT_LOCALE);
  });
  $: lang = data.locale;
  $: languages = data.languages ?? [];

  // Seed the store from the SSR-loaded branding so the first render (and every
  // <svelte:head> tag below) is already branded — no flash, correct for crawlers.
  // Kept in sync on client-side navigation as `data` refreshes.
  $: branding.set(data.branding);

  // Inline the palette during SSR so first paint matches the saved brand.
  $: brandStyleTag = brandColorStyleTag($branding.colors);
  import { loadPublicSettings } from '$lib/settings';
  import { initCurrency } from '$lib/currency';
  import { trackEvent, trackPageView } from '$lib/analytics';
  import { loadClarity } from '$lib/clarity';
  import { afterLoad } from '$lib/afterLoad';
  import { googleTagBody, googleTagHead, tagId, verificationCode, type GoogleTagIds } from '$lib/googleTag';
  import { openEnquiry } from '$lib/enquiry';
  import { captureAttribution } from '$lib/attribution';

  // The address without its language prefix: what routes and rules are keyed on.
  $: path = stripLocale($page.url.pathname);
  $: isAdmin = path.startsWith('/admin');
  $: isPrivateOrUtility = isPrivateOrUtilityPath(path);
  $: publicSettings = data.publicSettings ?? {};

  const settingText = (settings: Record<string, unknown>, key: string): string =>
    typeof settings[key] === 'string' ? settings[key].trim() : '';
  const settingBool = (settings: Record<string, unknown>, key: string, fallback = true): boolean =>
    typeof settings[key] === 'boolean' ? settings[key] : fallback;
  const absoluteUrl = (value: string, origin: string): string => {
    try {
      return new URL(value, origin).toString();
    } catch {
      return `${origin}/emnel-icon.png`;
    }
  };

  // One authoritative SEO composition point. Route defaults come from the
  // server-rendered page data, then an explicit CMS override can win without
  // creating a second title/description/canonical tag elsewhere in the app.
  $: configuredCanonicalBase = settingText(publicSettings, 'canonical_base_url') || SITE_URL;
  $: siteOrigin = safeSiteOrigin(configuredCanonicalBase, $page.url.origin);
  // The brand name is the one in Settings (founder's list 2.4: "Emnel Adventures",
  // never "… Africa" or with a trailing space). The Branding record's names are
  // only a fallback.
  $: siteName = settingText(publicSettings, 'site_name') || $branding.site_name.trim() || 'Emnel Adventures';
  $: defaultSeo = resolvePageSeo(path, $page.data, { ...$branding, site_name: siteName, company_name: siteName });
  $: seoOverride = data.seoOverride ?? null;
  $: seoTitle = seoOverride?.title?.trim() || defaultSeo.title;
  $: seoDescription = seoOverride?.meta_description?.trim() || defaultSeo.description;
  $: seoOgTitle = seoOverride?.og_title?.trim() || seoOverride?.title?.trim() || defaultSeo.title;
  $: seoOgDescription = seoOverride?.og_description?.trim() || seoOverride?.meta_description?.trim() || defaultSeo.description;
  // What search results show: the same words, fitted to their length limits
  // (a long title loses its brand suffix; a long description ends at a sentence
  // or word). Social cards keep the full title and up to 200 characters.
  // The homepage keeps its whole title: it is where searches for the brand land.
  $: searchTitle = path === '/' ? seoTitle.replace(/\s+/g, ' ').trim() : fitTitle(seoTitle, siteName);
  $: searchDescription = clampDescription(seoDescription);
  $: cardDescription = clampDescription(seoOgDescription, CARD_DESCRIPTION_MAX);
  // The English address of this page, and this page's own address in its
  // language: each language version is its own canonical, and they name each
  // other (hreflang), with English as the default.
  $: englishCanonical = canonicalForPath(siteOrigin, path, seoOverride?.canonical_url);
  const inLanguage = (address: string, origin: string, code: string): string => {
    try {
      const url = new URL(address);
      if (url.origin !== origin) return address;
      return `${origin}${localizeHref(url.pathname, code)}${url.search}`;
    } catch {
      return address;
    }
  };
  // English-only pages (Our Guides: the page says `englishOnly`, or its address
  // does) have no language versions: no hreflang, and a copy at a language
  // address is noindex with the English address as its canonical.
  $: englishOnly = ($page.data as { englishOnly?: boolean })?.englishOnly === true || isEnglishOnlyPath(path);
  $: englishCopy = englishOnly && lang !== DEFAULT_LOCALE;
  $: canonicalUrl = lang === DEFAULT_LOCALE || englishOnly ? englishCanonical : inLanguage(englishCanonical, siteOrigin, lang);
  $: alternates = languages.length > 1 && !englishOnly
    ? languages.filter((language) => isKnownLocale(language.code)).map((language) => ({ hreflang: language.code, href: inLanguage(englishCanonical, siteOrigin, language.code) }))
    : [];
  $: defaultOgImage = settingText(publicSettings, 'default_og_image_url') || '/emnel-icon.png';
  // Through the media CDN like every <img>, so share previews never pull from Supabase Storage.
  $: socialImage = absoluteUrl(cdnUrl(seoOverride?.og_image_url?.trim() || defaultSeo.image || defaultOgImage) || defaultOgImage, siteOrigin);
  $: indexingEnabled = settingBool(publicSettings, 'robots_indexing_enabled', true);
  // A 404 (or any error page) is never indexed, whatever the address.
  $: isErrorPage = $page.status >= 400;
  $: robots = isAdmin || isPrivateOrUtility || !indexingEnabled
    ? 'noindex,nofollow'
    : defaultSeo.noindex || isErrorPage || englishCopy
      ? 'noindex,follow'
      : seoOverride?.robots?.trim() || 'index,follow';

  // Google: Search Console verification and the Google tags (GA4, Ads, Tag
  // Manager), from CMS › Settings › Analytics, else the server's PUBLIC_* ids.
  // Rendered into the first response's <head>; never on the CMS, and never on
  // local or preview hosts, which must not pollute the production property.
  $: gscCode = verificationCode(settingText(publicSettings, 'gsc_verification_code'));
  $: tagIds = {
    ga4: tagId('ga4', settingText(publicSettings, 'ga4_measurement_id'), publicEnv.PUBLIC_GA4_MEASUREMENT_ID),
    ads: tagId('ads', settingText(publicSettings, 'google_ads_id'), publicEnv.PUBLIC_GOOGLE_ADS_ID),
    gtm: tagId('gtm', settingText(publicSettings, 'gtm_container_id'), publicEnv.PUBLIC_GTM_ID)
  } satisfies GoogleTagIds;
  $: productionHost = !/^(localhost|127\.0\.0\.1|\[::1\])$/.test($page.url.hostname) && !$page.url.hostname.endsWith('.local');
  $: googleHead = !isAdmin && productionHost ? googleTagHead(tagIds) : '';
  $: googleBody = !isAdmin && productionHost ? googleTagBody(tagIds) : '';
  $: orgUrl = `${siteOrigin}/`;
  const mediaOrigin = (() => {
    try {
      return publicEnv.PUBLIC_MEDIA_CDN_URL ? new URL(publicEnv.PUBLIC_MEDIA_CDN_URL).origin : '';
    } catch {
      return '';
    }
  })();
  $: seoStructured = seoOverride?.structured_data && !Array.isArray(seoOverride.structured_data)
    ? seoOverride.structured_data
    : null;

  let smoothScrollCleanup: (() => void) | undefined;
  $: if (browser) {
    if (isAdmin && smoothScrollCleanup) {
      smoothScrollCleanup();
      smoothScrollCleanup = undefined;
    }

    if (!isAdmin && !smoothScrollCleanup) {
      smoothScrollCleanup = initSmoothScrolling();
    }
  }

  const loadBranding = async () => {
    try {
      const response = await api.branding.get();
      applyBranding({ ...(response.data as Record<string, unknown>), ...settingsNames(publicSettings) });
    } catch {
      // Defaults already live in app.css :root — nothing to do on failure.
    }
  };

  // Local dev / preview hosts must never pollute the production GA4 property.
  const isProdHost = () =>
    browser && !/^(localhost|127\.0\.0\.1|\[::1\])$/.test(window.location.hostname) && !window.location.hostname.endsWith('.local');

  // Load the Google tag on the public site — gated by consent ('granted') below,
  // a production host, and at least one configured id.
  //
  // GA4 (G-…) and Google Ads (AW-…) deliberately share ONE gtag.js script. That
  // is what Google's own instructions mean by "don't add more than one Google
  // tag to each page": the library loads once and each product is registered by
  // its own config() call. Pasting the Ads snippet verbatim next to the GA4 one
  // would load the library twice and double-count everything.
  //
  // GA4's send_page_view stays off so the SPA tracker (afterNavigate →
  // trackPageView) remains the single source of truth for page views; the entry
  // page is sent once here because its afterNavigate ran before gtag existed.
  // The Ads config takes no such flag — Ads counts conversions, not page views.
  /**
   * Tell an already-loaded Google tag about a consent decision. Safe to call
   * before the library exists — gtag() only pushes onto dataLayer, which the
   * library drains when it loads.
   */
  const applyConsent = (state: 'granted' | 'denied' | null) => {
    if (!browser) return;
    const w = window as unknown as { dataLayer?: unknown[]; gtag?: (...args: unknown[]) => void };
    if (!w.gtag) return;
    const v = state === 'granted' ? 'granted' : 'denied';
    w.gtag('consent', 'update', {
      ad_storage: v,
      ad_user_data: v,
      ad_personalization: v,
      analytics_storage: v,
      functionality_storage: v,
      personalization_storage: v
    });
  };

  // A fallback only: the tag normally arrives in the server-rendered <head>
  // (see googleTag.ts), which sets window.emnelGoogleTag.
  const loadGoogleTag = () => {
    const { ga4: ga4Id, ads: adsId } = tagIds;
    if (!browser || isAdmin || !isProdHost()) return;
    if (!ga4Id && !adsId) return;
    if ((window as unknown as { emnelGoogleTag?: boolean }).emnelGoogleTag || document.getElementById('ga4-src')) return;

    // Either id can bootstrap the library; the other is registered by config().
    const script = document.createElement('script');
    script.id = 'ga4-src';
    script.async = true;
    script.src = `https://www.googletagmanager.com/gtag/js?id=${ga4Id || adsId}`;
    document.head.appendChild(script);

    const w = window as unknown as { dataLayer: unknown[]; gtag: (...args: unknown[]) => void };
    w.dataLayer = w.dataLayer || [];
    w.gtag = function gtag() { w.dataLayer.push(arguments); };

    // CONSENT MODE v2 — the default MUST be pushed before anything else, so the
    // library never has a moment where it could set a cookie. Everything that
    // can identify someone starts denied; the banner upgrades it on Accept.
    //
    // This is why the tag may now load before a choice is made: in denied state
    // it writes no cookies and sends no identifiers, only cookieless pings that
    // let Google model the conversions it would otherwise never see. That is
    // the behaviour Google's own EEA guidance asks for, and it is what makes
    // conversion tracking work for visitors who decline.
    w.gtag('consent', 'default', {
      ad_storage: 'denied',
      ad_user_data: 'denied',
      ad_personalization: 'denied',
      analytics_storage: 'denied',
      functionality_storage: 'denied',
      personalization_storage: 'denied',
      // Not a tracking signal — it covers things like fraud prevention.
      security_storage: 'granted',
      // Give the banner a moment to answer before anything is sent.
      wait_for_update: 500
    });
    // A returning visitor already decided; apply it before the first ping so we
    // never send a denied ping to someone who accepted on a previous visit.
    applyConsent(getConsent());

    w.gtag('js', new Date());

    if (ga4Id) {
      w.gtag('config', ga4Id, { anonymize_ip: true, send_page_view: false });
      trackPageView();
    }
    if (adsId) w.gtag('config', adsId);
  };

  // Microsoft Clarity — UX companion to GA4 (session recordings, heatmaps,
  // rage/dead clicks, scroll behaviour). Same gates as GA4: consent granted,
  // production host, public site, and PUBLIC_CLARITY_PROJECT_ID configured.
  // Clarity handles SPA route changes itself, so there is no per-navigation call.
  const loadClarityIfReady = () => {
    const id = publicEnv.PUBLIC_CLARITY_PROJECT_ID;
    if (!browser || !id || isAdmin || !isProdHost()) return;
    loadClarity(id);
  };

  // The Google tag loads for everyone (in denied state — see loadGoogleTag), so
  // Ads can model conversions from visitors who decline and Google's own tag
  // test can detect the installation. The decision is then pushed as an update.
  $: if (browser && !isAdmin) loadGoogleTag();
  $: if (browser && $consent) applyConsent($consent);

  // Clarity records sessions, so unlike the Google tag it stays fully gated on
  // an explicit grant — it has no cookieless mode to fall back to.
  // It waits for the page to finish loading (or the first tap/scroll), as the
  // Google tags do, so its script is not part of the first screen.
  $: if (browser && $consent === 'granted') afterLoad(loadClarityIfReady);

  // One page_view per navigation (initial + every client-side route change,
  // incl. back/forward). Deduped + query-stripped inside trackPageView. Public
  // site only — the admin app is excluded from analytics.
  afterNavigate(() => {
    if (!isAdmin) trackPageView();
  });

  // Site-wide link handling, delegated so it covers links in CMS content too:
  //  • every WhatsApp link counts as a whatsapp_click (WhatsAppCta reports its
  //    own, richer event and marks itself data-wa-tracked);
  //  • a plain click on a /plan-my-trip link opens the quote form as a popup
  //    over the current page. The address stays a real page for new tabs,
  //    crawlers and anyone without JavaScript.
  const WHATSAPP_LINK = /^(?:https?:\/\/)?(?:wa\.me|api\.whatsapp\.com|chat\.whatsapp\.com)\b|^whatsapp:/i;
  // Where on the page a contact link was clicked, for the event's context.
  const linkContext = (link: Element) =>
    link.closest('footer') ? 'footer' : link.closest('header, nav') ? 'header' : link.closest('[role="dialog"]') ? 'popup' : 'page_link';
  // A visitor reading in another language stays in it: any in-site link that
  // has no language prefix (CMS copy, a link drawn after the page loaded) gets
  // the page's prefix as the pointer reaches it, so the router's preload, the
  // click and "open in new tab" all go to the right page.
  const localizeLink = (event: Event) => {
    if (isAdmin || lang === DEFAULT_LOCALE) return;
    const link = (event.target as Element | null)?.closest?.('a[href]') as HTMLAnchorElement | null;
    if (!link || 'noLocale' in link.dataset) return;
    const href = link.getAttribute('href') ?? '';
    const localized = localeNavigationHref(href, window.location.href, lang, siteOrigin);
    if (localized !== href) link.setAttribute('href', localized);
  };
  const onDocumentClick = (event: MouseEvent) => {
    if (isAdmin || event.defaultPrevented) return;
    localizeLink(event);
    const link = (event.target as Element | null)?.closest?.('a[href]') as HTMLAnchorElement | null;
    if (!link) return;
    if (WHATSAPP_LINK.test(link.href)) {
      if (!('waTracked' in link.dataset)) trackEvent('whatsapp_click', { metadata: { context: linkContext(link) } });
      return;
    }
    // Every email and phone link on the site, wherever it sits (footer,
    // contact page, CMS copy), counted once here rather than per component.
    if (/^mailto:/i.test(link.href)) return trackEvent('email_click', { metadata: { context: linkContext(link) } });
    if (/^tel:/i.test(link.href)) return trackEvent('phone_click', { metadata: { context: linkContext(link) } });
    const url = new URL(link.href, window.location.href);
    const plain = event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey && (!link.target || link.target === '_self');
    if (plain && url.origin === window.location.origin && stripLocale(url.pathname) === '/plan-my-trip' && path !== '/plan-my-trip' && !link.hasAttribute('download')) {
      event.preventDefault();
      openEnquiry(url.search);
    }
  };

  onMount(() => {
    // Capture phase: SvelteKit's router claims link clicks before they bubble to document.
    document.addEventListener('click', onDocumentClick, true);
    document.addEventListener('pointerover', localizeLink, true);
    document.addEventListener('focusin', localizeLink, true);
    document.addEventListener('touchstart', localizeLink, { capture: true, passive: true });
    // The ad or campaign this visit came from, kept for an enquiry later on.
    captureAttribution();
    void setupGsap();
    // Apply the SSR-loaded branding's client-side effects (brand-color-vars style
    // tag + favicon) right away, then refresh from the API (also retries if the
    // server-side fetch had failed and we fell back to defaults).
    applyBranding(data.branding);
    void loadBranding();
    void loadPublicSettings();
    void initCurrency();
    setupPwaInstall();
    return () => {
      document.removeEventListener('click', onDocumentClick, true);
      document.removeEventListener('pointerover', localizeLink, true);
      document.removeEventListener('focusin', localizeLink, true);
      document.removeEventListener('touchstart', localizeLink, true);
      smoothScrollCleanup?.();
    };
  });
</script>

<svelte:head>
  {#if !isAdmin && !isPrivateOrUtility}
    <title>{searchTitle}</title>
    <meta name="description" content={searchDescription} />
    <meta property="og:title" content={seoOgTitle} />
    <meta property="og:description" content={cardDescription} />
    <meta property="og:type" content={defaultSeo.type ?? 'website'} />
    <meta property="og:site_name" content={siteName} />
    <meta property="og:url" content={canonicalUrl} />
    <meta property="og:image" content={socialImage} />
    <meta property="og:image:alt" content={defaultSeo.imageAlt || seoOgTitle} />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content={seoOgTitle} />
    <meta name="twitter:description" content={cardDescription} />
    <meta name="twitter:image" content={socialImage} />
    <meta name="twitter:image:alt" content={defaultSeo.imageAlt || seoOgTitle} />
    <link rel="canonical" href={canonicalUrl} />
    <meta property="og:locale" content={LOCALE_TAGS[englishOnly ? DEFAULT_LOCALE : lang].replace('-', '_')} />
    {#if robots.startsWith('index') && alternates.length}
      {#each alternates as alternate (alternate.hreflang)}
        <link rel="alternate" hreflang={alternate.hreflang} href={alternate.href} />
      {/each}
      <link rel="alternate" hreflang="x-default" href={englishCanonical} />
    {/if}
  {/if}
  {#if robots || isAdmin || isPrivateOrUtility}
    <meta name="robots" content={robots} />
  {/if}
  {#if gscCode && !isAdmin}
    <meta name="google-site-verification" content={gscCode} />
  {/if}
  {#if googleHead}{@html googleHead}{/if}
  <!-- Photos and the hero video come from the media CDN: open that connection
       early (no crossorigin: images are plain requests). -->
  {#if mediaOrigin}<link rel="preconnect" href={mediaOrigin} />{/if}
  {#if $branding.favicon_url}
    <link rel="icon" href={cdnUrl($branding.favicon_url)} />
  {/if}
  <!-- Inlined brand palette for a flash-free, already-branded first paint. -->
  {@html brandStyleTag}
</svelte:head>

<!-- Org-wide schema (JsonLd injects via {@html}; a {mustache} inside <script> is
     not interpolated by Svelte, which is what broke the old inline block). -->
<JsonLd data={organizationGraph({ origin: siteOrigin, settings: publicSettings, branding: $branding, founder: data.founder ?? null })} />
{#if seoStructured}
  <JsonLd data={seoStructured} />
{/if}

{#if googleBody}{@html googleBody}{/if}

{#if $navigating}
  <div class="nav-progress" role="progressbar" aria-label={$t('a11y.loading_page')} aria-busy="true"></div>
{/if}

{#if !isAdmin}
  <a
    href="#main-content"
    class="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-lg focus:bg-deep-green focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white focus:shadow-lg"
  >
    {$t('a11y.skip_to_content')}
  </a>
  <Navbar essentialsLive={data.essentialsLive ?? false} guidesLive={settingBool(publicSettings, 'guides_live', false)} countries={data.countries ?? []} destinationTree={data.destinationTree ?? []} {languages} />
{/if}

<!-- site-type: the public type scale (app.css); the CMS keeps its own. -->
<main id="main-content" class:site-type={!isAdmin}>
  <slot />
</main>

{#if !isAdmin}
  <Footer
    countries={data.countries ?? []}
    essentialsLive={data.essentialsLive ?? false}
    flightsLive={data.flightsLive ?? false}
    marketsLive={data.marketsLive ?? false}
    travelStyles={data.travelStyles ?? []}
  />
  <ShortlistFab />
  <ConsentBanner />
  <EnquiryModal />
{/if}
