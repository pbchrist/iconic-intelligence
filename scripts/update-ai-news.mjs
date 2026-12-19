#!/usr/bin/env node
// Polls Google News for new stories about rented AI and adds them to data/ai-news.json.
// Runs from .github/workflows/ai-news.yml every few hours. No dependencies (Node 20+).
//
// Two strips:
//   cost  - what rented AI really costs (price hikes, usage limits, pay-per-use, money burned)
//   rules - rented AI failing its customers (outages, models pulled, data exposed, terms changed)
//
// Curated items (curated: true) are never touched. Auto items keep the article's own headline,
// date and outlet, and link to the article. Old auto items age out so the strip stays current.

import { readFile, writeFile } from 'node:fs/promises';

const FILE = new URL('../data/ai-news.json', import.meta.url);
const DRY = process.argv.includes('--dry');
const MAX_NEW_PER_STRIP = 5;      // per run: up to one per big-four company plus one other, so no one story floods the strip
const MAX_AUTO_PER_STRIP = 20;    // newest auto items kept per strip
const MAX_AGE_DAYS = 120;         // auto items older than this drop off
const LOOKBACK = 'when:3d';
const MAX_FRESH_DAYS = 4;       // Google sometimes ignores when:, so check the date too

const VENDORS = [
  ['OpenAI', /\b(openai|chatgpt|gpt-?\d\S*|sora|codex)\b/i],
  ['Anthropic', /\b(anthropic|claude)\b/i],
  ['Google', /\b(antigravity|gemini cli|gemini|ai ultra|ai pro|google cloud|google ai|bard|vertex ai|workspace)\b/i],
  ['Microsoft', /\b(copilot|azure|microsoft 365|outlook|teams|linkedin)\b/i],
  ['xAI', /\b(xai|grok|grok bot)\b/i],
  ['Cursor', /\bcursor\b/i],
  ['Perplexity', /\bperplexity\b/i],
  ['Amazon', /\b(aws|amazon web services|bedrock)\b/i],
  ['Cloudflare', /\bcloudflare\b/i],
  ['Meta', /\bmeta ai\b/i],
  ['Mistral', /\bmistral\b/i],
  ['GitHub', /\bgithub\b/i],
];

