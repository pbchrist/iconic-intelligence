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
const MAX_NEW_PER_STRIP = 3;      // per run, so one busy news day can't flood the strip
const MAX_AUTO_PER_STRIP = 14;    // newest auto items kept per strip
const MAX_AGE_DAYS = 120;         // auto items older than this drop off
const LOOKBACK = 'when:3d';
const MAX_FRESH_DAYS = 4;       // Google sometimes ignores when:, so check the date too

const VENDORS = [
  ['OpenAI', /\b(openai|chatgpt|gpt-\d|sora|codex)\b/i],
  ['Anthropic', /\b(anthropic|claude)\b/i],
  ['Google', /\b(antigravity|gemini cli|gemini|google cloud|google ai|bard|vertex ai|workspace)\b/i],
  ['Microsoft', /\b(copilot|azure|microsoft 365|outlook|teams|linkedin)\b/i],
  ['xAI', /\b(xai|grok)\b/i],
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
  rules: /\b(outages?|went down|goes down|is down|are down|down for (hours|users)|service disruption|disrupted|errors? for users|crash(ed|es)?|deprecat\w+|retir(e|es|ed|ing)\b|shut(s|ting)? down|pull(s|ed)? (the )?(model|access)|cuts? off access|revok\w+ access|bann?(ed|ing|s)|suspen(d|ds|ded|ding|sion)|locked out|account (ban|lock)\w*|data (leak|breach|exposure)|leak(ed|s)?|exposed|train(s|ing)? (ai |its models )?on (your|user|users'|customer|member)s?'? (data|chats|content)|privacy (change|policy)|terms of service change|export controls?)\b/i,
};

// Headlines that match the words but aren't news about the product.
const EXCLUDE = /\b(stock|shares|investors?|ipo|valuation|earnings call|how to|tips|best \w+ (for|to)|vs\.?|review|deal|coupon|discount|black friday|cyber monday|horoscope|quiz|podcast|webinar|opinion|op-ed|explained|what is|guide|rumou?r|could|might|may|plans and|pricing 20\d\d|habit|tricks?|hacks?|ways to|here's|heres|everything you need|avoid|workaround)\b|^(is|are|why|how|what|when|i|my|we)\b|\bi (stopped|tried|switched|used)\b|\?/i;

const QUERIES = {
  cost: [
    '(ChatGPT OR OpenAI OR Claude OR Anthropic OR Gemini OR Copilot OR Grok OR Cursor OR Perplexity) ("price increase" OR "price hike" OR "raises prices" OR "more expensive" OR "usage limits" OR "rate limits" OR "weekly limit" OR "pay-as-you-go" OR "usage-based")',
    '(OpenAI OR Anthropic OR xAI) ("losing money" OR "burned" OR "cash burn")',
  ],
  rules: [
    '(ChatGPT OR Claude OR Gemini OR Copilot OR Grok OR "Microsoft 365" OR AWS OR Azure OR "Google Cloud" OR Cloudflare) (outage OR "went down" OR "is down")',
    '(OpenAI OR Anthropic OR Gemini OR Copilot OR Grok) (deprecated OR retires OR "shut down" OR "cuts off access" OR "pulls model")',
    '(ChatGPT OR Claude OR Gemini OR Copilot OR Grok OR LinkedIn OR Meta) ("train on" OR "data exposed" OR "data leak" OR "privacy policy")',
    '(Antigravity OR Gemini OR ChatGPT OR Claude OR Grok OR Copilot OR Cursor) (banned OR suspended OR "locked out") accounts',
  ],
};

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

async function fetchQuery(q) {
  const url = `https://news.google.com/rss/search?q=${encodeURIComponent(`${q} ${LOOKBACK}`)}&hl=en-US&gl=US&ceid=US:en`;
  const res = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0 (compatible; iconic.onl news strip)' } });
  if (!res.ok) throw new Error(`${res.status} for ${q}`);
  return parseRss(await res.text());
}

async function main() {
  const data = JSON.parse(await readFile(FILE, 'utf8'));
  const now = new Date();
  const added = [];

  for (const strip of Object.keys(QUERIES)) {
    const found = [];
    for (const q of QUERIES[strip]) {
      try { found.push(...(await fetchQuery(q))); }
      catch (e) { console.warn(`query failed: ${e.message}`); }
    }
    found.sort((a, b) => new Date(b.pubDate) - new Date(a.pubDate));
    let n = 0;
    for (const f of found) {
      if (n >= MAX_NEW_PER_STRIP) break;
      const org = classify(strip, f.title);
      if (!org || !f.url) continue;
      const d = new Date(f.pubDate);
      if (isNaN(d) || now - d > MAX_FRESH_DAYS * 864e5) continue;
      // Same story from another outlet: skip.
      if (data.items.some((i) => i.sources?.some((s) => s.url === f.url) || similar(i.title, f.title))) continue;
      if (added.some((i) => similar(i.title, f.title))) continue;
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
