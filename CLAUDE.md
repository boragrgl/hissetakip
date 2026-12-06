# hissetakip: Claude için proje notları

Yanıtlar Türkçe. Kullanıcı: boragrgl. Commit author: `boragrgl <ibit_@hotmail.com>`.

## Kurallar
- **Veri kaynağı: İş Yatırım.** Fintables kullanılmaz, çünkü kullanım koşulları scraping ve bot erişimini yasaklıyor.
- İş Yatırım'ın MaliTablo uç noktası sunucudan doğrudan erişime kapalı (robots, proxy). Veri, kullanıcının bilgisayarındaki Claude yerleşik tarayıcısından `robot/fetch_isyatirim.js` ile çekilir. Günde tek çalıştırma, yalnız listedeki hisseler.
- Kurallar `yontem.md` ile `robot/temel_analiz.py` içindeki `CFG` arasında tutarlı kalmalı. Biri değişirse diğeri de güncellenir.
- Eşik, yöntem ve site tasarımı değişiklikleri **kullanıcı onayı olmadan yapılmaz**. Günlük veri güncellemesi onaylı akıştır: `site/data/`, `raporlar/` ve `main`'e push.
- Bankalar, sigorta ve aracı kurumlar yöntem kapsamı dışındadır ("VERİ YOK").
- Rapor ve site her zaman "yatırım tavsiyesi değildir" notunu taşır. Sitede her sayfanın dip notunda aynı standart açıklama (`footer .yt`, kalın "Yatırım tavsiyesi değildir." ile başlar) bulunur; yeni bir sayfa eklenirse aynı paragraf konur.

