<script lang="ts">
  import { t, lh, localeTag } from '$lib/i18n/ui';
  import { onDestroy, onMount, tick } from 'svelte';
  import { browser } from '$app/environment';
  import { afterNavigate, goto } from '$app/navigation';
  import { page } from '$app/stores';
  import { stripLocale } from '$lib/i18n/locale';
  import { ArrowDownToLine, ArrowRight, BadgeCheck, BedDouble, Binoculars, Camera, ChevronDown, Clock, Compass, Gem, Handshake, Headphones, Heart, Home, Mail, MapPin, Menu, MessageCircle, Mountain, Phone, Plane, Route, Search, ShieldCheck, Sparkles, Tent, Users, Wallet, Waves, X } from '@lucide/svelte';
  import { fade, fly } from 'svelte/transition';
  import MegaMenu from './MegaMenu.svelte';
  import DestinationsMenu from './DestinationsMenu.svelte';
  import { buildHubs, menuHubs, type TreeNode } from '$lib/destinationHubs';
  import { TIER_KEYS, TIER_LABELS, tierLabel, tourTierLabel } from '$lib/tiers';
  import CurrencySelector from './CurrencySelector.svelte';
  import LanguageMenu from './LanguageMenu.svelte';
  import { businessHours } from '$lib/businessHours';
  import { canonicalHref } from '$lib/redirects';
  import WhatsAppCta from './WhatsAppCta.svelte';
  import { api } from '$lib/api/client';
  import { safariStyleHref } from '$lib/styleLinks';
  import type { TravelStyle } from '$lib/types';
  import { openEnquiry } from '$lib/enquiry';
  import { navbarEntrance } from '$lib/animations';
  import { brand } from '$lib/brand';
  import { branding } from '$lib/branding';
  import { cdnUrl } from '$lib/img';
  import { publicSettings, settingText } from '$lib/settings';
  import { canInstall, promptInstall } from '$lib/pwa';

  type NavLink = {
    href: string; label: string; image?: string; description?: string; slug?: string;
    subtitle?: string; badge?: string; tier?: string; duration?: string; price?: string;
  };
  type DropdownKey = 'tours' | 'destinations' | 'accommodation' | 'safari-styles' | 'about';
  type NavItem = { dropdown?: DropdownKey; href: string; label: string };

  let menuOpen = false;
  let openDropdown: '' | DropdownKey = '';
  let mobileAccordion: '' | DropdownKey = '';
  let searchQuery = '';
  let scrolled = false;

  // Dropdown data comes ONLY from published CMS content — no invented fallbacks.
  let destinations: NavLink[] = [];
  let categories: NavLink[] = [];
  // Where each style card opens (its travel style page, else its info page);
  // the Tours menu keeps `categories[].href`, which filters the tour list.
  let styleHrefBySlug: Record<string, string> = {};
  $: styleLinks = categories.map((c) => ({ ...c, href: styleHrefBySlug[c.slug ?? ''] ?? c.href }));
  // Real published tours (genuine images) power the Tours "popular experiences"
  // cards; category records only carry placeholder image names.
  let popularTours: NavLink[] = [];
  // Featured cards for the other menus, each filtered to real http images only.
  let featuredDestinations: NavLink[] = [];
  let featuredLodges: NavLink[] = [];
  // Real photo borrowed from each safari style's representative tour (category
  // images are placeholders), keyed by category slug.
  let styleImageBySlug: Record<string, string> = {};

  // Icon for a category / destination, picked from keywords in its real name.
  // Purely presentational — labels and links always come from the record.
  const catIcon = (label: string): typeof Compass => {
    const s = label.toLowerCase();
    if (/migration|wildebeest/.test(s)) return Binoculars;
    if (/photograph/.test(s)) return Camera;
    if (/family|kids|children/.test(s)) return Users;
    if (/honeymoon|romance|couple/.test(s)) return Heart;
    if (/luxury|prestige|premium|exclusive/.test(s)) return Gem;
    if (/fly|air|charter/.test(s)) return Plane;
    if (/zanzibar|beach|coast|island|ocean|holiday|mafia|pemba/.test(s)) return Waves;
    if (/crater|ngorongoro|mountain|kilimanjaro|highland/.test(s)) return Mountain;
    if (/northern|circuit|classic|serengeti|big five|tarangire|manyara|ruaha|mikumi|nyerere|eyasi|arusha/.test(s)) return Route;
    return Compass;
  };

  // Real, verbatim brand promises per section (each reused from that section's own
  // hero / CTA copy) shown as the mega-menu CTA panel's 2×2 trust badges.
  $: TRUST = {
    tours: [
      { icon: BadgeCheck, label: $t('navbar.trust_private') },
      { icon: MapPin, label: $t('navbar.trust_experts') },
      { icon: Wallet, label: $t('navbar.trust_no_hidden') },
      { icon: Headphones, label: $t('navbar.trust_support') }
    ],
    destinations: [
      { icon: MapPin, label: $t('navbar.trust_arusha') },
      { icon: Users, label: $t('navbar.trust_guides') },
      { icon: ShieldCheck, label: $t('navbar.trust_vehicles') },
      { icon: Sparkles, label: $t('navbar.trust_tailor_journeys') }
    ],
    accommodation: [
      { icon: BadgeCheck, label: $t('navbar.trust_visited') },
      { icon: Handshake, label: $t('navbar.trust_managed') },
      { icon: MapPin, label: $t('navbar.trust_location') },
      { icon: ShieldCheck, label: $t('navbar.trust_honest') }
    ],
    'safari-styles': [
      { icon: ShieldCheck, label: $t('navbar.trust_vehicles') },
      { icon: Sparkles, label: $t('navbar.trust_tailor_itineraries') },
      { icon: Users, label: $t('navbar.trust_guides') },
      { icon: MapPin, label: $t('navbar.trust_arusha') }
    ]
  } as Record<DropdownKey, { icon: typeof Compass; label: string }[]>;

  // Accommodation "browse by style" — ONLY enum values that exist in published
  // Comfort tiers come from the shared vocabulary rather than being retyped here.
  // They used to read Luxury / Mid-range / Comfortable and link to ?level=mid_range
  // and ?level=budget — values no lodge carries, so two of the three links landed
  // on an empty page. Sourcing them from TIER_KEYS means the menu cannot drift
  // from the filter again.
  const TIER_ICON: Record<string, typeof Compass> = {
    ultra_luxury: Gem,
    luxury: Gem,
    classic: Sparkles,
    essential: BedDouble
  };

  $: ACCOMMODATION_BROWSE = [
    ...[...TIER_KEYS].reverse().map((key) => ({
      label: TIER_LABELS[key],
      href: `/accommodation?level=${key}`,
      icon: TIER_ICON[key] ?? BedDouble
    })),
    { label: $t('navbar.tented_camp'), href: '/accommodation?type=tented_camp', icon: Tent },
    { label: $t('navbar.lodge'), href: '/accommodation?type=lodge', icon: Home }
  ] as { label: string; href: string; icon: typeof Compass }[];

  const closeAndEnquire = () => { openDropdown = ''; openEnquiry(); };

  // ── Real-data formatters for the rich editorial cards ─────────────────────
  // Tier wording comes from $lib/tiers. A local copy here had drifted to
  // "Comfortable" / "Mid-range" / "Luxury+" while the rest of the site said
  // the shared tier names, so the same lodge was labelled
  // two different ways depending on whether you saw it in the menu or on a page.
  const cardTier = (t?: unknown): string | undefined => tierLabel(t as string) || undefined;
  const durationLabel = (days?: unknown): string | undefined => {
    const n = Number(days);
    return Number.isFinite(n) && n > 0 ? $t('common.days', { count: n }) : undefined;
  };
  const priceLabel = (from?: unknown, currency?: unknown, suffix = ''): string | undefined => {
    const n = Number(from);
    return Number.isFinite(n) && n > 0 ? `${$t('common.from')} ${currency ? String(currency) : 'USD'} ${n.toLocaleString($localeTag)}${suffix}` : undefined;
  };
  // Trim real copy to a single tidy line (for browse subtitles) at a word break.
  const oneLine = (text?: unknown, max = 46): string | undefined => {
    const s = String(text ?? '').replace(/\s+/g, ' ').trim();
    if (!s) return undefined;
    if (s.length <= max) return s;
    const cut = s.slice(0, max);
    const sp = cut.lastIndexOf(' ');
    return `${(sp > 20 ? cut.slice(0, sp) : cut).replace(/[,;:.\s]+$/, '')}…`;
  };

  // Curated, concise order for the Tours browse column (marquee styles first);
  // every one is a real published category — the rest live behind "All".
  const CURATED_STYLE_ORDER = [
    'classic-northern-circuit', 'great-migration-safaris', 'big-five-safaris', 'luxury-tanzania-safaris',
    'family-safaris', 'honeymoon-safaris', 'photography-safaris', 'fly-in-safaris',
    'safari-zanzibar-holidays', 'private-tanzania-safaris'
  ];

  // Emnel primary nav. Tours, Destinations, Accommodation & Safari Styles each
  // open a rich mega-menu; the rest are plain links.
  // `essentialsLive` comes from the root layout: the Safari Essentials hub is
  // only linked once at least one guide is published, so the nav never points at
  // an empty page. It appears by itself when the first guide goes live.
  export let essentialsLive = false;
  // `guidesLive` is the `guides_live` setting: Our Guides is linked only once the
  // pages are switched on. It sits under About: the header row has no room for
  // another top-level item at 1280px once Safari Essentials is linked.
  export let guidesLive = false;

  $: NAV = [
    { href: '/', label: $t('nav.home') },
    { href: '/tours', label: $t('navbar.tours'), dropdown: 'tours' },
    { href: '/destinations', label: $t('nav.destinations'), dropdown: 'destinations' },
    { href: '/accommodation', label: $t('navbar.accommodation'), dropdown: 'accommodation' },
    { href: '/safari-styles', label: $t('navbar.safari_styles'), dropdown: 'safari-styles' },
    ...(essentialsLive ? [{ href: '/safari-essentials', label: $t('navbar.safari_essentials') }] : []),
    { href: '/about', label: $t('navbar.about'), ...(guidesLive ? { dropdown: 'about' as const } : {}) }
  ] as NavItem[];
  // The About menu: Our Guides (only while the guides pages are live).
  $: aboutLinks = guidesLive ? [{ href: '/our-guides', label: $t('navbar.our_guides') }] : [];
  // About is shown as current on the guides pages too: they sit under it.
  const isActiveItem = (currentPath: string, item: NavItem) =>
    isActive(currentPath, item.href) || (item.dropdown === 'about' && isActive(currentPath, '/our-guides'));

  // Sub-links for the mobile accordion, per dropdown (label + href only are read).
  $: mobileSubLinks = {
    tours: categories,
    destinations,
    accommodation: ACCOMMODATION_BROWSE,
    'safari-styles': styleLinks,
    about: aboutLinks
  } as Record<DropdownKey, NavLink[]>;

  // Background photo for a CTA panel: the first genuine http image from real data.
  $: ctaImage = [...popularTours, ...featuredDestinations].map((x) => x.image).find((u) => typeof u === 'string' && u.startsWith('http')) ?? '';

  // Left "browse" columns: real records mapped to labelled, icon'd links.
  // Tours = a concise, curated set with an editorial one-line subtitle (from the
  // category's real who_its_for); Styles = the full, compact style directory.
  $: curatedTours = CURATED_STYLE_ORDER
    .map((slug) => categories.find((c) => c.slug === slug))
    .filter((c): c is NavLink => Boolean(c));
  $: browseTours = (curatedTours.length >= 5 ? curatedTours : categories)
    .slice(0, 8)
    .map((c) => ({ label: c.label, href: c.href, icon: catIcon(c.label), subtitle: c.subtitle }));
  $: browseStyles = styleLinks.map((c) => ({ label: c.label, href: c.href, icon: catIcon(c.label) }));
  // Country hubs sit at the head of the destinations menu, above the individual
  // parks, so the menu reads country -> park. With one live country that is a
  // single extra row; it is what makes the shape country-aware rather than
  // Tanzania-shaped, so adding Kenya changes the data, not this component.
  export let countries: string[] = [];
  /** Published destinations with their hub and region (layout data): the Destinations menu. */
  export let destinationTree: TreeNode[] = [];
  /** The languages switched on in the CMS; the language menu shows when there are two or more. */
  export let languages: { code: string; name: string; native_name: string; locale: string }[] = [];
  $: destinationMenu = menuHubs(buildHubs(destinationTree));
  // Every place, route and gateway (hubs and regions are groupings, not places).
  $: destinationTotal = destinationTree.filter((d) => d.kind !== 'hub' && d.kind !== 'region').length;
  $: countryHubs = countries.map((c) => ({
    label: $t('navbar.country_safaris', { country: c }),
    href: canonicalHref(`/${c.toLowerCase().replace(/\s+/g, '-')}-safaris`),
    icon: catIcon(c)
  }));
  $: browseDestinations = [
    ...countryHubs,
    ...destinations.map((d) => ({ label: d.label, href: d.href, icon: catIcon(d.label) }))
  ];
  // Featured safari-style cards: category name + description (verbatim) over a
  // photo borrowed from that style's representative real tour; skip styles with
  // no real-image tour so no card is ever imageless/fabricated.
  $: featuredStyles = styleLinks
    .map((c) => ({ label: c.label, href: c.href, description: c.description, image: styleImageBySlug[c.slug ?? ''] }))
    .filter((c) => Boolean(c.image))
    .slice(0, 5);

  // One config per mega-menu, assembled from the real data above. Every menu gets
  // a live search, a concierge CTA (enquiry + WhatsApp) and real trust badges.
  $: megaConfig = {
    tours: {
      id: 'dd-tours', href: '/tours', searchPlaceholder: $t('navbar.search_safaris'), pageSupportsSearch: true,
      browseTitle: $t('navbar.browse_tours'), allLabel: $t('navbar.all_tours'), browseItems: browseTours,
      featuredTitle: $t('navbar.popular_experiences'), featuredItems: popularTours, viewAllLabel: $t('navbar.view_all_tours'),
      cta: { eyebrow: $t('navbar.tours_eyebrow'), title: $t('navbar.tours_cta_title'), subtitle: $t('navbar.tours_cta_sub'), buttonLabel: $t('navbar.design_my_safari'), image: ctaImage },
      trust: TRUST.tours, onCta: closeAndEnquire, secondaryLabel: $t('navbar.speak_expert'), secondaryHref: waHref
    },
    destinations: {
      id: 'dd-destinations', href: '/destinations', searchPlaceholder: $t('navbar.search_destinations'),
      browseTitle: $t('navbar.browse_destinations'), allLabel: $t('navbar.all_destinations'), browseItems: browseDestinations,
      featuredTitle: $t('navbar.popular_destinations'), featuredItems: featuredDestinations, viewAllLabel: $t('navbar.view_all_destinations'),
      cta: { eyebrow: $t('navbar.dest_eyebrow'), title: $t('navbar.dest_cta_title'), subtitle: $t('navbar.dest_cta_sub'), buttonLabel: $t('navbar.design_my_safari'), image: featuredDestinations[0]?.image || ctaImage },
      trust: TRUST.destinations, onCta: closeAndEnquire, secondaryLabel: $t('navbar.speak_expert'), secondaryHref: waHref
    },
    accommodation: {
      id: 'dd-accommodation', href: '/accommodation', searchPlaceholder: $t('navbar.search_stays'), pageSupportsSearch: true,
      browseTitle: $t('navbar.browse_by_style'), allLabel: $t('navbar.all_stays'), browseItems: ACCOMMODATION_BROWSE,
      featuredTitle: $t('navbar.featured_stays'), featuredItems: featuredLodges, viewAllLabel: $t('navbar.view_all_stays'),
      cta: { eyebrow: $t('navbar.stay_eyebrow'), title: $t('navbar.stay_cta_title'), subtitle: $t('navbar.stay_cta_sub'), buttonLabel: $t('navbar.design_my_safari'), image: featuredLodges[0]?.image || ctaImage },
      trust: TRUST.accommodation, onCta: closeAndEnquire, secondaryLabel: $t('navbar.speak_expert'), secondaryHref: waHref
    },
    'safari-styles': {
      id: 'dd-safari-styles', href: '/safari-styles', searchPlaceholder: $t('navbar.search_styles'),
      browseTitle: $t('navbar.browse_styles'), allLabel: $t('navbar.all_styles'), browseItems: browseStyles,
      featuredTitle: $t('navbar.popular_styles'), featuredItems: featuredStyles, viewAllLabel: $t('navbar.view_all_styles'),
      cta: { eyebrow: $t('navbar.style_eyebrow'), title: $t('navbar.style_cta_title'), subtitle: $t('navbar.style_cta_sub'), buttonLabel: $t('navbar.design_my_safari'), image: featuredStyles[0]?.image || ctaImage },
      trust: TRUST['safari-styles'], onCta: closeAndEnquire, secondaryLabel: $t('navbar.speak_expert'), secondaryHref: waHref
    }
  } as Record<DropdownKey, import('svelte').ComponentProps<MegaMenu>>;

  const submitSearch = () => {
    const query = searchQuery.trim();
    void goto($lh(query ? `/tours?search=${encodeURIComponent(query)}` : '/tours'));
    menuOpen = false;
    openDropdown = '';
  };

  // ── active route ──────────────────────────────────────────────────────────
  $: path = stripLocale($page.url.pathname);
  $: isHome = path === '/';
  // On the homepage the header overlays the full-height hero: transparent at the
  // very top, solid once scrolled. On every other page it stays a solid sticky bar.
  $: transparentHeader = isHome && !scrolled;
  const isActive = (currentPath: string, href: string) => {
    if (href === '/') return currentPath === '/';
    return currentPath === href || currentPath.startsWith(`${href}/`);
  };

  // Close menus whenever the route changes.
  let lastPath = '';
  $: if (path !== lastPath) {
    lastPath = path;
    menuOpen = false;
    openDropdown = '';
    mobileAccordion = '';
  }

  // Navbar logo: the Emnel wordmark, overridable by an admin-set logo.
  $: logoSrc = cdnUrl($branding.logo_url) || '/emnel.avif';
  // The brand name from Settings, as the root layout uses it; the Branding record's is a fallback.
  $: siteName = (typeof $page.data?.publicSettings?.site_name === 'string' && $page.data.publicSettings.site_name.trim()) || $branding.site_name;

  // ── WhatsApp CTA (from public settings only) ────────────────────────────────
  // No configured number → no WhatsApp link anywhere in the header: WhatsAppCta
  // renders nothing and the mega-menu hides its "Speak to a Safari Expert" link
  // when secondaryHref is empty. Never a placeholder number.
  // The layout's settings (read on the server) first, so contact details are in
  // the first HTML; the store only fills in after the page starts in the browser.
  $: s = { ...$publicSettings, ...(($page.data?.publicSettings as Record<string, unknown> | undefined) ?? {}) };
  $: waNumber = settingText(s, 'whatsapp_number');
  $: waMessage = settingText(s, 'whatsapp_default_message') || 'Hello Emnel Adventures, I would like help planning a private Tanzania safari.';
  $: waDigits = waNumber.replace(/[^0-9]/g, '');
  $: waHref = waDigits ? `https://wa.me/${waDigits}?text=${encodeURIComponent(waMessage)}` : '';
  $: waButtonText = settingText(s, 'whatsapp_button_text') || brand.whatsappCta;
  $: supportEmail = settingText(s, 'contact_email') || 'hello@emneladventures.com';
  $: supportPhone = settingText(s, 'contact_phone') || waNumber;

  // ── Desktop top bar: quick contact details, straight from CMS › Settings ──
  // Each item shows only when it is set; nothing here is a placeholder.
  $: barPhone = settingText(s, 'contact_phone') || waNumber;
  $: barPhoneHref = barPhone ? `tel:${barPhone.replace(/[^\d+]/g, '')}` : '';
  $: barEmail = settingText(s, 'contact_email');
  $: barHours = $businessHours(settingText(s, 'business_hours'));

  // ── Desktop dropdowns ───────────────────────────────────────────────────
  // A mouse opens a menu after a short pause on it (90ms, so crossing the bar
  // opens nothing) and closes it 200ms after leaving (so a corner cut on the
  // way down does not). With one menu already open, the next opens at once.
  // Clicking the chevron pins the menu open until it is clicked again, Escape
  // is pressed, focus or a click goes elsewhere, or a page opens. Touch never
  // opens on hover: a tap on the chevron does.
  let pinned = false;
  let hoverTimer: ReturnType<typeof setTimeout> | undefined;
  $: if (!openDropdown) pinned = false;

  const hoverOpen = (event: PointerEvent, key: DropdownKey) => {
    if (event.pointerType !== 'mouse') return;
    clearTimeout(hoverTimer);
    if (openDropdown === key) return;
    if (openDropdown) {
      pinned = false;
      openDropdown = key;
      return;
    }
    hoverTimer = setTimeout(() => (openDropdown = key), 90);
  };
  const hoverClose = (event: PointerEvent) => {
    if (event.pointerType !== 'mouse') return;
    clearTimeout(hoverTimer);
    if (!pinned) hoverTimer = setTimeout(() => (openDropdown = ''), 200);
  };

  const toggleDropdown = (key: DropdownKey) => {
    clearTimeout(hoverTimer);
    if (openDropdown === key && !pinned) {
      pinned = true;
      return;
    }
    pinned = openDropdown !== key;
    openDropdown = openDropdown === key ? '' : key;
  };

  // ArrowDown on a chevron opens its menu and moves into it.
  const chevronKeydown = async (event: KeyboardEvent, key: DropdownKey) => {
    if (event.key !== 'ArrowDown') return;
    event.preventDefault();
    clearTimeout(hoverTimer);
    openDropdown = key;
    pinned = true;
    await tick();
    document.getElementById(`dd-${key}`)?.querySelector<HTMLElement>('a[href]:not([tabindex="-1"])')?.focus();
  };

  // Tabbing out of an open menu closes it.
  const dropdownFocusout = (event: FocusEvent, key: DropdownKey) => {
    const next = event.relatedTarget as Node | null;
    if (openDropdown === key && next && !(event.currentTarget as HTMLElement).contains(next)) openDropdown = '';
  };

  // Always close the mobile drawer (and any open dropdowns) after a navigation,
  // so tapping any link reliably closes it.
  afterNavigate(() => {
    menuOpen = false;
    mobileAccordion = '';
    openDropdown = '';
  });

  // Lock the page while the mobile drawer is open so the content underneath can't
  // be scrolled or tapped through. iOS ignores overflow:hidden for touch scroll,
  // so we pin <body> in place and restore the scroll position on close.
  let lockedScrollY = 0;
  const setScrollLock = (locked: boolean) => {
    if (!browser) return;
    const body = document.body;
    if (locked) {
      lockedScrollY = window.scrollY;
      body.style.position = 'fixed';
      body.style.top = `-${lockedScrollY}px`;
      body.style.left = '0';
      body.style.right = '0';
      body.style.width = '100%';
      body.style.overflow = 'hidden';
    } else if (body.style.position === 'fixed') {
      body.style.position = '';
      body.style.top = '';
      body.style.left = '';
      body.style.right = '';
      body.style.width = '';
      body.style.overflow = '';
      window.scrollTo(0, lockedScrollY);
    }
  };
  $: setScrollLock(menuOpen);
  onDestroy(() => {
    setScrollLock(false);
    clearTimeout(hoverTimer);
  });

  let headerEl: HTMLElement;
  let topBarEl: HTMLElement;

  onMount(() => {
    /**
     * Publish the header's real height as --nav-h so sticky bars elsewhere can
     * sit directly beneath it. The accommodation filter bar used `top-0` and so
     * stuck UNDERNEATH this header, which has a higher z-index — it was pinned,
     * just invisible. Measuring rather than hardcoding also covers the header
     * growing when nav labels wrap at middling widths.
     */
    // --nav-h is the part that stays pinned (the thin top bar above the main
    // menu scrolls away on desktop); --header-h is the whole header as first seen.
    const publishHeight = () => {
      if (!headerEl) return;
      const full = Math.round(headerEl.getBoundingClientRect().height);
      const root = document.documentElement.style;
      root.setProperty('--nav-h', `${full - (topBarEl?.offsetHeight ?? 0)}px`);
      root.setProperty('--header-h', `${full}px`);
    };
    publishHeight();
    const sizeWatcher = new ResizeObserver(publishHeight);
    sizeWatcher.observe(headerEl);

    const loadNav = async () => {
      try {
        const res = await api.destinations.list({ status: 'published', limit: 100 });
        const items = (res.data.items ?? []) as Array<Record<string, unknown>>;
        if (items.length) {
          destinations = items.map((d) => ({
            label: String(d.name ?? d.slug),
            href: canonicalHref(`/destinations/${d.slug}`),
            slug: String(d.slug ?? ''),
            image: (d.main_image_url || d.image_url || d.banner_image_url || undefined) as string | undefined,
            description: d.short_description ? String(d.short_description) : undefined
          }));
          // Popular cards: only destinations with a real photo; featured first,
          // then the ones that also have a real short description (richer cards).
          const withImage = items.filter((d) => typeof d.image_url === 'string' && (d.image_url as string).startsWith('http'));
          withImage.sort((a, b) =>
            (b.is_featured ? 1 : 0) - (a.is_featured ? 1 : 0) ||
            (b.short_description ? 1 : 0) - (a.short_description ? 1 : 0)
          );
          featuredDestinations = withImage.slice(0, 5).map((d) => ({
            label: String(d.name ?? d.slug),
            href: canonicalHref(`/destinations/${d.slug}`),
            image: (d.image_url_thumbnail || d.image_url) as string,
            description: d.short_description ? String(d.short_description) : undefined,
            tier: (d.region || d.country) ? String(d.region || d.country) : undefined
          }));
        }
      } catch {
        // keep fallback
      }
      try {
        // Travel styles alongside, so each style opens its own page (see $lib/styleLinks).
        const [res, stylesRes] = await Promise.all([
          api.categories.list({ status: 'published', limit: 20 }),
          api.travelStyles.list({ status: 'published', limit: 100 }).catch(() => null)
        ]);
        const items = res.data.items ?? [];
        const travelStyles = (stylesRes?.data.items ?? []) as TravelStyle[];
        styleHrefBySlug = Object.fromEntries(items.map((c) => [String(c.slug ?? ''), canonicalHref(safariStyleHref(c, travelStyles))]));
        if (items.length) categories = items.map((c) => ({ label: String(c.name ?? c.slug), href: `/tours?category=${c.slug}`, slug: String(c.slug ?? ''), image: (c.image_url as string) || undefined, description: c.description ? String(c.description) : undefined, subtitle: oneLine(c.who_its_for) ?? oneLine(c.description) }));
      } catch {
        // keep fallback
      }
      try {
        const res = await api.tours.list({ status: 'published', limit: 24 });
        const items = (res.data.items ?? []) as Array<Record<string, unknown>>;
        const withImage = items.filter((t) => typeof t.main_image_url === 'string' && (t.main_image_url as string).startsWith('http'));
        // Surface the most promoted trips first (best-sellers, then recommended).
        withImage.sort((a, b) => (b.is_popular ? 1 : 0) - (a.is_popular ? 1 : 0) || (b.is_featured ? 1 : 0) - (a.is_featured ? 1 : 0));
        popularTours = withImage.slice(0, 5).map((tr) => ({
          label: String(tr.title ?? tr.slug),
          href: `/tours/${tr.slug}`,
          image: (tr.main_image_url_thumbnail || tr.main_image_url) as string,
          description: tr.short_description ? String(tr.short_description) : undefined,
          badge: tr.is_popular ? $t('navbar.best_seller') : tr.is_featured ? $t('common.recommended') : undefined,
          tier: tourTierLabel(tr) || undefined,
          duration: durationLabel(tr.duration_days),
          price: priceLabel(tr.price_from, tr.currency)
        }));
        // Map each category slug -> a real tour photo, for the Safari Styles cards.
        const byStyle: Record<string, string> = {};
        for (const t of withImage) {
          const slug = (t.tour_categories as { slug?: string } | null)?.slug;
          const img = (t.main_image_url_thumbnail || t.main_image_url) as string;
          if (slug && !byStyle[slug]) byStyle[slug] = img;
        }
        styleImageBySlug = byStyle;
      } catch {
        // keep fallback
      }
      try {
        const res = await api.lodges.list({ status: 'published', limit: 200 });
        const items = (res.data.items ?? []) as Array<Record<string, unknown>>;
        // Only lodges with a real hero photo (6 of 12); recommended first.
        const withImage = items.filter((l) => typeof l.hero_image_url === 'string' && (l.hero_image_url as string).startsWith('http'));
        withImage.sort((a, b) => (b.is_featured ? 1 : 0) - (a.is_featured ? 1 : 0));
        featuredLodges = withImage.slice(0, 5).map((l) => ({
          label: String(l.name ?? l.slug),
          href: `/accommodation/${l.slug}`,
          image: (l.hero_image_url_thumbnail || l.hero_image_url) as string,
          description: l.why_we_recommend ? String(l.why_we_recommend) : undefined,
          badge: l.is_featured ? $t('common.recommended') : undefined,
          tier: cardTier(l.accommodation_level),
          price: priceLabel(l.price_per_night_from, l.currency, ` / ${$t('navbar.night')}`)
        }));
      } catch {
        // keep fallback
      }
    };
    // The menu panels stay hidden until opened, and the server HTML already
    // carries their fallback links, so their catalogue data (about 700 KB)
    // waits for the page to finish loading — or for a visitor to reach for the
    // menu first — instead of competing with the hero photo.
    let navStarted = false;
    let idleHandle: number | undefined;
    let idleTimer: ReturnType<typeof setTimeout> | undefined;
    const startNav = () => {
      if (navStarted) return;
      navStarted = true;
      headerEl?.removeEventListener('pointerover', startNav);
      headerEl?.removeEventListener('focusin', startNav);
      void loadNav();
    };
    const startWhenIdle = () => {
      if (typeof window.requestIdleCallback === 'function') idleHandle = window.requestIdleCallback(startNav, { timeout: 3000 });
      else idleTimer = setTimeout(startNav, 300);
    };
    headerEl.addEventListener('pointerover', startNav, { passive: true });
    headerEl.addEventListener('focusin', startNav);
    if (document.readyState === 'complete') startWhenIdle();
    else window.addEventListener('load', startWhenIdle, { once: true });

    const onClick = (event: MouseEvent) => {
      if (!(event.target as HTMLElement)?.closest?.('.nav-dropdown')) openDropdown = '';
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        // Back to the chevron when focus was inside the menu being closed.
        const within = (document.activeElement as HTMLElement | null)?.closest?.('.nav-dropdown');
        if (openDropdown && within) within.querySelector<HTMLElement>('[aria-controls]')?.focus();
        openDropdown = '';
        menuOpen = false;
      }
    };
    // Hysteresis: collapse the top row only once we're well past the header,
    // and only re-expand when scrolled back near the top. The wide dead zone
    // (40–120px) stops the sticky header shrinking from nudging scrollY back
    // across a single threshold, which caused the infinite on/off "vibration".
    const onScroll = () => {
      const y = window.scrollY;
      if (!scrolled && y > 120) scrolled = true;
      else if (scrolled && y < 40) scrolled = false;
    };
    onScroll();
    window.addEventListener('click', onClick);
    window.addEventListener('keydown', onKey);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('click', onClick);
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('load', startWhenIdle);
      headerEl?.removeEventListener('pointerover', startNav);
      headerEl?.removeEventListener('focusin', startNav);
      if (idleHandle !== undefined && typeof window.cancelIdleCallback === 'function') window.cancelIdleCallback(idleHandle);
      clearTimeout(idleTimer);
      sizeWatcher.disconnect();
    };
  });
