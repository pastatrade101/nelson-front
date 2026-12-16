// The company as structured data: the TravelAgency + WebSite graph every public
// page carries. Search engines and AI assistants use it to tie the site, its
// tours and its reviews to one real business — name, address, phone and
// profiles that match the Google Business Profile.
//
// Contact details come from CMS settings (Admin › Settings), so a new phone
// number or address reaches the markup without a deploy. The facts below are
// the company's history, already published on the About page; they change
// rarely enough to live in code.

export const COMPANY_FACTS = {
  // As the founder gives it (task list 2.5, Nov 2026).
  legalName: 'Emnel Adventures',
  foundingDate: '2016',
  // Profiles the settings page has no field for.
  profiles: ['https://www.safaribookings.com/p6339'],
  // Where trips run: the two countries sold, and Zanzibar, named on its own
  // because travellers (and assistants) search for it on its own.
  areaServed: [
    { '@type': 'Country', name: 'Tanzania' },
    { '@type': 'AdministrativeArea', name: 'Zanzibar' },
    { '@type': 'Country', name: 'Kenya' }
  ],
  // The office as pinned on the Google Business Profile (Njiro, Arusha).
  geo: { latitude: -3.3924186, longitude: 36.7048594 },
  // Square brand mark: Google wants a logo of at least 112×112 that reads on
  // white. The navbar wordmark is white lettering, 106 px tall — it fails both.
  logoPath: '/emnel-icon.png',
  // Structured-data brief (Dec 2026), word for word.
  knowsAbout: [
    'Private safaris in Tanzania',
    'Tailor-made safaris',
    'Family safaris in Tanzania',
    'Great Migration safaris',
    'Kilimanjaro climbs',
    'Zanzibar'
  ],
  // The TALA tour operator licence (number from the flights brief), issued
  // under Tanzania's Ministry of Natural Resources and Tourism.
  talaLicence: '019092',
  membership: 'Tanzania Local Tour Operators Association (TLTO)',
  ministry: 'Ministry of Natural Resources and Tourism',
  ministryShort: 'MNRT'
} as const;

/**
 * The founder's guide profile, as chosen in Admin › Settings › Brand
 * (founder_guide_slug): his Person @id once that profile is published. Empty
 * when none is chosen or the value is not a guide address.
 */
export const founderSlugOf = (settings: Record<string, unknown>): string => {
  const value = settings.founder_guide_slug;
  const slug = typeof value === 'string' ? value.trim() : '';
  return /^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug) ? slug : '';
};

/** A published guide profile, as the root layout passes it. */
export type PublishedProfile = { slug: string; name: string };

type Settings = Record<string, unknown>;

const text = (settings: Settings, key: string) => {
  const value = settings[key];
  return typeof value === 'string' ? value.replace(/\s+/g, ' ').trim() : '';
};

const COUNTRY_CODES: Record<string, string> = { tanzania: 'TZ', kenya: 'KE', uganda: 'UG', rwanda: 'RW' };

/** An http(s) address without tracking parameters, or '' — profile links are often pasted from tagged URLs. */
export const cleanProfileUrl = (raw: string): string => {
  try {
    const url = new URL(raw.trim());
    if (!/^https?:$/.test(url.protocol)) return '';
    for (const key of [...url.searchParams.keys()]) {
      if (/^(utm_|fbclid$|gclid$|igshid$|srsltid$|_ga$)/i.test(key)) url.searchParams.delete(key);
    }
    return url.toString();
  } catch {
    return '';
  }
};

const DAYS: Record<string, string> = {
  mon: 'Monday', tue: 'Tuesday', wed: 'Wednesday', thu: 'Thursday', fri: 'Friday', sat: 'Saturday', sun: 'Sunday'
};
const DAY_ORDER = Object.keys(DAYS);

const clock = (hour: string, minute: string | undefined, meridiem: string) => {
  let h = Number(hour) % 12;
  if (meridiem.toLowerCase() === 'pm') h += 12;
  return `${String(h).padStart(2, '0')}:${minute ?? '00'}`;
};

/**
 * "Mon–Sat, 8am–6pm EAT" → an OpeningHoursSpecification. Anything it cannot
 * read with certainty is left out rather than guessed: wrong hours on a
 * knowledge panel are worse than none.
 */
export const parseBusinessHours = (value: string) => {
  const match = /^(mon|tue|wed|thu|fri|sat|sun)[a-z]*\s*[–—-]\s*(mon|tue|wed|thu|fri|sat|sun)[a-z]*\W+(\d{1,2})(?::(\d{2}))?\s*(am|pm)\s*[–—-]\s*(\d{1,2})(?::(\d{2}))?\s*(am|pm)/i.exec(value.trim());
  if (!match) return null;
  const [, fromDay, toDay, oh, om, omer, ch, cm, cmer] = match;
  const start = DAY_ORDER.indexOf(fromDay.toLowerCase());
  const end = DAY_ORDER.indexOf(toDay.toLowerCase());
  if (start === -1 || end === -1 || end < start) return null;
  return {
    '@type': 'OpeningHoursSpecification',
    dayOfWeek: DAY_ORDER.slice(start, end + 1).map((d) => DAYS[d]),
    opens: clock(oh, om, omer),
    closes: clock(ch, cm, cmer)
  };
};

