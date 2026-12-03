export type CurrencyConfig = {
  code: string;
  name: string;
  symbol: string;
  locale: string;
  decimalDigits: number;
  enabled: boolean;
  available?: boolean;
};

export type CurrencyApiState = {
  provider: string;
  baseCurrency: string;
  supportedCurrencies: CurrencyConfig[];
  rates: Record<string, string>;
  lastUpdated: string | null;
  providerTimestamp: string | null;
  expiresAt: string | null;
  nextRefresh: string | null;
  isStale: boolean;
  status: 'success' | 'stale' | 'missing';
  markupPercent: number;
};

export type ApiResponse<T> = {
  success: boolean;
  message: string;
  data: T;
  errors?: unknown[];
};

export type Pagination = {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
};

export type Paginated<T> = {
  items: T[];
  pagination: Pagination;
};

export type Tour = {
  id: string;
  title: string;
  slug: string;
  /** "Reason to exist" (task list 2.9; tours migration 2026-11-10). All optional. */
  target_traveller?: string | null;
  duration_rationale?: string | null;
  best_season?: string | null;
  not_suited_for?: string | null;
  /** Tier keys: essential | classic | luxury | ultra_luxury. */
  comfort_tiers?: string[] | null;
  /** The line under "Prices for this safari" (2026-11-18). */
  price_note?: string | null;
  short_description?: string;
  full_description?: string;
  destination_id?: string | null;
  category_id?: string | null;
  destinations?: { name?: string; slug?: string; country?: string } | null;
  tour_categories?: { name?: string; slug?: string } | null;
  experience_type?: string | null;
  persona_tags?: string[];
  duration_days?: number;
  duration_nights?: number;
  budget_tier?: string | null;
  price_from?: number;
  currency?: string;
  main_image_url?: string;
  banner_image_url?: string;
  sample_itinerary?: unknown;
  highlights?: string[];
  difficulty_level?: string | null;
  group_size?: string;
  group_size_min?: number | null;
  group_size_max?: number | null;
  minimum_age?: number | null;
  start_location?: string | null;
  end_location?: string | null;
  itinerary_days?: ItineraryDay[];
  tour_inclusions?: { title: string; sort_order?: number }[];
  tour_exclusions?: { title: string; sort_order?: number }[];
  tour_price_options?: TourPriceOption[];
  tour_images?: TourImage[];
  status?: string;
  is_featured?: boolean;
  is_popular?: boolean;
};

/**
 * A property's rooms, seasonal rates, highlights and inclusions.
 *
 * Read and written as one document rather than four resources, matching the
 * admin editor and the `/lodges/:id/details` endpoint behind it.
 */
export type LodgeRoomImage = {
  id?: string;
  image_url: string;
  alt_text?: string | null;
  caption?: string | null;
  sort_order?: number;
  is_cover?: boolean;
};

export type LodgeRoom = {
  id?: string;
  name: string;
  room_type?: string | null;
  short_description?: string | null;
  max_adults?: number | null;
  max_children?: number | null;
  max_guests?: number | null;
  bed_types?: string[];
  unit_count?: number | null;
  views?: string[];
  amenities?: string[];
  sort_order?: number;
  lodge_room_images?: LodgeRoomImage[];
};

/**
 * A seasonal rate as the PUBLIC detail endpoint serves it.
 *
 * `net_rate` (the contracted trade rate) and `notes` (free text, where terms and
 * commissions get typed) are deliberately absent — they are not selected by the
 * public endpoint at all, and keeping them off this type means no public
 * component can reference them by accident. The admin shape below adds them.
 */
export type LodgeSeasonalRate = {
  id?: string;
  season_type?: string | null;
  season_name?: string | null;
  valid_from?: string | null;
  valid_until?: string | null;
  currency?: string;
  rack_rate?: number | null;
  single_rate?: number | null;
  double_rate?: number | null;
  triple_rate?: number | null;
  child_rate?: number | null;
  single_supplement?: number | null;
  pricing_basis?: string | null;
  meal_plan?: string | null;
  sort_order?: number;
};

