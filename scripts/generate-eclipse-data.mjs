#!/usr/bin/env node

import { writeFile } from 'node:fs/promises';

const CATALOG_URL = 'https://eclipse.gsfc.nasa.gov/SEcat5/SE2001-2100.html';
const ELEMENTS_URL = 'https://eclipse.gsfc.nasa.gov/JSEX/SE2001.js';
const PATH_INDEX_URL = 'https://eclipse.gsfc.nasa.gov/SEpath/SEpath.html';
const DEFAULT_FROM = '2026-08-09';
const DEFAULT_COUNT = 50;
const DEFAULT_OUTPUT = 'assets/data/solar-eclipses.v1.js';
const MONTHS = new Map([
  ['Jan', '01'], ['Feb', '02'], ['Mar', '03'], ['Apr', '04'],
  ['May', '05'], ['Jun', '06'], ['Jul', '07'], ['Aug', '08'],
  ['Sep', '09'], ['Oct', '10'], ['Nov', '11'], ['Dec', '12']
]);
const TYPE_NAMES = {
  P: ['partial', 'Partiell solförmörkelse'],
  A: ['annular', 'Ringformig solförmörkelse'],
  T: ['total', 'Total solförmörkelse'],
  H: ['hybrid', 'Hybrid solförmörkelse']
};
const REGION_OVERRIDES = new Map([
  ['2026-08-12', 'Arktis, Grönland, Island och Spanien'],
  ['2027-02-06', 'Södra Stilla havet, Chile och Argentina'],
  ['2027-08-02', 'Nordafrika, Egypten och Arabiska halvön']
]);
const DEG = Math.PI / 180;

function parseArguments(argv) {
  const options = { from: DEFAULT_FROM, count: DEFAULT_COUNT, output: DEFAULT_OUTPUT };
  for (let index = 0; index < argv.length; index++) {
    const flag = argv[index];
    if (flag === '--from') options.from = argv[++index];
    else if (flag === '--count') options.count = Number(argv[++index]);
    else if (flag === '--output') options.output = argv[++index];
    else throw new Error(`Okänd parameter: ${flag}`);
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(options.from)) throw new Error(`Ogiltigt startdatum: ${options.from}`);
  if (!Number.isInteger(options.count) || options.count < 1) throw new Error(`Ogiltigt antal: ${options.count}`);
  return options;
}

