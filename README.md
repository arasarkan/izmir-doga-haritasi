# İzmir Doğa Haritası

İzmir'de yaşayan canlıları tek haritada toplayan bir site. FRC Takımı #9021'in FIRST BIOCORE (2026-27) sezonu Impact projesi.

- **Açık veri:** iNaturalist ve GBIF'teki İzmir gözlemleri.
- **Topluluk:** Herkesin fotoğraf ve konumla ekleyebildiği gözlemler. Haritada ayrı bir katmanda, "doğrulanmadı" etiketiyle görünür.
- **Bugün:** O ay İzmir'de görülebilecek türler, doğa noktaları, yakınındaki gözlemler.
- **Gündem:** İzmir'le ilgili doğa haberleri, depremler, hava ve deniz durumu, gökyüzü takvimi.
- **Quiz:** İzmir'in doğası üzerine kısa quizler, haneler ve lider tablosu.
- **Etki:** Katkı istatistikleri, takımın etkinlikleri ve CSV etki raporu.

Site Türkçe ve İngilizce.

**Kendi şehrin için yapmak ister misin?** Adım adım anlattık: [rehber](https://izmir-doga-haritasi.netlify.app/rehber.html) · [guide in English](https://izmir-doga-haritasi.netlify.app/guide.html)

## Yerelde çalıştırma

```powershell
npm install
$env:ADMIN_TOKEN = "takim-anahtari"; node server.js
```

http://localhost:8080 adresini açın. Yerelde veriler `storage/` klasörüne yazılır.

| Ortam değişkeni | |
|---|---|
| `ADMIN_TOKEN` | Takım paneli anahtarı: gözlem onaylama/silme, etkinlik ekleme, profil silme. Tanımlı değilse panel kapalıdır. |
| `MODERATION` | `on` (varsayılan): yeni gözlemler takım onayından sonra yayınlanır. `off`: hemen yayınlanır. |
| `SECRET` | İmza anahtarı. Tanımlı değilse bir kez üretilip depoda saklanır. |
| `BLOCKLIST` | (Netlify) Virgülle ayrılmış ek yasaklı kelimeler. Yerelde `blocklist.txt` dosyası kullanılır. |
| `TRUST_PROXY` | (Yerel sunucu) `1` ise ziyaretçi IP'si `X-Forwarded-For` başlığından alınır. |

## Netlify'da yayın

Site Netlify'da çalışacak şekilde ayarlı (`netlify.toml`):

- `public/` klasörü statik olarak yayınlanır.
- `/api/*` ve `/uploads/*` istekleri `netlify/functions/api.mjs` fonksiyonuna gider.
- Veriler ve fotoğraflar Netlify Blobs'ta tutulur. Ayrı bir veritabanı gerekmez.

Netlify'da `ADMIN_TOKEN` ortam değişkenini tanımlamayı unutmayın.

## Klasörler

| Yol | |
|---|---|
| `public/` | Site: `index.html`, `css/`, `js/`, ilçe sınırları (`data/`) |
| `public/rehber.html`, `public/guide.html` | Kendi şehrinin haritasını yapma rehberi |
| `public/mini-harita.html` | Rehberdeki tek dosyalık başlangıç haritası |
| `lib/app.js` | API: topluluk gözlemleri, etkinlikler, spam koruması |
| `lib/agenda.js` | Gündem: haber süzgeci, deprem, hava ve deniz verisi |
| `lib/game.js`, `lib/quizzes.js` | Quiz, profiller, lider tablosu ve sorular |
| `lib/store-fs.js` | Yerel dosya deposu (Netlify'da Blobs kullanılır) |
| `netlify/functions/api.mjs` | Netlify fonksiyonu |
| `netlify/functions/agenda-cron.mjs` | Gündemi saatte bir tazeler |
| `server.js` | Yerel geliştirme sunucusu |
| `scripts/build-districts.js` | İlçe sınırlarını iNaturalist'ten yeniden üretir; başka şehirler için baştaki `CITY` değiştirilir |

## Quiz ve haneler

Dört hane var: Flamingo, Caretta, Fok ve Zeytin. Oyuncu kısa bir kişilik testiyle hanesini bulur. Hane Kupası, hane üyelerinin puanlarının toplamıdır.

- Sorular `lib/quizzes.js` dosyasında. Doğru cevap dosyada hep ilk seçenek olarak yazılır, sunucu karıştırır. Yeni quiz eklemek için mevcut bir quizi kopyalamak yeterli.
- Doğru cevaplar tarayıcıya gönderilmez, puan sunucuda hesaplanır. Her soruda ilk cevap sayılır. Her quizden en iyi puan geçerlidir.
- **Hesaplar:**
  - E-posta ya da şifre yok. Profil açılınca bir kez kurtarma kodu verilir; başka cihazdan giriş bu kodla yapılır. Kod kaybolursa profil geri gelmez.
  - Sunucu kodu değil, imza anahtarıyla alınmış özetini saklar. `SECRET` değişirse eski kodlar geçersiz olur.
- **Sınırlar:** Saatte 10 giriş denemesi, günde 3 yeni profil (bağlantı başına), saatte 30 quiz (oyuncu başına).

## Gündem

- **Haberler:** `lib/agenda.js` içindeki `FEEDS` listesindeki RSS akışlarından gelir. Başlığında doğayla ilgili bir kelime (`TOPICS`) geçen ve İzmir'den söz eden haberler alınır; `SKIP` listesindekiler elenir. Yalnızca başlık, kaynak ve bağlantı saklanır, 90 gün sonra silinir.
- **Gizleme:** Süzgeçten yanlış bir haber geçerse, takım anahtarıyla giriş yapınca haberin yanında çıkan ✕ ile gizlenir.
- **Diğer kaynaklar:** Depremler EMSC'den, hava ve deniz Open-Meteo'dan, yangın gibi olaylar NASA EONET'ten gelir. Hiçbiri anahtar istemez. Open-Meteo'nun ücretsiz kullanımı ticari olmayan siteler içindir.
- **Gökyüzü takvimi:** Tarayıcıda hesaplanır (`public/js/agenda.js`).

## Spam koruması

CAPTCHA yok, kontroller sunucuda:

- **Onay:** Yeni gözlemler takım onaylayınca yayınlanır.
- **Form anahtarı:** Her gönderi imzalı, tek kullanımlık bir anahtar ister. 4 saniyeden hızlı doldurulan formlar reddedilir.
- **Gizli alan:** İnsanların görmediği bir form alanı var; onu dolduranın gönderisi kaydedilmez.
- **Gönderi sınırları:** Kişi başına saatte 8, günde 25 gönderi. Sitenin tamamına günde 500 gönderi.
- **İçerik:**
  - Bağlantı, telefon, e-posta ve yasaklı kelimeler reddedilir.
  - Aynı fotoğraf iki kez yüklenemez.
  - İzmir dışındaki noktalar kabul edilmez.
- **Bildirme:** Üç farklı kişi bir gözlemi bildirirse gözlem gizlenir ve onay sırasına düşer.
- **IP adresleri:** Saklanmaz, yalnızca geri çevrilemeyen bir özetleri tutulur.

## Notlar

- **Topluluk gözlemleri:** Doğrulanmaz. Bilimsel kullanım için katkı verenleri iNaturalist'e de yüklemeye yönlendirin.
- **Hassas türler:** iNaturalist bu türlerin konumlarını bulanıklaştırır.
- **İlçe sınırları:** iNaturalist'in 28 ilçeli bölünmesine göre çizilir. Bayraklı Karşıyaka'ya, Karabağlar Konak'a dahil sayılır.
- **Doğa noktaları:** `public/js/guide.js` dosyasındaki `SPOTS` listesinde.
- **Fotoğraflar:** Açık veri fotoğrafları sahiplerinin lisansıyla gösterilir.

## Lisans

Kod ve rehber [MIT lisanslı](LICENSE). Gözlemler, fotoğraflar, harita altlıkları ve ilçe sınırları kendi kaynaklarının koşullarına tabidir.