/** The full row, served only by the authenticated `/lodges/:id/details` read. */
export type AdminLodgeSeasonalRate = LodgeSeasonalRate & {
  net_rate?: number | null;
  notes?: string | null;
};

export type LodgeHighlight = { id?: string; title: string; sort_order?: number };
export type LodgeInclusion = { id?: string; title: string; is_included?: boolean; sort_order?: number };

/** The admin editor's document — the authenticated read, so rates are full. */
export type LodgeDetails = {
  highlights: LodgeHighlight[];
  rooms: LodgeRoom[];
  rates: AdminLodgeSeasonalRate[];
  inclusions: LodgeInclusion[];
};

/** One image from a property's gallery. */
export type LodgeImage = {
  id?: string;
  image_url?: string | null;
  alt_text?: string | null;
  caption?: string | null;
  sort_order?: number;
  is_cover?: boolean;
};

export type ItineraryDay = {
  day_number: number;
  title: string;
  description?: string | null;
  /** Free text — still the fallback for any day with no linked property. */
  accommodation?: string | null;
  accommodation_id?: string | null;
  /** The linked property, joined by the API. Null when the day uses free text. */
  lodge?: {
    id: string;
    name: string;
    slug?: string | null;
    lodge_type?: string | null;
    accommodation_level?: string | null;
    hero_image_url?: string | null;
    image_url?: string | null;
    lodge_images?: LodgeImage[];
    destinations?: { name?: string | null } | null;
    // Facts for the property card on the tour page.
    short_description?: string | null;
    best_for?: string[] | null;
    family_friendly?: boolean | null;
    honeymoon_friendly?: boolean | null;
    children_allowed?: boolean | null;
    minimum_child_age?: number | null;
    price_per_night_from?: number | null;
    currency?: string | null;
    show_rates_publicly?: boolean | null;
    wifi_availability?: string | null;
    settings?: string[] | null;
    park_area?: string | null;
    region?: string | null;
    country?: string | null;
    recommended_nights?: number | null;
    family_rating?: number | null;
    romantic_rating?: number | null;
    fly_in_available?: boolean | null;
    transfer_available?: boolean | null;
  } | null;
  meals?: string | null;
  /** Free text — still the fallback for days written before the catalogue link. */
  activities?: string | null;
  /**
   * Catalogue activities linked to this day, through itinerary_day_activities.
   * Absent on a payload from a database without the 2026-09-26 migration, and
   * empty when the day has none — readers must treat both as "nothing linked".
   */
  day_activities?: {
    sort_order?: number;
    activity?: {
      id: string;
      name: string;
      slug?: string | null;
      category?: string | null;
      duration_label?: string | null;
      price_from?: number | null;
      currency?: string | null;
      price_unit?: string | null;
      badge?: string | null;
      hero_image_url?: string | null;
      image_url?: string | null;
      status?: string | null;
    } | null;
  }[];
  image_url?: string | null;
};

export type TourPriceOption = {
  id: string;
  tour_id?: string;
  title: string;
  label?: string | null;
  /** Price per adult for this comfort level. */
  price: number;
  /** Price per child for the same level; null = on request (2026-11-16). */
  child_price?: number | null;
  currency?: string | null;
  price_type?: string | null;
  description?: string | null;
  sort_order?: number | null;
  /** Price grid column (2026-11-18): essential | classic | luxury | ultra_luxury. Null on old-style options. */
  comfort_tier?: string | null;
  /** Price grid row: the group sizes this adult price is for (1–1, 2–2, 3–4, 5–6). */
  travellers_from?: number | null;
  travellers_to?: number | null;
  /** Lodges at this comfort level, shown under the tier heading. */
  lodges?: string | null;
};

export type TourImage = {
  id: string;
  tour_id?: string;
  image_url: string;
  alt_text?: string | null;
  caption?: string | null;
  sort_order?: number | null;
  is_featured?: boolean;
};

export type GuideCalloutVariant = 'guide_tip' | 'local_insight' | 'safari_wisdom';