## Mali tablo akışı (bilgisayarda zamanlanmış görev, cuma 20:47 TR)
Bilanço sezonunda haftada bir, diğer zamanlarda ayda bir (ayın ilk cuması) çalışır. Sezon pencereleri: 1 Mart–15 Nisan, 25 Nisan–20 Mayıs, 1 Ağustos–15 Eylül, 1–25 Kasım. Pencere dışında ve ayın ilk cuması değilse görev hiçbir şey yapmadan biter.
1. `hisse-listesi.md` içindeki `HISSELER:` satırından kodları al. `robot/fetch_isyatirim.js` içindeki `__TICKERS__` yerine JSON dizisi olarak yaz.
2. Yerleşik tarayıcıda https://www.isyatirim.com.tr/tr-tr/analiz/hisse/Sayfalar/Temel-Degerler-Ve-Oranlar.aspx sayfasını aç ve kodu `javascript_tool` ile çalıştır. Çıktı büyük olduğu için dosyaya kaydedilir. O dosyayı `veri.json` yap (bu dosya git'e girmez).
3. `bash robot/calistir.sh veri.json` (`site/data/kodlar.json`'u da yeniler)
4. Önceki `raporlar/son-rapor.md` (git'teki hali) ile karşılaştır: kategori değişimleri, 10 puanı aşan potansiyel değişimleri, yeni mali dönemler.
5. Commit ("veri: GG.AA.YYYY"), `git pull --rebase` (altın kaydı Action'ı da push ediyor) ve `main`'e push.
6. `temel-analiz/sonuc.json` ve `son-rapor.md` dosyalarını "borsa analizi" projesine yaz. Kullanıcıya kısa özet gönder. Hata olursa veri uydurma ve push yapma.

## Günlük özet akışı (bulutta zamanlanmış görev, hafta içi 21:23 TR, bilgisayar gerekmez)
Kod, veri ya da repo değiştirmez. `https://hissetakip.bybora.workers.dev/api/hisseler` adresini okur (canlı fiyatla yeniden hesaplanmış sonuçlar; yoksa `data/sonuc.json`), alım adayları, en yüksek potansiyeller ve kapanışa göre fiyat farkını özetler, bildirim gönderir.
Not: sektör medyanları (F/K, PD/DD, FAVÖK marjı) İş Yatırım verisinden gelir ve mali tablo görevi çalışana kadar sabittir. Günlük akışta yenilenmez.

## Canlı fiyat (hisse)
- `src/worker.js` → `/api/hisseler`: `site/data/sonuc.json` ile `FIYAT_CSV_URL` (wrangler.jsonc) adresindeki Google E-Tablolar CSV'sini birleştirir. Tablo: A sütunu BIST kodu, B sütunu `=GOOGLEFINANCE("IST:"&A2;"price")`. "Web'de yayınla" ile CSV yayınlanır.
- Hesap `src/hesap.js` içindedir, yöntemle aynıdır: F/K ve PD/DD fiyatla orantılı ölçeklenir (EPS ve defter değeri bilançodan sabit), hedef = sektör oranı ÷ şirket oranı × fiyat, potansiyel = hedef ÷ fiyat − 1. Karar ve dört madde fiyattan bağımsızdır, değişmez.
- Tabloda #N/A olan ya da kayıtlı fiyattan 3 kat sapan fiyat kullanılmaz, İş Yatırım fiyatı kalır (`fiyat_kaynak: "isyatirim"`). `FIYAT_CSV_URL` boşsa ya da tablo okunamazsa `/api/hisseler` sonuc.json'u olduğu gibi döner.
- Sayfalar önce `api/hisseler`, olmazsa `data/sonuc.json` okur (yan panelde `window.HT_HISSE` ile api/hisseler.json).

## Site
- Hız kuralları: yazı tipi (Google Fonts) sayfayı engellemez (`media=print` + onload). Altın verisi ve canlı fiyat paralel istenir, son bilinen canlı fiyat `localStorage`'da (`ht_altin_canli`) tutulur ve sayfa geçişinde hemen gösterilir. Tarih biçimleyici tek sefer kurulur (`gunFmt`), geçmiş seri `gecmisTaban` içinde önbelleğe alınır. Çünkü `altin-gecmis.json` saatlik büyür (yılda ~6.000 kayıt) ve eski kod her çizimde kayıt sayısıyla orantılı yavaşlıyordu. Veri fetch'lerinde `no-store` kullanılmaz (yalnız canlı `api/altin`). Sayfalar `speculationrules` ile üst menü bağlantılarını önceden yükler, `@view-transition` ile yumuşak geçiş yapar. Worker dış kaynaklara zaman aşımıyla gider (Altınkaynak 3 sn, E-Tablo 2,5 sn).
- Tasarım Apple tarzı: ortak stiller `site/stil.css`, ortak altın kodu `site/ortak.js`. Üst menü: Ana sayfa · Altın · Hisse Senetleri.
- `site/index.html` ana sayfa: iki eşit kart. Solda "Altın fiyatları" tablosu (çeyrek, gram, 22 ayar hurda, ons; alış/satış/%), satıra tıklayınca `altin.html#KOD` açılır. Sağda en iyi 5 hisse (karar sırası, sonra potansiyel) ve özet satırı. Grafik ana sayfada yok, ok işaretleri yok.
- `site/altin.html` altın ayrıntı sayfası: sol üstte tür adı, sağ üstte Çeyrek/Gram/Hurda/Ons seçici (varsayılan çeyrek). Alış/Satış(+%)/Yüksek/Düşük kutuları, düşük–yüksek çubuğu, 1 aylık grafik. Yüksek/düşük, son günün Altınkaynak kayıtlarından hesaplanır (servis vermiyor).
- `site/hisseler.html` hisse senetleri ekranıdır (tüm ayrıntılar). İki görünüm: **İzleme listem** (analiz tablosu, her satırda çıkar düğmesi; analizi olmayan hisse "Analiz bekliyor", banka/sigorta/aracı kurum "Kapsam dışı" görünür) ve **Tüm hisseler** (`site/data/kodlar.json`, 629 BIST kodu: kod, ad, sektör, kapanış fiyatı, F/K, PD/DD, son dönem; her satırda ekle/çıkar). Ana sayfadaki en iyi 5 hisse yalnız izleme listesindeki analizli hisselerden seçilir.
- **İzleme listesi:** `HT.izleme` (`site/ortak.js`). Sunucu: Worker `/api/liste` (Cloudflare KV, bağlama `LISTE`; GET herkese açık, yalnız hisse kodları; PUT: `ANAHTAR` sırrı tanımlıysa `x-anahtar` başlığı ona eşit olmalı, tanımlı değilse yazma açıktır). Kullanıcı şimdilik parola koymak istemiyor, `ANAHTAR` tanımlanmayacak; yazma açık, liste yalnız hisse kodlarından oluşur. Sır sonradan tanımlanırsa site değiştirirken anahtarı bir kez sorar ve cihazda (`ht_anahtar`) saklar. KV yoksa liste yalnız cihazda (`ht_liste`) tutulur ve sayfa bunu yazar. Hiç kaydedilmemiş listede başlangıç = analizli hisseler (`hisse-listesi.md`). Yan panelde `window.HT_LISTE=""` (sunucuya sorulmaz).
- `site/data/kodlar.json`: tüm BIST kodları ve piyasa verisi. Mali tablo akışındaki `fetch_isyatirim.js` çıktısının `market` dizisinden üretilir (her çalışmada yenilenir: `robot/kodlar_uret.py veri.json`). Sektör medyanları zaten bu 629 satırdan hesaplanır.
- **Yazı tipi:** sistem yazı tipi (SF / Segoe UI / Roboto). Dış yazı tipi ve dış bağlantı yoktur; sayfa yazı tipi için hiçbir istek yapmaz.
- `src/worker.js` (Cloudflare Worker): `/api/altin` Altınkaynak'ın herkese açık servisinden (https://static.altinkaynak.com/public/Gold, bkz. altinkaynak.com/Araclar/Servisler) gram altın (GA), çeyrek (C), 22 ayar hurda (B_T) ve ons (XAUUSD, $) fiyatlarını 60 sn önbellekle döndürür.
- Altın grafiği `site/data/altin-gecmis.json` dosyasından çizilir. `.github/workflows/altin.yml` 08:07–23:07 TR arası saatlik kayıt ekler (`robot/altin_kaydet.py`). Altınkaynak'ın arşiv uç noktası (eb.altinkaynak.com) kendi uygulama anahtarıyla çalışır, kullanılmaz. Geçmiş bu yüzden kendi kayıtlarımızla birikir.
- Geriye dönük kısım kullanıcının verdiği Excel dosyasından: `veri/Altin_Gunluk_Fiyatlar_01Eylul_21Kasim2026.xlsx` (1 Eylül – 21 Kasım 2026, günlük kapanış; 22 ayar hurda gösterge değeri). `robot/dosya_aktar.py` ile `kaynak: "dosya"` olarak eklenir. Alış yok, grafikte kesikli çizilir. Yeni bir dosya gelirse aynı betikle eklenir.
- Yedek yol (şu an kullanılmıyor) TCMB EVDS: `robot/evds_aktar.py`, elle çalıştırılan `.github/workflows/evds.yml` (secret `EVDS_API_KEY`). EVDS serisi ilk gerçek Altınkaynak kaydına ölçeklenir ve `kaynak: "evds"` olarak işaretlenir. Grafikte kesikli çizilir ve "tahmini" diye gösterilir. Altınkaynak kayıtları ondan sonra saatlik devam eder.

## Durum ve sıradaki işler (06.12.2026)
- Canlı site: https://hissetakip.bybora.workers.dev (Cloudflare Workers, `main`'e push = yayın). Kullanıcı yeni tasarım değişikliklerini önce önizlemede görmek ister: değişikliği ayrı dalda yap, claude.ai artifact olarak göster ("Hisse Takip Önizleme"), onaydan sonra `main`'e al.
- Claude yan paneli ("Hisse Takip" artifact, https://claude.ai/artifact/Dr5rGEfJAD7xrkXt1QZ3BD): `/hisse-takip` becerisi `python3 robot/panel_hazirla.py` ile sitenin çok dosyalı kopyasını üretir ve bu artifact'e yayınlar. Altın fiyatı olarak son Altınkaynak kaydı kullanılır.
- **Onay bekleyen işler (dallar):** (1) `onizleme/canli-fiyat` (hisse fiyatı GOOGLEFINANCE'dan, worker yeniden hesaplar). Kullanıcı şimdilik canlı fiyat ve GOOGLEFINANCE kısmını **yapma** dedi; E-Tablo kurulumu beklemede. (2) `onizleme/izleme-listesi` (canlı fiyat dalının üstüne: izleme listesi, ekle/çıkar, tüm BIST kodları tablosu, sistem yazı tipi). Onaydan sonra `main`'e alınırken: KV bağlaması (`LISTE`) ilk dağıtımda oluşur (oluşmazsa panelden KV açıp id `wrangler.jsonc`'e yazılır). Kullanıcı yalnız kendisi kullanacak, kimseyle paylaşmayacak; etiketler (ALIM ADAYI vb.) kalır. Yeni eklenen hisselerin analizi bir sonraki mali tablo çalışmasında yapılır; görev şu an yalnız `hisse-listesi.md` satırını okuyor, `/api/liste`yi de katma işi onaydan sonra yapılacak.
- Zamanlanmış görevler: "Hisse Takip günlük özet" (bulut, hafta içi 21:23 TR) ve "Hisse Takip mali tablo" (kullanıcının bilgisayarı, cuma 20:47 TR, sezon/ay kapısıyla). Eski "BIST günlük temel analiz" görevi kapatıldı.
- Elenen fiyat kaynakları: Fintables (koşullar scraping'i yasaklıyor), Bloomberg HT (robots piyasa verisi yollarını kapatıyor, veriler lisanslı), Google Finance sitesi (resmi API yok).
- Bekleyen diğer işler: teknik analiz kuralları (kullanıcı verecek), yeni hisseler (`hisse-listesi.md`), altın grafiği için ileride 3 ay seçeneği.

## Teknik analiz (sonraki aşama)
`sonuc.json` içindeki her hisseye şu alan eklenecek:
`teknik: {sinyal, ozet, gostergeler:[{ad, deger, yorum}], birlesik}`. Site bu alanı kod değişmeden gösterir.
Fiyat geçmişi kaynağı kullanıcıyla birlikte seçilecek.