/**
 * The TravelAgency + WebSite graph for every public page, with the ministry
 * that recognises the TALA licence (#mnrt). The founder is named from the
 * founder_name setting; `founder` is his guide profile when it is published
 * (else null), and the founder is then that Person by @id, the same @id the
 * profile and /about use.
 */
export const organizationGraph = ({
  origin,
  settings,
  branding,
  founder = null
}: {
  origin: string;
  settings: Settings;
  branding: { company_name?: string | null; site_name?: string | null; tagline?: string | null; logo_url?: string | null };
  founder?: PublishedProfile | null;
}) => {
  const home = `${origin}/`;
  const orgId = `${home}#organization`;
  const founderName = text(settings, 'founder_name');
  const mnrtId = `${home}#mnrt`;
  // The site's own default description (CMS › Settings › SEO); nothing when empty.
  const description = text(settings, 'default_meta_description');
  const name = text(settings, 'company_name') || (branding.company_name ?? '').trim() || 'Emnel Adventures';
  // Settings' site name, not the Branding record's (which said "Emnel Adventures Africa").
  const siteName = text(settings, 'site_name');
  const phone = text(settings, 'contact_phone');
  const email = text(settings, 'contact_email');
  const street = text(settings, 'office_address');
  const city = text(settings, 'city');
  const country = text(settings, 'country');
  const map = cleanProfileUrl(text(settings, 'google_maps_url'));
  const hours = parseBusinessHours(text(settings, 'business_hours'));
  const logoUrl = text(settings, 'logo_url') || COMPANY_FACTS.logoPath;
  const absolute = (url: string) => (/^https?:\/\//i.test(url) ? url : `${origin}${url.startsWith('/') ? '' : '/'}${url}`);

  const sameAs = [
    ...['facebook_url', 'instagram_url', 'youtube_url', 'tiktok_url', 'linkedin_url', 'tripadvisor_url'].map((key) =>
      cleanProfileUrl(text(settings, key))
    ),
    ...COMPANY_FACTS.profiles
  ].filter((url, i, all) => url && all.indexOf(url) === i);

  const organization: Record<string, unknown> = {
    '@id': orgId,
    '@type': 'TravelAgency',
    name,
    legalName: COMPANY_FACTS.legalName,
    url: home,
    logo: { '@type': 'ImageObject', url: absolute(logoUrl) },
    image: absolute(logoUrl),
    ...(branding.tagline?.trim() ? { slogan: branding.tagline.trim() } : {}),
    ...(phone ? { telephone: phone } : {}),
    ...(email ? { email } : {}),
    ...(street || city || country
      ? {
          address: {
            '@type': 'PostalAddress',
            ...(street ? { streetAddress: street } : {}),
            ...(city ? { addressLocality: city, addressRegion: city } : {}),
            ...(country ? { addressCountry: COUNTRY_CODES[country.toLowerCase()] ?? country } : {})
          }
        }
      : {}),
    geo: { '@type': 'GeoCoordinates', ...COMPANY_FACTS.geo },
    ...(map ? { hasMap: map } : {}),
    ...(hours ? { openingHoursSpecification: [hours] } : {}),
    ...(phone || email
      ? {
          contactPoint: [
            {
              '@type': 'ContactPoint',
              contactType: 'reservations',
              ...(phone ? { telephone: phone } : {}),
              ...(email ? { email } : {}),
              availableLanguage: ['English', 'Swahili']
            }
          ]
        }
      : {}),
    foundingDate: COMPANY_FACTS.foundingDate,
    // The founder's name from Admin › Settings › Brand; by @id once his guide profile is published.
    ...(founder?.slug
      ? {
          founder: {
            '@type': 'Person',
            '@id': `${origin}/our-guides/${founder.slug}#person`,
            ...(founder.name || founderName ? { name: founder.name || founderName } : {}),
            url: `${origin}/our-guides/${founder.slug}`
          }
        }
      : founderName
        ? { founder: { '@type': 'Person', name: founderName } }
        : {}),
    ...(description ? { description } : {}),
    knowsAbout: [...COMPANY_FACTS.knowsAbout],
    hasCredential: {
      '@type': 'EducationalOccupationalCredential',
      credentialCategory: 'Tour operator licence',
      name: 'TALA tour operator licence',
      identifier: { '@type': 'PropertyValue', propertyID: 'TALA licence', value: COMPANY_FACTS.talaLicence },
      recognizedBy: { '@id': mnrtId }
    },
    memberOf: { '@type': 'Organization', name: COMPANY_FACTS.membership },
    areaServed: COMPANY_FACTS.areaServed,
    ...(sameAs.length ? { sameAs } : {})
  };

  // The ministry, once, for every credential that names it (the company's
  // licence here; guides' licences on their profiles). Its website address is
  // left out until it is confirmed (structured-data brief).
  const ministry = {
    '@id': mnrtId,
    '@type': 'GovernmentOrganization',
    name: COMPANY_FACTS.ministry,
    alternateName: COMPANY_FACTS.ministryShort,
    address: { '@type': 'PostalAddress', addressCountry: 'TZ' }
  };

  const website = {
    '@id': `${home}#website`,
    '@type': 'WebSite',
    // One name for the business everywhere. A different site name set in
    // Settings is kept as an alternate, not a second identity.
    name,
    ...(siteName && siteName !== name ? { alternateName: siteName } : {}),
    url: home,
    publisher: { '@id': orgId },
    inLanguage: 'en-GB'
  };

  return { '@graph': [organization, website, ministry] };
};