/**
 * A block in a destination's long-form guide (stored in the `guide` jsonb column).
 * The block types mirror the editorial "content system": prose, the three insight-box
 * styles, comparison tables, fact lists, photo slots and grouped FAQs. Rendered by
 * DestinationGuide.svelte. Kept loose so the editorial schema can grow without a migration.
 */
export type GuideBlock =
  | { type: 'part'; part?: number; title: string; subtitle?: string }
  | { type: 'richtext'; heading?: string; body: string }
  | { type: 'field_notes'; title?: string; body: string }
  | { type: 'callout'; variant: GuideCalloutVariant; body: string }
  | { type: 'did_you_know'; body: string }
  | { type: 'table'; title?: string; columns: string[]; rows: string[][] }
  | { type: 'photo'; caption: string; url?: string; alt?: string }
  | { type: 'facts'; title?: string; items: { label: string; value: string }[] }
  | { type: 'faq'; title?: string; items: { q: string; a: string }[] }
  /** Picked itineraries, rendered as tour cards. Ids only — the tour is never copied in. */
  | { type: 'tours'; title?: string; intro?: string; tour_ids: string[] }
  /** Picked stays, rendered as lodge cards. */
  | { type: 'lodges'; title?: string; intro?: string; lodge_ids: string[] }
  /**
   * Flight access (destination guides): the picked airstrips with their
   * scheduled flights, shown in "Getting there". Ids only.
   */
  | { type: 'flights'; title?: string; intro?: string; airstrip_ids: string[] }
  /** The flights page only: where its fly-in safaris sit among the guide's parts. */
  | { type: 'flyin_tours'; title?: string; intro?: string };

export type Destination = {
  id: string;
  name: string;
  slug: string;
  country?: string;
  region?: string;
  location?: string;
  short_description?: string;
  description?: string;
  image_url?: string;
  main_image_url?: string;
  banner_image_url?: string;
  latitude?: number;
  longitude?: number;
  safety_overview?: string;
  health_vaccinations?: string;
  security_advice?: string;
  travel_insurance_note?: string;
  emergency_contacts?: string;
  score_wildlife?: number | null;
  score_luxury?: number | null;
  score_family?: number | null;
  score_photography?: number | null;
  score_adventure?: number | null;
  score_budget_from?: number | null;
  status?: string;
  is_featured?: boolean;
  meta_title?: string;
  meta_description?: string;
  og_image_url?: string;
  guide?: GuideBlock[];
  guide_reviewed_at?: string | null;
  page?: DestinationPage | null;
  /** Place in the hub hierarchy (see $lib/destinationHubs). */
  kind?: 'hub' | 'region' | 'place' | 'route' | 'gateway' | null;
  hub?: 'tanzania' | 'kilimanjaro' | 'zanzibar' | 'kenya' | null;
  parent_id?: string | null;
  sort_order?: number;
  also_in_hubs?: string[];
};

/** The facts on a Kilimanjaro route page. Each is shown only when filled in. */
export type RouteFacts = {
  /** e.g. "7 days" or "6–7 days". */
  days?: string;
  difficulty?: string;
  /** As Emnel states it, e.g. "95% on our 8-day climbs". */
  success_rate?: string;
  best_months?: string;
  /** Who the route suits, a sentence or two. */
  suits?: string;
  /** The climb day by day: where you sleep and how high. */
  profile?: { label: string; altitude_m: number }[];
};

/** A "Your way" section on a destination page: one kind of traveller. */
export type DestinationWay = {
  /** Small label above the heading, e.g. "Families". */
  label?: string;
  title?: string;
  /** Paragraphs, separated by a blank line. */
  body?: string;
  image_url?: string;
  image_alt?: string;
  nights?: string;
  best_area?: string;
  /** "Pair with" or "Stay with" — whatever the third fact is. */
  extra_label?: string;
  extra_value?: string;
  link_label?: string;
  link_href?: string;
};

/**
 * The destination page's own content, outside the long guide (destinations.page).
 * Every field is optional: the page leaves a section out until it is filled.
 */
