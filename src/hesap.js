// Canlı fiyatla yeniden hesap. Kurallar yontem.md ve robot/temel_analiz.py ile aynıdır:
//   PD/DD hedef = (sektör PD/DD ÷ şirket PD/DD) × fiyat
//   F/K hedef   = (sektör F/K ÷ şirket F/K) × fiyat   (şirket zarardaysa yok)
//   Ana hedef   = mevcut hedeflerin ortalaması; fark = hedef − fiyat; potansiyel = fark ÷ fiyat
// Kayıtlı bilançodan gelen EPS ve defter değeri sabittir. Bu yüzden F/K ve PD/DD fiyatla orantılı ölçeklenir.
// Karar (madde 1–4, bonus) fiyattan bağımsızdır ve değişmez.

const ORAN_SINIR = 3; // yeni/eski fiyat oranı 3x üstü ya da 1/3 altıysa kaynak hatası sayılır, İş Yatırım fiyatı kalır

// "1,36" → 1.36 · "1.360,50" → 1360.5 · "1.36" → 1.36 · "#N/A" → null
export function sayiCevir(s) {
  let t = String(s ?? "").trim().replace(/\s/g, "");
  if (!t || /^#|loading|yükleniyor/i.test(t)) return null;
  if (t.includes(",")) t = t.replace(/\./g, "").replace(",", ".");
  const v = Number(t);
  return Number.isFinite(v) && v > 0 ? v : null;
}

// Tırnaklı alanları destekleyen küçük CSV ayrıştırıcı
export function csvSatirlari(metin) {
  const satirlar = [];
  let alan = "", satir = [], tirnak = false;
  for (let i = 0; i < metin.length; i++) {
    const c = metin[i];
    if (tirnak) {
      if (c === '"' && metin[i + 1] === '"') { alan += '"'; i++; }
      else if (c === '"') tirnak = false;
      else alan += c;
    } else if (c === '"') tirnak = true;
    else if (c === ",") { satir.push(alan); alan = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && metin[i + 1] === "\n") i++;
      satir.push(alan); alan = "";
      if (satir.some((x) => x !== "")) satirlar.push(satir);
      satir = [];
    } else alan += c;
  }
  satir.push(alan);
  if (satir.some((x) => x !== "")) satirlar.push(satir);
  return satirlar;
}

// Sütun A: kod, sütun B: GOOGLEFINANCE fiyatı. Başlık satırı ve #N/A satırları atlanır.
export function fiyatlarCsv(metin) {
  const fiyatlar = {}, eksik = [];
  for (const [kod, ham] of csvSatirlari(metin)) {
    const k = String(kod ?? "").trim().toUpperCase();
    if (!/^[A-Z0-9]{3,8}$/.test(k)) continue;
    const v = sayiCevir(ham);
    if (v == null) { if (/^#|loading|yükleniyor/i.test(String(ham ?? "").trim())) eksik.push(k); continue; }
    fiyatlar[k] = v;
  }
  return { fiyatlar, eksik };
}

const bol = (a, b) => (a == null || !b ? null : a / b);

export function yenidenHesapla(D, fiyatlar, bilgi = {}) {
  const piyasa = D.meta.piyasa || {};
  const kullanilan = [], yedek = [];
  const sonuclar = D.sonuclar.map((r) => {
    const eski = r.fiyat, yeni = fiyatlar[r.kod];
    const gecerli = eski > 0 && yeni > 0 && yeni / eski < ORAN_SINIR && yeni / eski > 1 / ORAN_SINIR;
    if (r.karar === "VERİ YOK" || !gecerli) {
      if (r.karar !== "VERİ YOK") yedek.push(r.kod);
      return { ...r, fiyat_kaynak: "isyatirim" };
    }
    const oran = yeni / eski;
    const fk = r.fk != null && r.fk > 0 ? r.fk * oran : r.fk;
    const pddd = r.pddd != null && r.pddd > 0 ? r.pddd * oran : r.pddd;
    const spd = r.sektor_pddd ?? piyasa.pddd, sfk = r.sektor_fk ?? piyasa.fk;
    const hedef_pddd = pddd > 0 && spd ? (spd / pddd) * yeni : null;
    const hedef_fk = fk > 0 && sfk ? (sfk / fk) * yeni : null;
    const hs = [hedef_pddd, hedef_fk].filter((h) => h);
    const hedef = hs.length ? hs.reduce((a, b) => a + b, 0) / hs.length : null;
    const fark = hedef != null ? hedef - yeni : null;
    kullanilan.push(r.kod);
    return { ...r, fiyat: yeni, fiyat_isyatirim: eski, fk, pddd, hedef_pddd, hedef_fk, hedef, fark, potansiyel: bol(fark, yeni), fiyat_kaynak: "googlefinance" };
  });
  return {
    meta: { ...D.meta, canli: { ...bilgi, kullanilan: kullanilan.length, isyatirim_fiyati: yedek } },
    sonuclar,
  };
}