function decodeHtml(value) {
  return value
    .replaceAll('&nbsp;', ' ')
    .replaceAll('&minus;', '−')
    .replaceAll('&deg;', '°')
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
    .replace(/&([a-z]+);/gi, (_, entity) => ({ amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" }[entity] || `&${entity};`));
}

function stripHtml(value) {
  return decodeHtml(value.replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').trim();
}

function signedCoordinate(token) {
  const match = token.match(/^(\d+)([NSEW])$/);
  if (!match) return null;
  const value = Number(match[1]);
  return /[SW]/.test(match[2]) ? -value : value;
}

function durationSeconds(token) {
  const match = token?.match(/^(\d{2})m(\d{2})s$/);
  return match ? Number(match[1]) * 60 + Number(match[2]) : 0;
}

function clockMinutes(token) {
  const [hour, minute, second] = token.split(':').map(Number);
  return hour * 60 + minute + second / 60;
}

function parseCatalog(source) {
  const rows = [];
  for (const line of source.split(/\r?\n/)) {
    if (!line.includes('5MCSEmap/2001-2100/')) continue;
    const text = stripHtml(line);
    const tokens = text.split(' ');
    if (tokens.length < 15) continue;
    const [catalogNumber, year, monthName, day, greatestTd, deltaT, , saros, classification, qle, gamma, magnitude, latitude, longitude, altitude] = tokens;
    if (!/^\d{5}$/.test(catalogNumber) || !MONTHS.has(monthName)) continue;
    const pathMatch = line.match(/href="([^"]*\/SEpath\/[^"?]+)"/i);
    const typeCode = classification[0];
    const [type, name] = TYPE_NAMES[typeCode] || [];
    if (!type) throw new Error(`Okänd förmörkelsetyp ${classification} för ${catalogNumber}`);
    const date = `${year}-${MONTHS.get(monthName)}-${day.padStart(2, '0')}`;
    const widthToken = tokens[15];
    const durationToken = tokens[16];
    const deltaTSeconds = Number(deltaT);
    rows.push({
      catalogNumber,
      date,
      type,
      name,
      classification,
      qle,
      saros: Number(saros),
      gamma: Number(gamma.replace('−', '-')),
      greatestTd,
      deltaT: deltaTSeconds,
      greatest: {
        minute: clockMinutes(greatestTd) - deltaTSeconds / 60,
        lat: signedCoordinate(latitude),
        lng: signedCoordinate(longitude),
        altitude: Number(altitude),
        magnitude: Number(magnitude),
        widthKm: widthToken && widthToken !== '-' ? Number(widthToken) : null,
        durationSec: durationSeconds(durationToken)
      },
      pathUrl: pathMatch ? new URL(pathMatch[1], CATALOG_URL).href : null,
      source: `https://eclipse.gsfc.nasa.gov/SEsearch/SEdata.php?Ecl=${date.replaceAll('-', '')}`
    });
  }
  return rows;
}

function parseElements(source) {
  const entries = new Map();
  const pattern = /\/\/\s*(\d{4})\s+(\d{1,2})\s+(\d{1,2})\s*\n([\s\S]*?)(?=\/\/\s*\d{4}\s+\d{1,2}\s+\d{1,2}|\)\s*\)\s*;?)/g;
  for (const match of source.matchAll(pattern)) {
    const date = `${match[1]}-${String(match[2]).padStart(2, '0')}-${String(match[3]).padStart(2, '0')}`;
    const values = [...match[4].matchAll(/[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?/gi)].map(item => Number(item[0]));
    if (values.length < 28) throw new Error(`Ofullständiga Besselska element för ${date}: ${values.length}`);
    entries.set(date, {
      jd: values[0],
      t0: values[1],
      tMin: values[2],
      tMax: values[3],
      deltaT: values[4],
      x: values.slice(6, 10),
      y: values.slice(10, 14),
      d: values.slice(14, 17),
      mu: values.slice(17, 20),
      l1: values.slice(20, 23),
      l2: values.slice(23, 26),
      tanF1: values[26],
      tanF2: values[27]
    });
  }
  return entries;
}

function parsePathIndex(source) {
  const paths = new Map();
  const pattern = /href="([^"]*\/SEpath\/[^"?]*\/SE(\d{4})([A-Z][a-z]{2})(\d{2})[ATH]path\.html)"/g;
  for (const match of source.matchAll(pattern)) {
    const month = MONTHS.get(match[3]);
    if (!month) continue;
    paths.set(`${match[2]}-${month}-${match[4]}`, new URL(match[1], PATH_INDEX_URL).href);
  }
  return paths;
}

function decimalCoordinate(degrees, minutes, hemisphere) {
  const value = Number(degrees) + Number(minutes) / 60;
  return /[SW]/.test(hemisphere) ? -value : value;
}

function parsePath(source) {
  const text = decodeHtml(source.replace(/<[^>]+>/g, ' '));
  const coordinatePattern = /(\d{2})\s+(\d{2}\.\d)([NS])\s+(\d{3})\s+(\d{2}\.\d)([EW])/g;
  const tailPattern = /\s+(\d\.\d{3})\s+\d+\s+(?:\d+|-)\s+(\d+|-)\s+(\d{2})m(\d{2}\.\d)s\s*$/;
  const rows = [];
  for (const line of text.split(/\r?\n/)) {
    const timeMatch = line.match(/^\s*(\d{2}):(\d{2})\s+/);
    if (!timeMatch) continue;
    const coordinates = [...line.matchAll(coordinatePattern)];
    const tail = line.match(tailPattern);
    if (!coordinates.length || !tail) continue;
    const center = coordinates.at(-1);
    const row = [
      Number(timeMatch[1]) * 60 + Number(timeMatch[2]),
      Number(decimalCoordinate(center[4], center[5], center[6]).toFixed(4)),
      Number(decimalCoordinate(center[1], center[2], center[3]).toFixed(4)),
      tail[2] === '-' ? null : Number(tail[2]),
      Number((Number(tail[3]) * 60 + Number(tail[4])).toFixed(1)),
      Number(tail[1])
    ];
    if (coordinates.length === 3) {
      const [north, south] = coordinates;
      row.push(
        Number(decimalCoordinate(north[4], north[5], north[6]).toFixed(4)),
        Number(decimalCoordinate(north[1], north[2], north[3]).toFixed(4)),
        Number(decimalCoordinate(south[4], south[5], south[6]).toFixed(4)),
        Number(decimalCoordinate(south[1], south[2], south[3]).toFixed(4))
      );
    }
    rows.push(row);
  }
  return rows;
}

function polynomial(coefficients, time) {
  let value = 0;
  for (let index = coefficients.length - 1; index >= 0; index--) value = value * time + coefficients[index];
  return value;
}

function clamp(value, minimum, maximum) {
  return Math.max(minimum, Math.min(maximum, value));
}

function wrapLongitude(value) {
  return ((value + 540) % 360) - 180;
}

function eclipseAtLocationAndTime(elements, lat, lng, time) {
  const latitude = lat * DEG;
  const geocentricLatitude = Math.atan(0.99664719 * Math.tan(latitude));
  const rhoSin = 0.99664719 * Math.sin(geocentricLatitude);
  const rhoCos = Math.cos(geocentricLatitude);
  const declination = polynomial(elements.d, time) * DEG;
  const hourAngle = polynomial(elements.mu, time) * DEG + lng * DEG - elements.deltaT / 13713.44;
  const sinD = Math.sin(declination);
  const cosD = Math.cos(declination);
  const sinH = Math.sin(hourAngle);
  const cosH = Math.cos(hourAngle);
  const xi = rhoCos * sinH;
  const eta = rhoSin * cosD - rhoCos * cosH * sinD;
  const zeta = rhoSin * sinD + rhoCos * cosH * cosD;
  const u = polynomial(elements.x, time) - xi;
  const v = polynomial(elements.y, time) - eta;
  const distance = Math.hypot(u, v);
  const l1 = polynomial(elements.l1, time) - zeta * elements.tanF1;
  const l2 = polynomial(elements.l2, time) - zeta * elements.tanF2;
  const denominator = l1 + l2;
  const moonSunRatio = (l1 - l2) / denominator;
  const normalizedDistance = 2 * distance / denominator;
  const magnitude = (1 + moonSunRatio - normalizedDistance) / 2;
  const altitude = Math.asin(sinD * Math.sin(latitude) + cosD * Math.cos(latitude) * cosH) / DEG;
  let coverage = 0;
  if (magnitude >= 1 || normalizedDistance <= Math.abs(1 - moonSunRatio) && moonSunRatio >= 1) {
    coverage = 1;
  } else if (magnitude > 0) {
    if (normalizedDistance <= Math.abs(1 - moonSunRatio)) {
      coverage = moonSunRatio * moonSunRatio;
    } else {
      const moonAngle = Math.acos(clamp((normalizedDistance ** 2 + moonSunRatio ** 2 - 1) / (2 * normalizedDistance * moonSunRatio), -1, 1));
      const sunAngle = Math.acos(clamp((normalizedDistance ** 2 + 1 - moonSunRatio ** 2) / (2 * normalizedDistance), -1, 1));
      const lens = 0.5 * Math.sqrt(Math.max(0,
        (-normalizedDistance + moonSunRatio + 1) *
        (normalizedDistance + moonSunRatio - 1) *
        (normalizedDistance - moonSunRatio + 1) *
        (normalizedDistance + moonSunRatio + 1)
      ));
      coverage = (moonSunRatio ** 2 * moonAngle + sunAngle - lens) / Math.PI;
    }
  }
  return { coverage: clamp(coverage, 0, 1), altitude };
}

function shadowPeakAtTime(elements, time) {
  let best = { coverage: 0, lat: 0, lng: 0 };
  for (let lat = -90; lat <= 90; lat += 4) {
    for (let lng = -180; lng < 180; lng += 4) {
      const circumstances = eclipseAtLocationAndTime(elements, lat, lng, time);
      if (circumstances.altitude >= -0.3 && circumstances.coverage > best.coverage) {
        best = { coverage: circumstances.coverage, lat, lng };
      }
    }
  }
  if (best.coverage <= 0) return best;
  const coarse = best;
  for (let lat = Math.max(-90, coarse.lat - 4); lat <= Math.min(90, coarse.lat + 4); lat += 0.5) {
    for (let lng = coarse.lng - 4; lng <= coarse.lng + 4; lng += 0.5) {
      const wrappedLng = wrapLongitude(lng);
      const circumstances = eclipseAtLocationAndTime(elements, lat, wrappedLng, time);
      if (circumstances.altitude >= -0.3 && circumstances.coverage > best.coverage) {
        best = { coverage: circumstances.coverage, lat, lng: wrappedLng };
      }
    }
  }
  return best;
}

function buildShadowPath(elements) {
  const rows = [];
  const stepHours = 2 / 60;
  for (let time = elements.tMin; time <= elements.tMax + 1e-6; time += stepHours) {
    const peak = shadowPeakAtTime(elements, time);
    if (peak.coverage < 0.001) continue;
    rows.push([
      Number(((elements.t0 + time - elements.deltaT / 3600) * 60).toFixed(4)),
      Number(peak.lng.toFixed(3)),
      Number(peak.lat.toFixed(3)),
      Number(peak.coverage.toFixed(4))
    ]);
  }
  if (rows.length < 2) throw new Error('Kunde inte beräkna ett globalt skuggspår');
  return rows;
}

function coordinateLabel(value, latitude) {
  const hemisphere = latitude ? (value < 0 ? 'S' : 'N') : (value < 0 ? 'V' : 'Ö');
  return `${Math.abs(value)}° ${hemisphere}`;
}

async function fetchText(url) {
  const response = await fetch(url, { headers: { 'User-Agent': 'Solglob eclipse data generator' } });
  if (!response.ok) throw new Error(`${response.status} ${response.statusText}: ${url}`);
  return response.text();
}

async function mapConcurrent(items, concurrency, task) {
  const results = new Array(items.length);
  let nextIndex = 0;
  async function worker() {
    while (nextIndex < items.length) {
      const index = nextIndex++;
      results[index] = await task(items[index], index);
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, items.length) }, worker));
  return results;
}

function validateEclipses(eclipses, expectedCount) {
  if (eclipses.length !== expectedCount) throw new Error(`Fel antal händelser: ${eclipses.length}`);
  const ids = new Set();
  for (let index = 0; index < eclipses.length; index++) {
    const eclipse = eclipses[index];
    if (ids.has(eclipse.id)) throw new Error(`Duplicerad händelse: ${eclipse.id}`);
    ids.add(eclipse.id);
    if (index && eclipse.date <= eclipses[index - 1].date) throw new Error(`Händelserna är inte strikt datumordnade vid ${eclipse.date}`);
    if (!Object.values(TYPE_NAMES).some(([type]) => type === eclipse.type)) throw new Error(`Ogiltig typ för ${eclipse.id}`);
    if (!eclipse.bessel || Object.values(eclipse.bessel).flat().some(value => typeof value === 'number' && !Number.isFinite(value))) {
      throw new Error(`Ogiltiga Besselska element för ${eclipse.id}`);
    }
    if (eclipse.shadowPath.length < 2 || eclipse.shadowPath.some((row, rowIndex) => rowIndex && row[0] <= eclipse.shadowPath[rowIndex - 1][0])) {
      throw new Error(`Ogiltigt skuggspår för ${eclipse.id}`);
    }
    if (/^[ATH]$/.test(eclipse.classification) && eclipse.path.length < 2) {
      throw new Error(`Centralbana saknas för ${eclipse.id}`);
    }
  }
}

async function main() {
  const options = parseArguments(process.argv.slice(2));
  const [catalogSource, elementsSource, pathIndexSource] = await Promise.all([
    fetchText(CATALOG_URL),
    fetchText(ELEMENTS_URL),
    fetchText(PATH_INDEX_URL)
  ]);
  const catalog = parseCatalog(catalogSource);
  const elementsByDate = parseElements(elementsSource);
  const pathsByDate = parsePathIndex(pathIndexSource);
  const selected = catalog.filter(eclipse => eclipse.date >= options.from).slice(0, options.count);
  if (selected.length !== options.count) throw new Error(`NASA-katalogen gav ${selected.length} av ${options.count} begärda händelser`);

  const eclipses = await mapConcurrent(selected, 6, async (catalogEntry, index) => {
    const bessel = elementsByDate.get(catalogEntry.date);
    if (!bessel) throw new Error(`Besselska element saknas för ${catalogEntry.date}`);
    const pathUrl = catalogEntry.pathUrl || pathsByDate.get(catalogEntry.date) || null;
    const path = pathUrl ? parsePath(await fetchText(pathUrl)) : [];
    if (pathUrl && path.length < 2 && /^[ATH]$/.test(catalogEntry.classification)) {
      throw new Error(`Centralbana kunde inte läsas för ${catalogEntry.date}`);
    }
    const shadowPath = buildShadowPath(bessel);
    const regions = REGION_OVERRIDES.get(catalogEntry.date) ||
      `Störst nära ${coordinateLabel(catalogEntry.greatest.lat, true)}, ${coordinateLabel(catalogEntry.greatest.lng, false)}`;
    const item = {
      id: `${catalogEntry.date}-${catalogEntry.type}`,
      catalogNumber: catalogEntry.catalogNumber,
      date: catalogEntry.date,
      type: catalogEntry.type,
      classification: catalogEntry.classification,
      name: catalogEntry.name,
      regions,
      saros: catalogEntry.saros,
      gamma: catalogEntry.gamma,
      greatest: catalogEntry.greatest,
      bessel,
      source: pathUrl || catalogEntry.source,
      path,
      shadowPath
    };
    process.stdout.write(`[${index + 1}/${selected.length}] ${item.date} ${item.type}\n`);
    return item;
  });
  validateEclipses(eclipses, options.count);

  const typeCounts = Object.fromEntries(Object.keys(TYPE_NAMES).map(code => [TYPE_NAMES[code][0], eclipses.filter(item => item.type === TYPE_NAMES[code][0]).length]));
  const content = [
    '// Eclipse predictions by Fred Espenak (NASA\'s GSFC).',
    '// Generated by scripts/generate-eclipse-data.mjs from the NASA catalog, JSEX Besselian elements and central path tables.',
    '// path rows: [UTC minute, center lng, center lat, width km, duration sec, magnitude, north lng, north lat, south lng, south lat].',
    '// shadowPath rows: [UTC minute, peak lng, peak lat, obscuration].',
    'window.SOLAR_ECLIPSES_SCHEMA = 3;',
    `window.SOLAR_ECLIPSES = ${JSON.stringify(eclipses)};`,
    ''
  ].join('\n');
  await writeFile(options.output, content, 'utf8');
  process.stdout.write(`${JSON.stringify({ output: options.output, count: eclipses.length, first: eclipses[0].date, last: eclipses.at(-1).date, types: typeCounts, bytes: Buffer.byteLength(content) })}\n`);
}

main().catch(error => {
  console.error(error.stack || error.message);
  process.exitCode = 1;
});
