/* Country/region codes at the start of a category name, same rule as the
   Android/Windows app (lib/regions.dart). Many providers start category
   names with a country or language code, such as "FR| Sports" or
   "AR - News". The viewer picks the ones they want once, and the other
   countries' categories are hidden from Live TV. */
var Regions = (function () {
  // "FR| Sports", "|FR| Sports", "[FR] Sports", "FR: Sports", "FR - Sports".
  // The code is 2 or 3 letters, or a known country name.
  var PREFIX_RE = /^\s*[[(|▎┃]*\s*([A-Za-z]{2,3}|[A-Za-z]{4,12})\s*[\])|:▎┃-]/;

  // Words that start many category names but are not a country.
  var NOT_REGIONS = {
    VOD: 1, TV: 1, HD: 1, FHD: 1, UHD: 1, SD: 1, '4K': 1, '24/7': 1, PPV: 1, VIP: 1, NEW: 1, TOP: 1, THE: 1, ALL: 1,
    MOVIES: 1, MOVIE: 1, SERIES: 1, SPORT: 1, SPORTS: 1, NEWS: 1, KIDS: 1, MUSIC: 1, LIVE: 1, EVENTS: 1, EVENT: 1,
    CINEMA: 1, FILMS: 1, FILM: 1, DOCU: 1, RADIO: 1, OTHER: 1, OTHERS: 1, MIX: 1, BEST: 1, PREMIUM: 1, RELAX: 1
  };

  // Full names some providers use instead of a code.
  var REGION_NAMES = {
    ARABIC: 'AR', ARAB: 'AR', FRANCE: 'FR', FRENCH: 'FR', SPAIN: 'ES', ESPANA: 'ES',
    SPANISH: 'ES', GERMANY: 'DE', GERMAN: 'DE', DEUTSCH: 'DE', ITALY: 'IT', ITALIA: 'IT',
    TURKEY: 'TR', TURKIYE: 'TR', TURKISH: 'TR', MAROC: 'MA', MOROCCO: 'MA', ALGERIE: 'DZ',
    ALGERIA: 'DZ', TUNISIE: 'TN', TUNISIA: 'TN', EGYPT: 'EG', PORTUGAL: 'PT', BELGIUM: 'BE',
    BELGIQUE: 'BE', CANADA: 'CA', USA: 'US', ENGLAND: 'UK', BRITAIN: 'UK', NETHERLANDS: 'NL',
    HOLLAND: 'NL', POLAND: 'PL', ROMANIA: 'RO', SWEDEN: 'SE', AFRICA: 'AF', INDIA: 'IN',
    LATINO: 'LAT', LATIN: 'LAT', BRASIL: 'BR', BRAZIL: 'BR', KURDISH: 'KU', PERSIAN: 'IR'
  };

  /* Display names for the codes the picker shows most often. */
  var LABELS = {
    AR: 'Arabic', MA: 'Morocco', DZ: 'Algeria', TN: 'Tunisia', EG: 'Egypt', SA: 'Saudi Arabia',
    FR: 'France', BE: 'Belgium', CA: 'Canada', CH: 'Switzerland', ES: 'Spain', PT: 'Portugal',
    UK: 'United Kingdom', GB: 'United Kingdom', US: 'United States', IE: 'Ireland', DE: 'Germany',
    AT: 'Austria', IT: 'Italy', NL: 'Netherlands', TR: 'Turkey', PL: 'Poland', RO: 'Romania',
    SE: 'Sweden', NO: 'Norway', DK: 'Denmark', FI: 'Finland', GR: 'Greece', AL: 'Albania',
    IN: 'India', PK: 'Pakistan', IR: 'Iran', KU: 'Kurdish', AF: 'Africa', LAT: 'Latin America',
    BR: 'Brazil', MX: 'Mexico', RU: 'Russia'
  };

  /* The country or language code at the start of a category name, else null. */
  function categoryRegion(name) {
    var m = PREFIX_RE.exec(name || '');
    if (!m) return null;
    var word = m[1].toUpperCase();
    if (word.length >= 4) return REGION_NAMES[word] || null;
    if (NOT_REGIONS[word]) return null;
    return word;
  }

  /* The countries found in a list of category names, most categories first.
     Empty when too few categories start with a code for a choice to help. */
  function regionsIn(names) {
    var counts = {}, order = [], total = 0, found = 0;
    for (var i = 0; i < names.length; i++) {
      total++;
      var region = categoryRegion(names[i]);
      if (region) {
        if (!counts[region]) { counts[region] = 0; order.push(region); }
        counts[region]++; found++;
      }
    }
    if (order.length < 3 || found * 10 < total * 4) return [];
    order.sort(function (a, b) { return counts[b] - counts[a]; });
    var out = [];
    for (i = 0; i < order.length; i++) out.push({ code: order[i], count: counts[order[i]] });
    return out;
  }

  return { categoryRegion: categoryRegion, regionsIn: regionsIn, labels: LABELS };
})();