export type DestinationPage = {
  /** How headings name the place: "the Serengeti" ("Why the Serengeti", "Your Serengeti…"). */
  short_name?: string;
  /** "The Serengeti in short": a few factual sentences. */
  in_short?: string;
  /** Who last reviewed the page, e.g. "Joseph, Emnel guide". */
  reviewed_by?: string;
  /** The "Why" cards (up to three). */
  highlights?: { title?: string; text?: string }[];
  ways?: DestinationWay[];
  guide_quote?: { quote?: string; name?: string; role?: string; image_url?: string };
  /** Destination slugs for "Pairs well with", in order. Empty: the ones the guide links to. */
  pairs_with?: string[];
  /** Hubs: one line under the buttons ("Planned in Arusha by the team that guides you."). */
  trust_line?: string;
  /** Hubs: the hub keys for "Pair it with", in order. Empty: every other hub. */
  pair_hubs?: string[];
  /** Kilimanjaro routes. */
  route?: RouteFacts;
};

export type Country = {
  id: string;
  name: string;
  slug: string;
  hero_image_url?: string;
  intro_text?: string;
  best_months?: string[];
  visa_info?: string;
  health_info?: string;
  currency?: string;
  capital?: string;
  phase?: string;
  status?: string;
  is_featured?: boolean;
  seo_title?: string;
  meta_title?: string;
  meta_description?: string;
  og_image_url?: string;
};

export type Lodge = {
  id: string;
  name: string;
  slug: string;
  destination_id?: string | null;
  destinations?: { name: string; slug: string } | null;
  accommodation_level: string; // comfort tier — see $lib/tiers (essential|classic|luxury|ultra_luxury; legacy-tolerant)
  lodge_type: 'tented_camp' | 'lodge' | 'hotel' | 'mobile_camp' | 'treehouse';
  description?: string;
  why_we_recommend?: string;
  hero_image_url?: string;
  image_url?: string;
  price_per_night_from?: number | null;
  currency?: string;
  best_for?: string[];
  romantic_rating?: number | null;
  family_rating?: number | null;
  website_url?: string;
  status?: string;
  is_featured?: boolean;
  seo_title?: string;
  meta_title?: string;
  meta_description?: string;
  /** The property's photo gallery, embedded by the detail endpoint. */
  lodge_images?: LodgeImage[];

  // ── The property model, as ported in 2026-08-27-lodge-property-detail.sql ──
  // Every one of these is optional: the columns are new and mostly unpopulated,
  // so anything reading them must treat absence as the normal case and hide the
  // surrounding section rather than render an empty shell.
  short_description?: string | null;

  // Where it is
  country?: string | null;
  region?: string | null;
  park_area?: string | null;
  settings?: string[];
  recommended_nights?: number | null;
  best_months?: string[];

  // Further imagery
  mobile_hero_image_url?: string | null;
  social_image_url?: string | null;

  // Getting there
  google_maps_url?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  nearest_airport?: string | null;
  transfer_time?: string | null;
  distance_airstrip?: string | null;
  distance_park_gate?: string | null;
  road_accessibility?: string | null;
  fly_in_available?: boolean | null;
  transfer_available?: boolean | null;

  // Who it suits
  children_allowed?: boolean | null;
  minimum_child_age?: number | null;
  family_friendly?: boolean | null;
  honeymoon_friendly?: boolean | null;
  accessibility?: string | null;
  wheelchair_accessible?: boolean | null;

  // Practicalities
  electricity_availability?: string | null;
  wifi_availability?: string | null;
  mobile_networks?: string[];
  arrival_instructions?: string | null;
  traveler_notes?: string | null;

  // Publishing
  show_rates_publicly?: boolean | null;
  /** False takes the property page out of the index — see the robots meta tag. */
  indexable?: boolean | null;

  // Child collections, embedded by the detail endpoint's select.
  lodge_highlights?: LodgeHighlight[];
  lodge_rooms?: LodgeRoom[];
  lodge_seasonal_rates?: LodgeSeasonalRate[];
  lodge_inclusions?: LodgeInclusion[];
};

