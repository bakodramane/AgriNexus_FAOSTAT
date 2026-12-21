// External links of the FAOSTAT API section (Part C). Links only: nothing here is fetched by the app, and
// the section shows placeholders, never a real token, e-mail address, or username.
import type { Lang } from '@/i18n';

export const API_BASE_URL = 'https://faostatservices.fao.org/api/v1/';

/** The FAOSTAT API Developer Portal (query builder and API documentation), by interface language. */
export const DEVELOPER_PORTAL: Record<Lang, string> = {
  en: 'https://www.fao.org/faostat/en/#developer-portal',
  fr: 'https://www.fao.org/faostat/fr/#developer-portal',
};

/** The FAO statistical database Terms of Use (www.fao.org; read 21 December 2026 for en and fr). */
export const TERMS_OF_USE: Record<Lang, string> = {
  en: 'https://www.fao.org/contact-us/terms/db-terms-of-use/en/',
  fr: 'https://www.fao.org/contact-us/terms/db-terms-of-use/fr/',
};

/** Community libraries that FAO lists on the Developer Portal. They are community-driven projects. */
export const COMMUNITY_LIBRARIES = [
  { key: 'python', url: 'https://pypi.org/project/faostat/' },
  { key: 'r', url: 'https://cran.r-project.org/package=FAOSTAT' },
  { key: 'mcp', url: 'https://github.com/berba-q/faostat-mcp' },
] as const;

/** Italy (area 106), wheat (item 15), production (element 2510 as in the portal's example), 2022. */
export const SIGN_IN_EXAMPLE = [
  `curl -X POST ${API_BASE_URL}auth/login \\`,
  '  -H "Content-Type: application/x-www-form-urlencoded" \\',
  '  --data-urlencode "username=<YOUR_ACCOUNT_EMAIL>" \\',
  '  --data-urlencode "password=<YOUR_PASSWORD>"',
].join('\n');

export const DATA_EXAMPLE = [
  `curl "${API_BASE_URL}en/data/QCL?area=106&item=15&element=2510&year=2022" \\`,
  '  -H "Authorization: Bearer <YOUR_ACCESS_TOKEN>"',
].join('\n');
