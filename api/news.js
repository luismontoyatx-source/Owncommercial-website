// Vercel serverless function: collects headlines from public RSS feeds.
// Returns title, source, date, short snippet and a link to the original article only.
const FEEDS = [
  { source: "Commercial Observer", cat: "commercial", url: "https://commercialobserver.com/feed/" },
  { source: "CRE Daily", cat: "commercial", url: "https://www.credaily.com/feed/" },
  { source: "GlobeSt", cat: "commercial", url: "https://www.globest.com/feed/" },
  { source: "Connect CRE", cat: "commercial", url: "https://www.connectcre.com/feed/" },
  { source: "The Real Deal", cat: "general", url: "https://therealdeal.com/feed/" },
  { source: "HousingWire", cat: "general", url: "https://www.housingwire.com/feed/" },
  { source: "Inman", cat: "general", url: "https://www.inman.com/feed/" }
];

const decode = s => String(s || "")
  .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
  .replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
  .replace(/&quot;/g, '"').replace(/&#0?39;|&apos;/g, "'").replace(/&#8217;/g, "'")
  .replace(/&#8216;/g, "'").replace(/&#8220;|&#8221;/g, '"').replace(/&#8211;|&#8212;/g, "-")
  .replace(/&nbsp;/g, " ");
const strip = s => decode(decode(s).replace(/<[^>]*>/g, " ")).replace(/\s+/g, " ").trim();
const tag = (block, name) => {
  const m = block.match(new RegExp("<" + name + "[^>]*>([\\s\\S]*?)</" + name + ">", "i"));
  return m ? m[1] : "";
};

function findImage(b) {
  const pats = [
    /<media:content[^>]+url=["']([^"']+)["'][^>]*>/i,
    /<media:thumbnail[^>]+url=["']([^"']+)["']/i,
    /<enclosure[^>]+url=["']([^"']+)["'][^>]*type=["']image[^"']*["']/i,
    /<enclosure[^>]+type=["']image[^"']*["'][^>]*url=["']([^"']+)["']/i,
    /<img[^>]+src=["']([^"']+)["']/i
  ];
  const src = decode(b);
  for (const p of pats) {
    const m = b.match(p) || src.match(p);
    if (m) {
      const u = decode(m[1]).trim();
      if (/^https:\/\//i.test(u) && !/(pixel|spacer|tracking|\.gif(\?|$)|1x1)/i.test(u)) return u;
    }
  }
  return "";
}

function parse(xml, feed) {
  const items = [];
  const blocks = xml.match(/<item[\s>][\s\S]*?<\/item>/gi) || xml.match(/<entry[\s>][\s\S]*?<\/entry>/gi) || [];
  for (const b of blocks.slice(0, 15)) {
    let link = strip(tag(b, "link"));
    if (!link) { const m = b.match(/<link[^>]*href="([^"]+)"/i); link = m ? m[1] : ""; }
    const title = strip(tag(b, "title"));
    const d = new Date(strip(tag(b, "pubDate")) || strip(tag(b, "published")) || strip(tag(b, "updated")));
    let snippet = strip(tag(b, "description") || tag(b, "summary"));
    if (snippet.length > 180) snippet = snippet.slice(0, 177).replace(/\s+\S*$/, "") + "...";
    if (!title || !/^https?:\/\//i.test(link) || isNaN(d)) continue;
    items.push({ title, link, date: d.toISOString(), snippet, image: findImage(b), source: feed.source, cat: feed.cat });
  }
  return items;
}

async function load(feed) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 6000);
  try {
    const r = await fetch(feed.url, { signal: ctrl.signal, headers: { "User-Agent": "OwnCommercialNews/1.0 (+https://owncommercial.ai)", Accept: "application/rss+xml, application/xml, text/xml" } });
    if (!r.ok) return [];
    return parse(await r.text(), feed);
  } catch (e) { return []; }
  finally { clearTimeout(t); }
}

module.exports = async (req, res) => {
  const results = await Promise.all(FEEDS.map(load));
  const now = Date.now();
  const items = results.flat()
    .filter(i => new Date(i.date).getTime() <= now + 86400000)
    .sort((a, b) => new Date(b.date) - new Date(a.date))
    .slice(0, 60);
  res.setHeader("Cache-Control", "s-maxage=1800, stale-while-revalidate=3600");
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.status(200).send(JSON.stringify({ updated: new Date().toISOString(), items }));
};
module.exports._parse = parse;