export type Activity = {
  id: string;
  name: string;
  slug: string;
  destination_id?: string | null;
  destinations?: { name: string; slug: string } | null;
  location_label?: string | null;
  category: 'wildlife' | 'adventure' | 'cultural' | 'water' | 'trekking' | 'relaxation';
  difficulty?: 'easy' | 'moderate' | 'challenging' | 'strenuous' | null;
  description?: string;
  why_we_recommend?: string;
  highlights?: string[];
  hero_image_url?: string;
  image_url?: string;
  duration_label?: string | null;
  price_from?: number | null;
  currency?: string;
  price_unit?: string | null;
  badge?: string | null;
  best_season?: string[];
  status?: string;
  is_featured?: boolean;
  seo_title?: string;
  meta_title?: string;
  meta_description?: string;
};

export type TripPoint = {
  id: string;
  name: string;
  slug: string;
  destination_id?: string | null;
  destinations?: { name: string; slug: string } | null;
  role: 'start' | 'end' | 'both';
  gateway_type: 'airport' | 'city' | 'hotel' | 'border' | 'station';
  airport_code?: string | null;
  description?: string;
  transfer_info?: string;
  hero_image_url?: string;
  image_url?: string;
  status?: string;
  is_featured?: boolean;
  sort_order?: number | null;
  seo_title?: string;
  meta_title?: string;
  meta_description?: string;
};

export type SafetyTopic = {
  id: string;
  title: string;
  slug: string;
  category: 'general' | 'health' | 'security' | 'wildlife' | 'practical';
  icon?: string | null;
  summary?: string;
  content?: string;
  image_url?: string;
  status?: string;
  is_featured?: boolean;
  sort_order?: number | null;
  seo_title?: string;
  meta_title?: string;
  meta_description?: string;
};

export type TravelStyle = {
  id: string;
  name: string;
  slug: string;
  emotional_promise?: string;
  description?: string;
  desires?: string[];
  concerns?: string[];
  persona?: string | null;
  /** The safari-style card (tour category) this style is written for; see $lib/styleLinks. */
  category_id?: string | null;
  hero_image_url?: string;
  image_url?: string;
  status?: string;
  is_featured?: boolean;
  sort_order?: number | null;
  seo_title?: string;
  meta_title?: string;
  meta_description?: string;
  /**
   * Ordered editorial content blocks — the same shape market_pages.sections uses
   * and drawn by the same ContentBlocks renderer. Loose by design: the block
   * vocabulary grows without a migration and unknown types are skipped.
   */
  sections?: Record<string, unknown>[];
  updated_at?: string;
};

export type ComparisonDimension = { label: string; a: string; b: string };
export type ComparisonFaq = { q: string; a: string };

export type Comparison = {
  id: string;
  title: string;
  slug: string;
  eyebrow?: string;
  intro?: string;
  a_name: string;
  a_image_url?: string | null;
  b_name: string;
  b_image_url?: string | null;
  dimensions?: ComparisonDimension[];
  verdict?: string;
  cta_label?: string | null;
  cta_href?: string | null;
  faqs?: ComparisonFaq[];
  status?: string;
  is_featured?: boolean;
  sort_order?: number | null;
  seo_title?: string;
  meta_title?: string;
  meta_description?: string;
};

export type BlogPost = {
  id: string;
  title: string;
  slug: string;
  excerpt?: string;
  content?: string;
  featured_image_url?: string;
  meta_title?: string;
  meta_description?: string;
  og_image_url?: string;
  published_at?: string;
  status?: string;
  author_name?: string;
};

/** A CMS-managed SEO override for one canonical public route. */
export type PageSeo = {
  id: string;
  path: string;
  title?: string | null;
  meta_description?: string | null;
  og_title?: string | null;
  og_description?: string | null;
  og_image_url?: string | null;
  canonical_url?: string | null;
  robots?: string | null;
  structured_data?: Record<string, unknown> | unknown[] | null;
  is_active?: boolean;
  created_at?: string;
  updated_at?: string;
};

/**
 * An evergreen Safari Essentials guide (/safari-essentials/[slug]).
 *
 * Distinct from BlogPost: these are rewritten in place rather than superseded,
 * ordered editorially by sort_order rather than by date, and scoped by `country`
 * so a Kenya hub needs no schema change.
 */