</script>

<!-- Desktop: the thin top bar scrolls away and the main menu stays pinned (sticky
     with its top 36px above the screen; on the homepage the fixed header moves up
     once scrolled). `top`, not a transform: the entrance animation owns transform. -->
<header bind:this={headerEl} class={`${isHome ? `fixed top-0 ${scrolled ? 'xl:-top-9' : ''}` : 'sticky top-0 xl:-top-9'} inset-x-0 z-40 border-b text-white transition-[background-color,box-shadow,border-color,top] duration-[400ms] ease-out ${
  transparentHeader
    ? 'border-transparent bg-transparent'
    : `bg-deep-green ${scrolled ? 'border-transparent shadow-[0_8px_28px_rgba(28,26,22,0.20)]' : 'border-white/10'}`
}`} use:navbarEntrance>
  <!-- ── desktop top bar: quick contact left · language + currency right ──── -->
  <div bind:this={topBarEl} class="hidden h-9 border-b border-white/10 xl:block">
    <div class="container-shell flex h-full items-center justify-between gap-6 text-[13px] text-white/75">
      <ul class="flex min-w-0 items-center gap-7">
        {#if barPhone}
          <li>
            <a class="inline-flex items-center gap-2 whitespace-nowrap transition hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emnel-gold/40" href={barPhoneHref} aria-label={`${$t('contact_channels.call_us')}: ${barPhone}`}>
              <Phone size={14} strokeWidth={2} class="shrink-0 text-emnel-gold" aria-hidden="true" />
              {barPhone}
            </a>
          </li>
        {/if}
        {#if barEmail}
          <li>
            <a class="inline-flex items-center gap-2 whitespace-nowrap transition hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emnel-gold/40" href={`mailto:${barEmail}`} aria-label={`${$t('contact_channels.email_us')}: ${barEmail}`}>
              <Mail size={14} strokeWidth={2} class="shrink-0 text-emnel-gold" aria-hidden="true" />
              {barEmail}
            </a>
          </li>
        {/if}
        {#if barHours}
          <li class="inline-flex min-w-0 items-center gap-2 whitespace-nowrap">
            <Clock size={14} strokeWidth={2} class="shrink-0 text-emnel-gold" aria-hidden="true" />
            <span class="sr-only">{$t('footer.hours')}:</span>
            <span class="truncate">{barHours}</span>
          </li>
        {/if}
      </ul>
      <div class="-mr-2 flex shrink-0 items-center gap-1">
        <LanguageMenu {languages} slim />
        <CurrencySelector compact slim />
      </div>
    </div>
  </div>

  <!-- ── mobile top bar ─────────────────────────────────────────────────── -->
  <!-- 24px sides: the same edges as the page content (.container-shell). -->
  <div class="flex h-[70px] min-w-0 items-center justify-between gap-2 px-6 sm:gap-3 xl:hidden">
    <button class="grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-white/15 bg-white/5 text-white" type="button" aria-label={$t('navbar.toggle_menu')} aria-expanded={menuOpen} on:click={() => (menuOpen = !menuOpen)}>
      <Menu size={24} strokeWidth={2.4} />
    </button>

    <a href={$lh('/')} class="flex min-w-0 flex-1 items-center justify-center" aria-label={$t('navbar.home_label')}>
      <img src={logoSrc} alt={siteName} width="574" height="226" class="h-10 w-full max-w-[150px] object-contain sm:h-12" />
    </a>

    <div class="flex shrink-0 items-center gap-2">
      <div class="shrink-0"><CurrencySelector compact /></div>
      <WhatsAppCta variant="icon" message={waMessage} context="navbar" ariaLabel={waButtonText} />
    </div>
  </div>

  <!-- ── desktop nav row (single bar: huge logo left · nav + CTA right) ───── -->
  <div class="hidden xl:block">
    <!-- On the page's own container, so the logo and the CTA line up with the content
         edges. The container is 1320px at most, so the type stays at 15px; from 2xl
         (1536px) only the logo and spacing step up. One line from 1280px. -->
    <div class="container-shell flex items-center justify-between gap-4">
      <!-- logo: left, oversized -->
      <!-- The logo file has ~9% transparent padding; the negative margin puts the mark on the content edge. -->
      <a href={$lh('/')} class="-ml-[17px] flex shrink-0 items-center py-2 2xl:-ml-[19px]" aria-label={$t('navbar.home_label')}>
        <img src={logoSrc} alt={siteName} width="574" height="226" class="h-[72px] w-auto object-contain 2xl:h-20" />
      </a>

      <!-- nav links + CTA, aligned right. The links run the bar's full height, so
           the active underline covers the bar's bottom border and a mega menu opens
           flush below it rather than over it. -->
      <div class="flex items-center gap-2 self-stretch">
        <nav class="flex items-stretch gap-1 self-stretch" aria-label={$t('navbar.primary')}>
          {#each NAV as item}
          {@const active = isActiveItem(path, item)}
          {#if item.dropdown}
            <!-- svelte-ignore a11y-no-static-element-interactions -->
            <!-- The Destinations menu hangs from the header itself (centred on the
                 page), so its item is not a positioning box; the others hang from
                 their item, with a 1px bridge over the bar's border. -->
            <div
              class={`nav-dropdown flex ${item.dropdown === 'destinations' && destinationMenu.length ? '' : "relative after:absolute after:inset-x-0 after:top-full after:h-px after:content-['']"}`}
              on:pointerenter={(event) => item.dropdown && hoverOpen(event, item.dropdown)}
              on:pointerleave={hoverClose}
              on:focusout={(event) => item.dropdown && dropdownFocusout(event, item.dropdown)}
            >
              <div class="flex items-stretch">
                <a
                  class={`relative inline-flex items-center gap-1 rounded whitespace-nowrap px-2 py-8 text-[15px] 2xl:px-2.5 font-medium transition hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emnel-gold/40 ${active ? 'text-emnel-gold' : 'text-white/70'}`}
                  href={$lh(item.href)}
                  aria-current={active ? 'page' : undefined}
                >
                  {item.label}
                  {#if active}<span class="absolute inset-x-2 -bottom-px h-0.5 bg-emnel-gold 2xl:inset-x-2.5"></span>{/if}
                </a>
                <button
                  class="grid h-8 w-6 place-items-center self-center rounded 2xl:w-7 text-white/60 transition hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emnel-gold/40"
                  type="button"
                  aria-haspopup="true"
                  aria-expanded={openDropdown === item.dropdown}
                  aria-controls={`dd-${item.dropdown}`}
                  aria-label={$t('navbar.menu_of', { label: item.label })}
                  on:click|stopPropagation={() => item.dropdown && toggleDropdown(item.dropdown)}
                  on:keydown={(event) => item.dropdown && chevronKeydown(event, item.dropdown)}
                >
                  <ChevronDown size={15} strokeWidth={2.6} class={`transition-transform ${openDropdown === item.dropdown ? 'rotate-180' : ''}`} />
                </button>
              </div>

              {#if item.dropdown === 'destinations' && destinationMenu.length}
                <DestinationsMenu hubs={destinationMenu} total={destinationTotal} open={openDropdown === 'destinations'} onClose={() => (openDropdown = '')} />
              {:else if item.dropdown === 'about'}
                {#if openDropdown === 'about' && aboutLinks.length}
                  <div id="dd-about" class="absolute right-0 top-[calc(100%+1px)] z-50 min-w-[220px] border border-ink/[0.08] bg-[#FAF8F4] py-2 shadow-[0_36px_90px_-24px_rgba(28,26,22,0.35)]" transition:fly={{ y: -4, duration: 150 }}>
                    {#each aboutLinks as link (link.href)}
                      <a class="block px-5 py-2.5 text-[15px] font-medium text-ink/80 transition hover:bg-sand/50 hover:text-forest focus-visible:bg-sand/50 focus-visible:outline-none" href={$lh(link.href)} on:click={() => (openDropdown = '')}>{link.label}</a>
                    {/each}
                  </div>
                {/if}
              {:else if openDropdown === item.dropdown && megaConfig[item.dropdown]}
                <MegaMenu {...megaConfig[item.dropdown]} />
              {/if}
            </div>
          {:else}
            <a
              class={`relative inline-flex items-center rounded whitespace-nowrap px-2 py-8 text-[15px] 2xl:px-2.5 font-medium transition hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emnel-gold/40 ${active ? 'text-emnel-gold' : 'text-white/70'}`}
              href={$lh(item.href)}
              aria-current={active ? 'page' : undefined}
            >
              {item.label}
              {#if active}<span class="absolute inset-x-2 -bottom-px h-0.5 bg-emnel-gold 2xl:inset-x-2.5"></span>{/if}
            </a>
          {/if}
        {/each}
        </nav>

        <!-- Begin Your Journey CTA — opens the enquiry modal -->
        <button
          type="button"
          class="ml-1 inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap border border-emnel-gold px-4 py-2.5 text-[14px] font-semibold 2xl:px-5 2xl:text-[15px] text-emnel-gold shadow-sm transition hover:bg-emnel-gold hover:text-deep-green focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emnel-gold/50"
          on:click={() => openEnquiry()}
        >
          {$t('navbar.begin_journey')}
          <ArrowRight size={15} strokeWidth={2.6} />
        </button>
      </div>
    </div>
  </div>

  <!-- ── mobile drawer ──────────────────────────────────────────────────── -->
  {#if menuOpen}
    <div class="fixed inset-0 z-[90] xl:hidden" transition:fade={{ duration: 120 }}>
      <button class="absolute inset-0 bg-black/45 backdrop-blur-md" type="button" aria-label={$t('navbar.close_menu')} on:click={() => (menuOpen = false)}></button>

      <aside class="absolute right-0 top-0 flex h-dvh w-[86vw] min-w-[300px] max-w-[380px] flex-col overflow-y-auto overscroll-contain border-l border-ink/10 bg-surface px-5 py-5 shadow-[-20px_0_55px_rgba(0,0,0,0.12)]" transition:fly={{ x: 60, duration: 200 }}>
        <div class="flex items-center justify-between gap-4">
          <!-- Logo sits on a deep-green chip so the gold wordmark stays legible on the light drawer. -->
          <a href={$lh('/')} class="flex shrink-0 items-center" on:click={() => (menuOpen = false)} aria-label={$t('navbar.home_label')}>
            <span class="inline-flex items-center rounded-lg bg-deep-green px-3 py-1.5">
              <img src={logoSrc} alt={siteName} width="574" height="226" class="h-9 w-auto object-contain" />
            </span>
          </a>
          <button class="grid h-11 w-11 place-items-center rounded-xl border border-ink/15 bg-surface text-ink" type="button" aria-label={$t('navbar.close_menu')} on:click={() => (menuOpen = false)}>
            <X size={22} strokeWidth={2.4} />
          </button>
        </div>

        <form class="mt-5 flex h-11 items-center rounded-full bg-sand px-2 transition focus-within:ring-2 focus-within:ring-emnel-gold/30" on:submit|preventDefault={submitSearch} role="search">
          <button class="grid h-8 w-8 shrink-0 place-items-center rounded-full text-ink" type="submit" aria-label={$t('navbar.search_itineraries')}><Search size={17} strokeWidth={2.6} /></button>
          <input class="min-w-0 flex-1 bg-transparent px-1 text-sm font-medium text-ink outline-none placeholder:text-stone" aria-label={$t('navbar.search_itineraries')} placeholder={$t('navbar.search_itineraries_placeholder')} bind:value={searchQuery} />
        </form>

        <nav class="mt-5 grid gap-1" aria-label={$t('navbar.mobile')}>
          {#each NAV as item}
            {@const active = isActiveItem(path, item)}
            {#if item.dropdown}
              <div class="rounded-xl">
                <div class="flex items-center">
                  <a class={`flex-1 rounded-xl px-3 py-3 text-[17px] font-semibold transition ${active ? 'text-forest dark:text-emnel-gold' : 'text-ink'}`} href={$lh(item.href)} on:click={() => (menuOpen = false)}>{item.label}</a>
                  {#if (item.dropdown === 'destinations' && destinationMenu.length) || mobileSubLinks[item.dropdown].length}
                    <button class="grid h-11 w-11 place-items-center rounded-xl text-ink/70 transition hover:bg-sand/50" type="button" aria-expanded={mobileAccordion === item.dropdown} aria-label={$t('navbar.toggle_item', { label: item.label })} on:click={() => (mobileAccordion = mobileAccordion === item.dropdown ? '' : (item.dropdown ?? ''))}>
                      <ChevronDown size={18} strokeWidth={2.6} class={`transition-transform ${mobileAccordion === item.dropdown ? 'rotate-180' : ''}`} />
                    </button>
                  {/if}
                </div>
                {#if mobileAccordion === item.dropdown && item.dropdown === 'destinations' && destinationMenu.length}
                  <!-- One hub per row; each opens to its regions and places. -->
                  <div class="grid gap-0.5 pb-2 pl-3" transition:fly={{ y: -4, duration: 150 }}>
                    {#each destinationMenu as column (column.key)}
                      <details class="group/hub">
                        <summary class="flex cursor-pointer list-none items-center justify-between rounded-lg px-3 py-2.5 text-[15px] font-semibold text-ink/80 transition hover:bg-sand/50 [&::-webkit-details-marker]:hidden">
                          {column.label}
                          <ChevronDown size={16} strokeWidth={2.4} class="transition-transform group-open/hub:rotate-180" />
                        </summary>
                        <div class="grid gap-0.5 pb-1 pl-3">
                          {#each column.links as link (link.href + link.label)}
                            <a class="rounded-lg px-3 py-2 text-[15px] font-medium text-ink/65 transition hover:bg-sand/50 hover:text-forest" href={$lh(link.href)} on:click={() => (menuOpen = false)}>{link.label}</a>
                          {/each}
                          <a class="rounded-lg px-3 py-2 text-[15px] font-semibold text-forest" href={$lh(column.href)} on:click={() => (menuOpen = false)}>{$t('navbar.all_hub', { label: column.label })}</a>
                        </div>
                      </details>
                    {/each}
                  </div>
                {:else if mobileAccordion === item.dropdown && mobileSubLinks[item.dropdown].length}
                  <div class="grid gap-0.5 pb-2 pl-3" transition:fly={{ y: -4, duration: 150 }}>
                    {#each mobileSubLinks[item.dropdown] as link (link.href)}
                      <a class="rounded-lg px-3 py-2 text-[15px] font-medium text-ink/65 transition hover:bg-sand/50 hover:text-forest" href={$lh(link.href)} on:click={() => (menuOpen = false)}>{link.label}</a>
                    {/each}
                  </div>
                {/if}
              </div>
            {:else}
              <a class={`rounded-xl px-3 py-3 text-[17px] font-semibold transition ${active ? 'text-forest dark:text-emnel-gold' : 'text-ink'}`} href={$lh(item.href)} on:click={() => (menuOpen = false)}>{item.label}</a>
            {/if}
          {/each}

          <button type="button" class="mt-2 inline-flex w-full items-center justify-center gap-1.5 border border-emnel-gold px-4 py-3 text-sm font-semibold text-emnel-gold transition hover:bg-emnel-gold hover:text-deep-green" on:click={() => { menuOpen = false; openEnquiry(); }}>
            {$t('navbar.begin_journey')} <ArrowRight size={15} strokeWidth={2.6} />
          </button>
        </nav>

        <div class="mt-6 grid gap-2.5 border-t border-ink/10 pt-5">
          <LanguageMenu {languages} mobile />
          {#if $canInstall}
            <button type="button" class="flex w-full items-center justify-center gap-2 rounded-2xl bg-forest px-4 py-3 text-sm font-bold text-white transition hover:bg-deep-green" on:click={() => { void promptInstall(); menuOpen = false; }}>
              <ArrowDownToLine size={18} strokeWidth={2.6} /> {$t('navbar.install_app')}
            </button>
          {/if}
          <WhatsAppCta variant="ghost" message={waMessage} context="navbar_menu" className="flex items-center gap-3 rounded-2xl bg-[#25D366]/10 px-4 py-3" on:click={() => (menuOpen = false)}>
            <span class="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[#25D366] text-white"><MessageCircle size={20} strokeWidth={2.6} /></span>
            <span class="grid leading-tight">
              <span class="text-xs font-medium text-ink/70">{waButtonText}</span>
              <span class="text-[15px] font-bold text-ink">{waNumber}</span>
            </span>
          </WhatsAppCta>
        </div>
      </aside>
    </div>
  {/if}
</header>