const TRIGGERS = {
  cost: /\b(price (hike|increase|rise)s?|(raise[sd]?|hike[sd]?|increase[sd]?|doubles?|jacks? up)\b[^.]{0,40}\b(prices?|cost|fees?)|more expensive|price jump|pay[- ]as[- ]you[- ]go|usage[- ]based (billing|pricing)|pay[- ]per[- ]use|usage (limits?|caps?)|rate[- ]limit(s|ed|ing)?|weekly limits?|message limits?|throttl\w+|credits? (system|model)|burn(ed|s|ing)? \$?\d|losing money|loses? \$\d|subscription (price|cost)|cuts? (the )?free (tier|plan)|free tier)\b/i,
  rules: /\b(outages?|went down|goes down|is down|are down|down for (hours|users)|service disruption|disrupted|errors? for users|crash(ed|es)?|deprecat\w+ (model|models|api|gpt|claude|gemini|grok)\w*|(retir\w+|shut(s|ting)? down|kill(s|ed)?|sunset\w*) (the |its |older |legacy )?(model|models|gpt\S*|claude \S+|gemini \S+|grok \S+|api|access|plans?)|pull(s|ed)? (the )?(model|access)|cuts? off\b|breach(es|ed)?|revok\w+ access|bann?(ed|ing|s)|suspen(d|ds|ded|ding|sion)|locked out|account (ban|lock)\w*|data (leak|breach|exposure)|leak(ed|s)?|exposed|train(s|ing)? (ai |its models )?on (your|user|users'|customer|member)s?'? (data|chats|content)|privacy (change|policy)|terms of service change|export controls?)\b/i,
};

// Headlines that match the words but aren't news about the product.
const EXCLUDE = /\b(election|interference|influence operations?|propaganda|scam\w*|fraud\w*|state-backed|hackers?|malicious|misuse|abus\w+|criminals?|terroris\w+|hunger|strik(e|er|ers)|protest\w*|lawsuit filed by|suspended work|is down \d|down \d+ (pounds|percent|%)|tesla|stock|shares|investors?|ipo|valuation|earnings call|how to|tips|best \w+ (for|to)|vs\.?|review|deal|coupon|discount|black friday|cyber monday|horoscope|quiz|podcast|webinar|opinion|op-ed|explained|what is|guide|rumou?r|could|might|may|plans and|pricing 20\d\d|habit|tricks?|hacks?|ways to|here's|heres|everything you need|avoid|workaround)\b|^(is|are|why|how|what|when|i|my|we)\b|\bi (stopped|tried|switched|used)\b|\?/i;

// The big four, searched one by one every run (Patrick, 2026-12-19: "at the very least it should
// know the names of the 4 bigs ... and crawl based on that"). Each gets its own search per strip.
const BIG_FOUR = {
  OpenAI: '(OpenAI OR ChatGPT OR Codex OR Sora)',
  Anthropic: '(Anthropic OR Claude OR "Claude Code")',
  Google: '(Gemini OR Antigravity OR "Gemini CLI" OR "Google AI Ultra" OR "Google AI Pro")',
  xAI: '(xAI OR Grok OR "Grok Bot")',
};
const TERMS = {
  cost: '("price increase" OR "price hike" OR "raises prices" OR "more expensive" OR "usage limits" OR "rate limits" OR "weekly limit" OR "pay-as-you-go" OR "usage-based" OR "pay per use" OR throttled OR "losing money" OR "cash burn" OR "free tier")',
  rules: '(outage OR "went down" OR "is down" OR banned OR suspended OR "locked out" OR "shut down" OR retires OR deprecated OR "cuts off" OR "pulls" OR "data leak" OR exposed OR breach OR "train on" OR "privacy policy" OR "terms of service")',
};
// Others that still matter to the strips (clouds the big four run on, Copilot, Cursor).
const OTHERS = '(Copilot OR "Microsoft 365" OR Azure OR AWS OR "Google Cloud" OR Cloudflare OR Cursor OR Perplexity)';
const QUERIES = Object.fromEntries(Object.keys(TERMS).map((strip) => [strip, [
  ...Object.entries(BIG_FOUR).map(([vendor, names]) => ({ vendor, q: `${names} ${TERMS[strip]}` })),
  { vendor: 'Other', q: `${OTHERS} ${TERMS[strip]}` },
]]));

const MONTHS = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');

function decode(s) {
  return s
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'").replace(/&#(\d+);/g, (_, n) => String.fromCharCode(+n))
    .replace(/&amp;/g, '&').trim();
}

function tag(xml, name) {
  const m = xml.match(new RegExp(`<${name}[^>]*>([\\s\\S]*?)</${name}>`));
  return m ? decode(m[1]) : '';
}

export function parseRss(xml) {
  return [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].map(([, it]) => {
    const source = tag(it, 'source');
    let title = tag(it, 'title');
    // Google News appends " - Outlet" to every title.
    if (source && title.endsWith(` - ${source}`)) title = title.slice(0, -(source.length + 3));
    return { title: title.trim(), url: tag(it, 'link'), source, pubDate: tag(it, 'pubDate') };
  });
}

export function classify(strip, title) {
  if (EXCLUDE.test(title)) return null;
  if (!TRIGGERS[strip].test(title)) return null;
  const orgs = VENDORS.filter(([, re]) => re.test(title)).map(([n]) => n);
  if (!orgs.length) return null;
  return orgs.slice(0, 3).join(' · ');
}

const norm = (s) => s.toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
function similar(a, b) {
  const A = new Set(norm(a).split(' ').filter((w) => w.length > 3));
  const B = new Set(norm(b).split(' ').filter((w) => w.length > 3));
  if (!A.size || !B.size) return false;
  let n = 0; for (const w of A) if (B.has(w)) n++;
  return n / Math.min(A.size, B.size) >= 0.6;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function fetchQuery(q, retry = true) {
  await sleep(2500);
  const url = `https://news.google.com/rss/search?q=${encodeURIComponent(`${q} ${LOOKBACK}`)}&hl=en-US&gl=US&ceid=US:en`;
  const res = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0 (compatible; iconic.onl news strip)' } });
  if (res.status === 429 && retry) { await sleep(20000); return fetchQuery(q, false); }
  if (!res.ok) throw new Error(`${res.status} for ${q}`);
  return parseRss(await res.text());
}

async function main() {
  const data = JSON.parse(await readFile(FILE, 'utf8'));
  const now = new Date();
  const added = [];

  for (const strip of Object.keys(QUERIES)) {
    // One search per company; take the newest good story from each in turn, so every company gets a look-in.
    const lists = [];
    for (const { vendor, q } of QUERIES[strip]) {
      let got = [];
      try { got = await fetchQuery(q); }
      catch (e) { console.warn(`query failed (${vendor}): ${e.message}`); }
      got.sort((a, b) => new Date(b.pubDate) - new Date(a.pubDate));
      console.log(`[${strip}] ${vendor}: ${got.length} results`);
      lists.push(got);
    }
    const found = [];
    for (let r = 0; lists.some((l) => l.length > r); r++) for (const l of lists) if (l[r]) found.push(l[r]);
    let n = 0;
    for (const f of found) {
      if (n >= MAX_NEW_PER_STRIP) break;
      const org = classify(strip, f.title);
      if (!org || !f.url) continue;
      // English outlets only (the strip is read in English).
      if (/[^\x00-\x7F\u2018\u2019\u201C\u201D\u2013\u2014\u2026\u00E9]/.test(f.title + f.source)) continue;
      const d = new Date(f.pubDate);
      if (isNaN(d) || now - d > MAX_FRESH_DAYS * 864e5) continue;
      // Same story from another outlet: skip.
      if (data.items.some((i) => i.sources?.some((s) => s.url === f.url) || similar(i.title, f.title))) continue;
      if (added.some((i) => similar(i.title, f.title))) continue;
      // One story per company per strip each run, and not the same company + same kind of story
      // again within 5 days (five outlets covering one ChatGPT limit change is one story).
      const lead = org.split(' · ')[0];
      const kind = (f.title.match(TRIGGERS[strip]) || [''])[0].toLowerCase().split(' ')[0];
      if (added.some((i) => i.strip === strip && i.org.split(' · ')[0] === lead)) continue;
      const near = (i) => Math.abs(new Date(i.date) - d) < 5 * 864e5;
      if (data.items.some((i) => !i.curated && i.strip === strip && i.org.split(' · ')[0] === lead && near(i)
        && (i.title.match(TRIGGERS[strip]) || [''])[0].toLowerCase().split(' ')[0] === kind)) continue;
      const item = {
        strip,
        date: d.toISOString().slice(0, 10),
        when: `${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}, ${d.getUTCFullYear()}`,
        org,
        title: f.title,
        summary: '',
        sources: [{ name: f.source || 'News', url: f.url }],
        wide: false,
        curated: false,
        added: now.toISOString(),
      };
      data.items.push(item); added.push(item); n++;
    }
  }

  // Age out and cap auto items per strip; curated items stay.
  const cutoff = new Date(now - MAX_AGE_DAYS * 864e5).toISOString().slice(0, 10);
  for (const strip of Object.keys(QUERIES)) {
    const auto = data.items.filter((i) => !i.curated && i.strip === strip && i.date >= cutoff)
      .sort((a, b) => b.date.localeCompare(a.date)).slice(0, MAX_AUTO_PER_STRIP);
    data.items = data.items.filter((i) => i.curated || i.strip !== strip || auto.includes(i));
  }
  data.items.sort((a, b) => b.date.localeCompare(a.date));

  console.log(`added ${added.length}:`);
  for (const a of added) console.log(`  [${a.strip}] ${a.date} ${a.org} — ${a.title} (${a.sources[0].name})`);
  if (!added.length || DRY) return;
  data.updated = now.toISOString();
  await writeFile(FILE, JSON.stringify(data, null, 1) + '\n');
}

if (import.meta.url === `file://${process.argv[1]}`) main().catch((e) => { console.error(e); process.exit(1); });