export type SafariEssential = {
  id: string;
  title: string;
  slug: string;
  summary?: string;
  content?: string;
  hero_image_url?: string;
  topic?: string;
  country?: string;
  meta_title?: string;
  meta_description?: string;
  og_image_url?: string;
  noindex?: boolean;
  status?: string;
  sort_order?: number;
  updated_at?: string;
  created_at?: string;
};

export type GalleryItem = {
  id: string;
  title?: string | null;
  image_url: string;
  image_url_thumbnail?: string | null;
  alt_text?: string | null;
  caption?: string | null;
  /** What the photograph is of — see $lib/galleryCategories.ts. */
  category?: string | null;
  travel_month?: string | null;
  guest_quote?: string | null;
  destination_id?: string | null;
  destinations?: { id?: string; name?: string; slug?: string } | null;
  tour_id?: string | null;
  tours?: { id?: string; title?: string; slug?: string } | null;
  media_type?: 'document' | 'image' | 'video';
  status?: 'draft' | 'published' | 'archived';
  sort_order?: number;
  created_at?: string;
  updated_at?: string;
};

export type Testimonial = {
  id: string;
  client_name: string;
  client_country?: string;
  client_image_url?: string;
  rating?: number;
  message: string;
  tour_id?: string | null;
  tours?: { id: string; slug: string; title: string } | null;
  status?: 'draft' | 'published' | 'archived';
  is_featured?: boolean;
  sort_order?: number;
  /** Set by the API when the review is shown translated (the source language, "en"). */
  translated_from?: string;
};

// Named travel specialists (SRS v2.0 §5 trust / type 25) — the human face of the
// brand on tour pages and after enquiry. Loaded from the `specialists` API entity.
export type Specialist = {
  id?: string;
  name: string;
  role: string;
  photo_url?: string | null;
  blurb?: string | null;
  whatsapp_number?: string | null;
  status?: string;
  is_featured?: boolean;
  sort_order?: number;
  /** Legacy static field — kept so templates reading `photo` still type-check. */
  photo?: string;
};

/** A published page the admin link picker can insert (GET /internal-links/search). */
export type InternalLinkTarget = {
  type: import('$lib/linkAssist').LinkType;
  id: string;
  title: string;
  path: string;
  /** Visitor-facing name of the content type, e.g. "Destination". */
  label: string;
};

/** Where a link's stored reference points now (GET /internal-links/resolve). */
export type ResolvedLinkRef = {
  type: import('$lib/linkAssist').LinkType;
  id: string;
  title: string | null;
  path: string | null;
  state: 'published' | 'draft' | 'archived' | 'deleted' | 'missing';
};

export type LinkHealthIssue = {
  kind: 'broken' | 'unpublished' | 'moved' | 'duplicate' | 'self' | 'generic';
  message: string;
  href: string;
  text: string;
  tour: { id: string; title: string; slug: string };
  day: { id: string; number: number; title: string } | null;
  fixHref?: string;
};

export type LinkHealthReport = {
  checked: { tours: number; days: number; links: number };
  issues: LinkHealthIssue[];
};

/** What an FAQ can be attached to — table names, as the API filters on them. */
export type FaqEntityType = 'destinations' | 'tours' | 'tour_categories' | 'lodges' | 'travel_styles';

export type FAQ = {
  id: string;
  question: string;
  answer: string;
  category?: string | null;
  destination_id?: string | null;
  destinations?: { name: string; slug: string } | null;
  /** Null pair = a general question, shown wherever a page has room for it. */
  entity_type?: FaqEntityType | null;
  entity_id?: string | null;
  /** Resolved by the API on list reads, for the admin. */
  entity?: { id: string; label: string; slug: string | null; type: FaqEntityType } | null;
  status?: string;
  sort_order?: number;
};

export type AiChatResponse = {
  conversationId: string;
  reply: string;
  tourMatches: Array<Record<string, unknown>>;
};

// Emnel AI Safari Advisor — streamed chat (v2).
export type AdvisorRecommendation = {
  tour_id: string;
  title: string;
  slug: string;
  destination: string | null;
  duration_days: number | null;
  price_from: number | null;
  currency: string;
  availability_note: string;
  score: number; // internal — not shown to the visitor
  confidence_label: string; // user-facing qualitative label
  reasons: string[];
  limitations: string[];
  cta: string;
};

