// Hisse Takip — Cloudflare Worker
// /api/altin : Altınkaynak'ın herkese açık altın servisinden (https://www.altinkaynak.com/Araclar/Servisler)
//              gram altın, çeyrek, 22 ayar hurda (TL) ve ons (USD) fiyatlarını döndürür. 60 sn önbellekli.
// /api/hisseler : bilançodan gelen sonuçlar + Google E-Tablolar (GOOGLEFINANCE) fiyatıyla yeniden hesaplanan F/K, PD/DD, hedef, potansiyel. 60 sn önbellekli.
// Diğer tüm adresler: site/ klasöründeki statik dosyalar.

import { fiyatlarCsv, yenidenHesapla } from "./hesap.js";

const KAYNAK = "https://static.altinkaynak.com/public/Gold";
const SECILI = [
  { kod: "GA", ad: "Gram altın" },
  { kod: "C", ad: "Çeyrek altın" },
  { kod: "B_T", ad: "22 ayar hurda" },
  { kod: "XAUUSD", ad: "Ons altın" },
];

// "6.013" → 6013, "63,06" → 63.06
const sayi = (s) => {
  const v = parseFloat(String(s ?? "").replace(/\./g, "").replace(",", "."));
  return Number.isFinite(v) ? v : null;
};

const json = (obj, status = 200, extra = {}) =>
  new Response(JSON.stringify(obj), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", ...extra },
  });

async function altin(req, ctx) {
  const cache = caches.default;
  const key = new Request(new URL("/api/altin", req.url).toString());
  const hit = await cache.match(key);
  if (hit) return hit;
  let up;
  try {
    up = await fetch(KAYNAK, { headers: { accept: "application/json" }, signal: AbortSignal.timeout(3000) });  // kaynak takılırsa sayfa beklemesin; site son bilinen fiyatı gösterir
  } catch (e) {
    return json({ hata: "Altınkaynak'a ulaşılamadı" }, 502);
  }
  if (!up.ok) return json({ hata: `Altınkaynak yanıtı ${up.status}` }, 502);
  const liste = await up.json();
  const kalemler = SECILI.map(({ kod, ad }) => {
    const x = liste.find((i) => i.Kod === kod);
    return x
      ? { kod, ad, alis: sayi(x.Alis), satis: sayi(x.Satis), degisim: x.Change ?? null, guncelleme: x.GuncellenmeZamani }
      : { kod, ad, alis: null, satis: null, degisim: null, guncelleme: null };
  });
  const res = json({ kaynak: "Altınkaynak", kalemler }, 200, { "cache-control": "public, max-age=60" });
  ctx.waitUntil(cache.put(key, res.clone()));
  return res;
}

// /api/hisseler : site/data/sonuc.json (günlük İş Yatırım bilançosu) + Google E-Tablolar'daki GOOGLEFINANCE fiyatı.
// FIYAT_CSV_URL (wrangler.jsonc) boşsa ya da tablo okunamazsa sonuc.json olduğu gibi döner (canli: null).
async function hisseler(req, env, ctx) {
  const cache = caches.default;
  const key = new Request(new URL("/api/hisseler", req.url).toString());
  const hit = await cache.match(key);
  if (hit) return hit;
  const dosya = await env.ASSETS.fetch(new Request(new URL("/data/sonuc.json", req.url)));
  if (!dosya.ok) return json({ hata: "sonuc.json okunamadı" }, 502);
  const D = await dosya.json();
  let govde = { ...D, meta: { ...D.meta, canli: null } };
  if (env.FIYAT_CSV_URL) {
    try {
      const up = await fetch(env.FIYAT_CSV_URL, { headers: { accept: "text/csv" }, redirect: "follow", signal: AbortSignal.timeout(2500), cf: { cacheTtl: 60, cacheEverything: true } });  // tablo yavaşsa İş Yatırım fiyatına düş
      if (!up.ok) throw new Error(`Tablo yanıtı ${up.status}`);
      const { fiyatlar, eksik } = fiyatlarCsv(await up.text());
      if (!Object.keys(fiyatlar).length) throw new Error("Tabloda geçerli fiyat yok");
      govde = yenidenHesapla(D, fiyatlar, { kaynak: "Google Finans", guncelleme: new Date().toISOString(), tablo_eksik: eksik });
    } catch (e) {
      govde = { ...D, meta: { ...D.meta, canli: null, canli_hata: String(e.message || e) } };
    }
  }
  const res = json(govde, 200, { "cache-control": "public, max-age=60" });
  ctx.waitUntil(cache.put(key, res.clone()));
  return res;
}

export default {
  async fetch(req, env, ctx) {
    const { pathname } = new URL(req.url);
    if (pathname === "/api/altin") return altin(req, ctx);
    if (pathname === "/api/hisseler") return hisseler(req, env, ctx);
    return env.ASSETS.fetch(req);
  },
};
