// Hisse Takip — ortak yardımcılar (biçimlendirme + altın verisi + izleme listesi)
window.HT = (() => {
  const tr = (x, d = 0) => x == null || isNaN(x) ? "—" : x.toLocaleString("tr-TR", { minimumFractionDigits: d, maximumFractionDigits: d });
  const pc = (x, d = 0) => x == null ? "—" : (x < 0 ? "-%" : "%") + tr(Math.abs(x) * 100, d);
  const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const parseTR = s => { const m = /(\d+)\.(\d+)\.(\d+) (\d+):(\d+)/.exec(s || ""); return m ? new Date(`${m[3]}-${m[2]}-${m[1]}T${m[4].padStart(2, "0")}:${m[5]}:00+03:00`) : null; };
  // [kod, ad, para birimi, ondalık]. Sıra: çeyrek, gram, 22 ayar hurda, ons
  const TURLER = [["C", "Çeyrek altın", "₺", 0], ["GA", "Gram altın", "₺", 0], ["B_T", "22 ayar hurda", "₺", 0], ["XAUUSD", "Ons altın", "$", 2]];
  const tur = kod => TURLER.find(t => t[0] === kod) || TURLER[0];
  const para = (kod, v) => { const [, , b, d] = tur(kod); return v == null ? "—" : b === "$" ? "$" + tr(v, d) : tr(v, d) + " ₺"; };
  const altin = { hist: [], canli: null };
  const gunFmt = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Istanbul" });  // tek sefer kurulur; her çağrıda yeniden kurmak kayıt sayısıyla orantılı yavaşlatıyordu
  const gunu = t => gunFmt.format(t);
  let gecmisTaban = {};  // kod -> geçmiş noktalar (bir kez hesaplanır, geçmiş yenilenince sıfırlanır)

  // Bir türün zaman serisi: geçmiş kayıtlar + (daha yeniyse) canlı fiyat. tahmini=true → Altınkaynak dışı geçmiş (dosya / EVDS)
  // Dönen dizi değiştirilmemeli (önbellekten gelir). g = İstanbul gün anahtarı.
  function tabanSeri(kod) {
    let b = gecmisTaban[kod];
    if (!b) b = gecmisTaban[kod] = altin.hist.map(k => { const t = new Date(k.t); return { t, a: k[kod]?.[0], s: k[kod]?.[1], tahmini: !!k.kaynak, kaynak: k.kaynak || "altinkaynak", g: gunu(t) }; }).filter(p => p.s != null);
    const c = altin.canli?.kalemler?.find(x => x.kod === kod), t = parseTR(c?.guncelleme);
    if (c && c.satis != null && t && (!b.length || t > b[b.length - 1].t)) return [...b, { t, a: c.alis, s: c.satis, tahmini: false, kaynak: "altinkaynak", g: gunu(t) }];
    return b;
  }
  function seri(kod, gun) {
    const s = tabanSeri(kod);
    if (!gun) return s;
    const sinir = Date.now() - gun * 864e5;
    return s.filter(p => p.t.getTime() >= sinir);
  }
  // Son fiyatın bir önceki günün son fiyatına göre değişimi
  function degisim(kod) {
    const s = seri(kod); if (s.length < 2) return null;
    const son = s[s.length - 1];
    for (let i = s.length - 2; i >= 0; i--) if (s[i].g < son.g) return son.s / s[i].s - 1;
    return null;
  }
  // Son fiyatın olduğu günün en yüksek / en düşük satış fiyatı (Altınkaynak kayıtları + canlı)
  function gunAraligi(kod) {
    const s = seri(kod).filter(p => !p.tahmini); if (!s.length) return null;
    const son = s[s.length - 1], bugun = [];
    for (let i = s.length - 1; i >= 0 && s[i].g === son.g; i--) bugun.push(s[i].s);
    return { yuksek: Math.max(...bugun), dusuk: Math.min(...bugun), n: bugun.length, gun: son.t };
  }
  function son(kod) {
    const c = altin.canli?.kalemler?.find(x => x.kod === kod);
    if (c && c.satis != null) return { a: c.alis, s: c.satis, t: parseTR(c.guncelleme) };
    const s = seri(kod).filter(p => !p.tahmini); const p = s[s.length - 1];
    return p ? { a: p.a, s: p.s, t: p.t } : null;
  }
  // İki istek aynı anda başlar (eskiden sırayla bekliyordu). Son bilinen canlı fiyat tarayıcıda saklanır, sayfa geçişinde hemen görünür.
  // cb çağrılırken altin.histHazir=false ise grafik/geçmiş henüz yüklenmemiştir.
  function altinYukle(cb) {
    const ANAHTAR = "ht_altin_canli";
    altin.histHazir = false;
    try { const o = JSON.parse(localStorage.getItem(ANAHTAR)); if (o && o.kalemler) { altin.canli = o; cb(); } } catch (e) {}
    fetch("data/altin-gecmis.json").then(r => r.json()).then(j => { altin.hist = j.kayitlar || []; }).catch(() => { altin.hist = []; })
      .then(() => { gecmisTaban = {}; altin.histHazir = true; cb(); });
    const canli = async () => {
      try {
        const r = await fetch(window.HT_API || "api/altin", { cache: "no-store" }), j = r.ok ? await r.json() : null;
        if (j && j.kalemler) { altin.canli = j; try { localStorage.setItem(ANAHTAR, JSON.stringify(j)); } catch (e) {} }
      } catch (e) {}
      cb();
    };
    canli(); setInterval(() => { if (!document.hidden) canli(); }, 60000);
    document.addEventListener("visibilitychange", () => { if (!document.hidden) canli(); });
  }
  function zaman() {
    const p = son("GA"); if (!p || !p.t) return "";
    return p.t.toLocaleString("tr-TR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
  }
  const degisimHtml = d => d == null ? `<span class="pct">—</span>` : `<span class="pct ${d >= 0 ? "up" : "down"}">${d < 0 ? "-" : ""}%${tr(Math.abs(d) * 100, 2)}</span>`;
  // İzleme listesi. Kaynak: /api/liste (Cloudflare KV, tüm cihazlarda aynı). Sunucu yoksa ya da yazma anahtarı girilmediyse liste bu cihazda (localStorage) tutulur.
  // durum: "sunucu" (eşitleniyor) | "anahtar" (sunucu var ama yazma anahtarı gerekli) | "cihaz" (yalnız bu cihazda)
  const izleme = (() => {
    const LS = "ht_liste", AK = "ht_anahtar", api = window.HT_LISTE ?? "api/liste";  // HT_LISTE = "" → sunucuya hiç sorma (yan panel)
    let durum = "cihaz", sunucuVar = false;
    const oku = () => { try { const o = JSON.parse(localStorage.getItem(LS)); return Array.isArray(o && o.liste) ? o.liste : null; } catch (e) { return null; } };
    const yaz = l => { try { localStorage.setItem(LS, JSON.stringify({ liste: l })); } catch (e) {} };
    const anahtar = () => { try { return localStorage.getItem(AK) || ""; } catch (e) { return ""; } };
    async function yukle() {
      if (api) {
        try {
          const r = await fetch(api, { cache: "no-store" });
          if (r.ok) {
            const j = await r.json(); sunucuVar = true; durum = anahtar() ? "sunucu" : "anahtar";
            if (j && Array.isArray(j.liste)) { yaz(j.liste); return { liste: j.liste, durum }; }
          }
        } catch (e) {}
      }
      return { liste: oku(), durum };  // liste null = hiç kaydedilmemiş (sayfa analizli hisselerle başlatır)
    }
    async function kaydet(liste) {
      yaz(liste);
      if (!sunucuVar) return (durum = "cihaz");
      if (!anahtar()) return (durum = "anahtar");
      try {
        const r = await fetch(api, { method: "PUT", headers: { "content-type": "application/json", "x-anahtar": anahtar() }, body: JSON.stringify({ liste }) });
        return (durum = r.ok ? "sunucu" : r.status === 401 ? "anahtar" : "cihaz");
      } catch (e) { return (durum = "cihaz"); }
    }
    const anahtarKoy = k => { try { localStorage.setItem(AK, k.trim()); } catch (e) {} };
    return { yukle, kaydet, anahtarKoy, get durum() { return durum; } };
  })();
  return { tr, pc, esc, parseTR, izleme, TURLER, tur, para, altin, seri, degisim, gunAraligi, son, altinYukle, zaman, degisimHtml };
})();