export type AdvisorAction = { type: string; label: string; url?: string };

export type AdvisorMeta = { conversation_id: string; language: string; route: string; degraded: boolean };

export type AdvisorDonePayload = {
  conversation_id: string;
  reply: string;
  language: string;
  lead_context?: Record<string, unknown>;
  recommendations: AdvisorRecommendation[];
  suggested_actions: AdvisorAction[];
  handoff_required: boolean;
  usage?: Record<string, unknown>;
};

export type AdvisorPageContext = {
  path?: string;
  tour_id?: string;
  tour_slug?: string;
  destination_id?: string;
  departure_id?: string;
};

// ── Market landing pages (`market_pages`) ────────────────────────────────────
// A template engine for Google Ads market pages ("Tanzania Safari from Dubai").
// ONE public route — /safaris/[slug] — renders N pages from the database, so
// marketing can launch a new market from the admin with no code deploy.
//
// `sections` is an ORDERED array of blocks. Every block carries a `type`, and
// each field is optional because the admin saves partial blocks while editing:
// the renderer draws only what is actually populated and skips a type it does
// not know, so an older frontend never breaks on a newer block.

export type MarketPageRelevanceBlock = {
  type: 'relevance';
  title?: string;
  intro?: string;
  items?: Array<{ label?: string; value?: string }>;
};

export type MarketPageBenefitsBlock = {
  type: 'benefits';
  title?: string;
  items?: Array<{ title?: string; body?: string }>;
};

/**
 * Per-package presentation overrides an admin typed in for ONE tour on ONE
 * market page. Every field is optional and blank means "fall back to the tour's
 * own data, or render nothing" — never a placeholder.
 */
export type MarketPackageOverride = {
  /** Card kicker, e.g. "Short Escape" / "Wildlife Focus" / "Signature". */
  kicker?: string;
  /** Route stops, e.g. ["Tarangire","Ngorongoro","Lake Manyara","Zanzibar"]. */
  route_stops?: string[];
  safari_nights?: number;
  zanzibar_nights?: number;
  /** Written "Best for" line; overrides the persona_tags-derived one. */
  best_for?: string;
  /** Card image override; falls back to the tour's own image. */
  image_url?: string;
  cta_label?: string;
  cta_href?: string;
  /** Real per-person prices the admin typed: '2'…'7' → price. */
  pax_pricing?: Record<string, number>;
};

/** Real tours, referenced by id — never invented cards. */
export type MarketPagePackagesBlock = {
  type: 'packages';
  eyebrow?: string;
  title?: string;
  intro?: string;
  tour_ids?: string[];
  /** One of `tour_ids` — rendered with the flagship treatment. */
  flagship_tour_id?: string;
  /**
   * OPTIONAL real per-person prices an admin typed in, keyed
   * `tour id → party size ('2'…'7') → price`. Absent (or blank) means the card
   * shows the tour's own `price_from` — an example price is never invented here.
   */
  pax_pricing?: Record<string, Record<string, number>>;
  /**
   * Per-card presentation overrides, keyed by TOUR ID. Each field wins over
   * exactly one piece of the tour's own data and changes nothing else.
   */
  overrides?: Record<string, MarketPackageOverride>;
};

export type MarketPageComparisonBlock = {
  type: 'comparison';
  title?: string;
  /** Every header cell, INCLUDING the leading row-label column. */
  columns?: string[];
  rows?: Array<{ label?: string; cells?: string[] }>;
  /**
   * With no explicit `rows`, the table is derived from these tours (falling back
   * to the page's featured tours): one column per tour, one row per field that
   * at least one of them actually stores.
   */
  tour_ids?: string[];
};

/** Short reassurance line-up under the hero — labels only, no invented figures. */
export type MarketPageTrustBlock = {
  type: 'trust';
  items?: Array<{ label?: string }>;
};

