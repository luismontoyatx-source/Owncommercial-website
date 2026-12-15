// Live benchmark rates from FRED (St. Louis Fed) public CSV downloads. No API key needed.
// 10-year Treasury (DGS10), SOFR, Bank Prime Loan Rate (DPRIME). Cached for an hour at the edge.
const SERIES = { ten: "DGS10", sofr: "SOFR", prime: "DPRIME" };
const FALLBACK = { ten: 4.92, sofr: 3.91, prime: 7.0 };

async function latest(id) {
  const since = new Date(Date.now() - 45 * 864e5).toISOString().slice(0, 10);
  const url = `https://fred.stlouisfed.org/graph/fredgraph.csv?id=${id}&cosd=${since}`;
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 8000);
  try {
    const r = await fetch(url, { signal: ctl.signal, headers: { "User-Agent": "OwnCommercial.ai rates" } });
    if (!r.ok) throw new Error("HTTP " + r.status);
    const lines = (await r.text()).trim().split(/\r?\n/).slice(1);
    for (let i = lines.length - 1; i >= 0; i--) {
      const [date, val] = lines[i].split(",");
      const v = parseFloat(val);
      if (isFinite(v) && v > 0 && v < 25) return { date, value: v };
    }
    throw new Error("no data");
  } finally { clearTimeout(timer); }
}

module.exports = async (req, res) => {
  const rates = {}, asOf = {};
  let ok = 0;
  await Promise.all(Object.entries(SERIES).map(async ([k, id]) => {
    try { const d = await latest(id); rates[k] = d.value; asOf[k] = d.date; ok++; }
    catch (e) { rates[k] = FALLBACK[k]; }
  }));
  res.setHeader("Cache-Control", ok ? "s-maxage=3600, stale-while-revalidate=21600" : "s-maxage=300");
  res.setHeader("Content-Type", "application/json");
  res.status(200).json({ rates, asOf, fallback: ok < 3, fetchedAt: new Date().toISOString() });
};