export type MarketPageNumberedBlock = {
  type: 'numbered';
  eyebrow?: string;
  title?: string;
  items?: Array<{ title?: string; body?: string }>;
  /** Preferred column count for the grid (the component clamps it). */
  columns?: number;
};

/** A route/circuit told as an ordered list of stops, plus optional side notes. */
export type MarketPageRouteBlock = {
  type: 'route';
  eyebrow?: string;
  title?: string;
  intro?: string;
  stops?: string[];
  notes?: Array<{ title?: string; body?: string }>;
};

/** Comfort tiers described in the admin's own words (not derived from tours). */
export type MarketPageTiersBlock = {
  type: 'tiers';
  eyebrow?: string;
  title?: string;
  intro?: string;
  tiers?: Array<{ label?: string; title?: string; body?: string; image_url?: string }>;
};

export type MarketPagePanelsBlock = {
  type: 'panels';
  eyebrow?: string;
  title?: string;
  panels?: Array<{ title?: string; items?: string[]; image_url?: string }>;
};

export type MarketPageImageGridBlock = {
  type: 'imagegrid';
  eyebrow?: string;
  title?: string;
  images?: Array<{ image_url?: string; caption?: string }>;
};

export type MarketPageStepsBlock = {
  type: 'steps';
  eyebrow?: string;
  title?: string;
  steps?: Array<{ title?: string; body?: string }>;
  cta_label?: string;
  cta_href?: string;
};

export type MarketPageSeasonBlock = {
  type: 'season';
  eyebrow?: string;
  title?: string;
  intro?: string;
  seasons?: Array<{ months?: string; label?: string; body?: string }>;
  note?: string;
};

export type MarketPageInclusionsBlock = {
  type: 'inclusions';
  title?: string;
  included?: string[];
  excluded?: string[];
};

export type MarketPageProseBlock = {
  type: 'prose';
  title?: string;
  /** Plain text or TipTap HTML — rendered through RichText. */
  body?: string;
};

export type MarketPageFaqBlock = {
  type: 'faq';
  title?: string;
  items?: Array<{ question?: string; answer?: string }>;
};

/** Pulls the site's real, published testimonials; hides itself when there are none. */
export type MarketPageReviewsBlock = {
  type: 'reviews';
  title?: string;
};

export type MarketPageCtaBlock = {
  type: 'cta';
  title?: string;
  subtitle?: string;
  label?: string;
  href?: string;
  points?: string[];
};

export type MarketPageBlock =
  | MarketPageRelevanceBlock
  | MarketPageBenefitsBlock
  | MarketPagePackagesBlock
  | MarketPageComparisonBlock
  | MarketPageInclusionsBlock
  | MarketPageProseBlock
  | MarketPageFaqBlock
  | MarketPageReviewsBlock
  | MarketPageCtaBlock
  | MarketPageTrustBlock
  | MarketPageNumberedBlock
  | MarketPageRouteBlock
  | MarketPageTiersBlock
  | MarketPagePanelsBlock
  | MarketPageImageGridBlock
  | MarketPageStepsBlock
  | MarketPageSeasonBlock;

export type MarketPageBlockType = MarketPageBlock['type'];

export type MarketPage = {
  id: string;
  /** e.g. 'tanzania-safari-from-dubai' → /safaris/tanzania-safari-from-dubai */
  slug: string;
  /** Admin list label, e.g. 'Dubai'. */
  name: string;
  /** 'AE' | 'GB' | 'US' … (nullable). */
  market_code?: string | null;
  hero_eyebrow?: string | null;
  hero_title?: string | null;
  hero_subtitle?: string | null;
  hero_image_url?: string | null;
  hero_cta_label?: string | null;
  hero_cta_href?: string | null;
  sections: MarketPageBlock[];
  featured_tour_ids: string[];
  meta_title?: string | null;
  meta_description?: string | null;
  og_image_url?: string | null;
  /** Defaults to TRUE in the database — a market page is hidden from search until marketing opts in. */
  noindex: boolean;
  status?: 'draft' | 'published' | 'archived';
  sort_order?: number;
  created_at?: string;
  updated_at?: string;
  deleted_at?: string | null;
  created_by?: string | null;
  updated_by?: string | null;
};
