# Blob Volley — CrazyGames yayın incelemesi

22 Aralık 2026 · Basic Launch başvurusu · Windows proje kopyası

**Karar — Önizlemeye yükle, incelemeye göndermeden önce küçük ekranı düzelt.** Test edilen oyun paketi güncel. En önemli bulgu 800×450 boyutunda yazıların platform alt sınırının altında kalması. Aynı ekranda iki oyunculu seçimde etiketler çakışıyor. Yeni karakter, arena ya da motor değişikliği bu başvuru için öncelik taşımıyor.

## 1. Hangi dosya gönderilmeli?

| Dosya | Karar | Kontrol |
|---|---|---|
| BlobVolley-CrazyGames.zip | Mevcut önizleme adayı | 14.936.899 bayt ZIP, açılmış 19.548.239 bayt. 266 dosya, CRC hatası yok. Kök dizinde index.html mevcut. |
| BlobVolley-CrazyGames-eski.zip | Gönderme | Eski paket. |
| tanitim/landscape.jpg, portrait.jpg, square.jpg | Bunları seç | Sırasıyla 1920×1080, 800×1200, 800×800. Üçü de aynı karakter ve yazı stilini kullanıyor. |
| BlobVolley-Tanitim.zip | Kapakları eski | Üç JPG de güncel klasörden farklı. Arşivdekilerde oyun adı yok. İsimsiz kapak yasak değil. Sürüm karışıklığını engellemek için arşivi güncelle. |
| tanitim/landscape.mp4, portrait.mp4 | Teknik ölçüler uygun | 1920×1080 ve 1080×1620, ikisi de 16,334 sn, AVC1, 24,79 ve 13,48 MB. ZIP ile birebir aynı. İçerik ve kurgu ayrıca izlenmeli. |

İncelenen oyun arşivinin SHA-256 değeri

`10B85CE188E3E1C4C60B5CFD399AE763FDB102A1EB3054FB39ABE8CCF29565F8`

Temiz Vite crazygames derlemesinde 266 dosyanın yolları ve içerikleri arşivle birebir aynı çıktı. Service worker ve web manifesti yok. 49 GLB, 184 WebP, 6 yerel WOFF2 mevcut. Geliştirme profili kapalı. İlk açılışta sıfır para ve başlangıç karakteri görüldü.

## 2. Başvuru öncesi bulgular

### P1 — Küçük ekranda okunabilirlik

**Tekrar:** 800×450, İngilizce, Edge, öğreticiyi geç → Heroes → With Friends / 2 Players seçimini de ayrı aç. CrazyGames en küçük iframe'de yazı boyutunun en az 11 px olmasını istiyor.

| Ölçülen örnek | Yaklaşık boyut |
|---|---:|
| Tek oyuncu HTML görünümünde 0/2 | 5,5 px |
| Kart güç sayısı | 6,3 px |
| BLUE, ORANGE, MASTERY | 8,6 px |
| İki oyuncuda COMMON | 9 px |
| İki oyuncuda güç, aura ve özellik adları | 9,5 px |

Ölçümler DOM yazı boyutlarıdır. Yeni GPU çizimi ayrıca incelendi. `src/ui/stage/paint.js:208–231,285–300` kart metinlerini 100 birim genişliğe göre ölçekliyor. 450 px yükseklikte bilgi sütununda başlık 10,35 px, açıklama 10,58 px olarak planlanıyor. `pickStage.js` dar yerde ayrıca küçültebiliyor. Sadece CSS düzeltmesi yeterli olmayabilir.

**Çözüm:** Küçük kartlardan ikincil sayıları çıkarıp seçili kahramanın büyük kartına taşı. Altta daha az kart göster ve kaydırmayı koru. Küçük ekran için Canvas yazılarını son ekrandaki piksel ölçüsüne göre ayarla. İki oyuncuda ayrı, daha sade bir düzen kullan. Metin okunurluğunu artırırken parıltı ve karakter efektlerini koru.

**Kabul:** 800×450 ve 821×462'de TR/EN, kilitli ve açık kahraman, uzun isim ve uzun güç açıklaması. Normal GPU çizimi ve `?sayfa` HTML görünümünde okunabilirlik ayrı kontrol edilsin.

### P1 — İki oyunculu seçimde iki etiket çakışıyor

800×450 İngilizce testinde PLAYER 1 ile COMMON kutuları yaklaşık 20,8×11 px, PLAYER 2 ile COMMON yaklaşık 22,9×11 px örtüşüyor. `src/ui/pickScreen.js:415–430` içinde iki etiket oluşturuluyor. `index.html` içindeki .hero-tag ve .hero-rar yerleşimlerini ayrı satırlara al. Küçük ekranda nadirliği renkli çerçeveyle göstermek de mümkün. İngilizce ekrandaki O1/O2 kart işaretleri `pickScreen.js:105` içinde sabit, P1/P2 olarak yerelleştirilmeli.

**Kabul:** 800×450, 907×510 ve 1216×684 boyutlarında iki kutunun kesişimi sıfır olmalı. Uzun TR etiketini de kontrol et.

### P2 — Dil seçimi portal tercihini okumuyor

`src/core/i18n.js:1–18` kayıtlı dili ve tarayıcı dilini kullanıyor. SDK locale bilgisi okunmuyor. Portal İngilizce, tarayıcı Türkçe ise ilk oyuncu Türkçe görebilir. İngilizce çeviri mevcut. Elle seçilmiş dili koru, ilk seçimde SDK dilini kullan, desteklenmeyen dilde İngilizceye dön. SDK gelmezse oyunu bekletme. Modül yüklenirken oluşturulan sabit menü metinlerinin de güncellendiğini doğrula.

### P2 — Marketin sağ kenarı

Türkçe 907×510 ve İngilizce 800×450 örneklerinde üçüncü paket adı, içeriği ve fiyatı ilk görünür alanın dışına uzandı. Yatay kaydırmalı raf olabilir. Satın alma düğmesinin erişilemez olduğu kanıtlanmadı. Fare tekerleği, sürükleme ve dokunmayla son pakete ulaşıldığını doğrula. Gerekirse yön oku ekle.

### P2 — Telefon performansı ve bellek

Yeni pakette tek oyuncu seçiminde Canvas dokuları ve Three.js katmanları kullanılıyor. Yenileme testinde `pick-screen solo gl` etkinleşti. Önceki APK videosu bu ZIP’in mobil performans ölçümü sayılmaz.

- `src/ui/stage/pickStage.js:98–137` içinde 24 kart için en yüksek ayarda 3600×2208 piksel atlas oluşabilir. RGBA8 varsayımıyla yaklaşık 30,3 MiB, mipmap ile yaklaşık 40,4 MiB GPU dokusu eder. Bu üst sınır hesaplamasıdır. Canvas belleği ve diğer dokular hariçtir.
- `pickStage.js:154–170` içinde sonradan gelen portreler önbelleği clear ile temizlerken normal kapasite tahliyesi dispose çağırıyor. Kullanımı biten dokuların serbest bırakıldığını ölç. Bu incelemede kalıcı bellek sızıntısı kanıtlanmadı.
- `src/core/loop.js` 10 ms altındaki çizim aralıklarını atlıyor. Sentetik 10 saniyelik testte 60/75/90/120/144/165 Hz girdileri sırasıyla 60/75/90/60/72/82,5 çizim/sn verdi. Her birinde 1200 fizik adımı işlendi. Bunlar gerçek cihaz FPS ölçümü değil.
- Redmi’de soğuk başlatma, 20 hızlı karakter değişimi, market, yükseltme, maç ve lobiye dönüşü tekrarla. 50 ms üzeri kare sayısı ile en kötü kareyi karşılaştır. Sürekli düşük FPS çıkarsa aynı cihazda `?sayfa` ile karşılaştır. Her iki testte de aynı grafik seviyesi ve kayıt kullanılmalı.

## 3. Doğrulananlar ve sınırlar

| Test | Sonuç |
|---|---|
| npm test | 22/22 geçti. Kontroller, maç sonu, ilerleme, SDK olayları ve diğer birim testleri. |
| npm run balance | 4 stil × 3 zorluk × 300 sayı, 3600 simülasyonda tamamlanmayan sayı yok. Bu, gerçek oyuncu kazanma oranını göstermez. |
| Üretim derlemesi | Başarılı. Ana JS 1,24 MB, gzip yaklaşık 389 KB. Vite büyük parça uyarısı var. Tek başına ret sebebi değil. |
| Edge İngilizce 800×450 | Alt klasörde iframe, yerel SDK taklidi. İlk oyuncu öğretici, atla, lobi, kahraman seçimi, market, hızlı maç, duraklat, devam ve lobi dönüşü çalıştı. |
| Edge Türkçe 907×510 | SDK yükleme hatası simüle edildi. Öğretici ve maça giriş çalıştı. İncelenen akışta yakalanmamış oyun hatası görülmedi. |
| Kayıt | Öğretici atlama değeri 1 oldu. Sayfa yenilendiğinde öğretici tekrar açılmadı. Hesaplar arası bulut kaydı denenmedi. |
| SDK olayları | Yerel taklitte init → loadingStart → loadingStop → gameplayStart. Öğreticiden çıkışta stop, maçta start, duraklatmada stop, devamda start ve menüde stop geldi. Gerçek SDK ve site ayarları henüz doğrulanmadı. |

Testler yerel HTTP sunucusunda, ayrı Edge profilinde yazılım tabanlı çizimle ve betik üzerinden düğme etkinleştirmeyle yapıldı. Bunlar fiziksel dokunma, gerçek ekran kartı performansı veya portalın farklı kaynaktan iframe koşullarını doğrulamaz. Chrome başlatıcısı Crashpad hatası verdi. Safari, Chromebook, canlı iki cihazlı maç ve CrazyGames App denenmedi.

## 4. Portal kontrolü ve sonraki aşama

**Basic Launch öncesi**

1. P1 bulgularını gider, tekrar derle, ZIP kökünde index.html kalsın. Yukarıdaki hash yalnızca incelenen sürüm için geçerli.
2. Developer Portal önizlemesinde gerçek ilk gameplayStart anındaki indirmeyi ölç. İlk yükleme sınırı 50 MB, mobil ana sayfa için 20 MB. Yerel öğretici örneğinde yaklaşık 15,1 MB kaynak okundu. Portalın sayacı belirleyici.
3. SDK ses kapalıyken müzik, efekt ve oyun içi açma düğmesini dene. Sekme değiştir, tam ekrandan çık, P ile duraklat ve geri dön. SDK gecikmesi ve ağ kesilmesinde menüyü kontrol et.
4. `src/core/online.js:45–100` PeerJS kullanıyor. Bir cihazı Wi-Fi, diğerini mobil veriye bağla. Oda kurma, yanlış kod, ağ kopması, rövanş ve menüye dönüşü dene. Canlı bağlantı sorunluysa ilk başvuruda Online 1v1 düğmesini gizlemeyi değerlendir.
5. Güncel JPG’leri seç. İki videoyu baştan sona kontrol et. İngilizce açıklama ve kontrolleri portalda doldur. Paket içinde altı yerel font var, bağımsız lisans metni görünmüyor. Fontların ve harici görsellerin kullanım belgelerini kontrol et.

**Full Launch için ayrı işler**

- `src/core/profile.js` ilerlemeyi localStorage'a yazıyor ve yazma başarısızlığını sessiz geçiyor. Portalda APS desteğini doğrula veya Data modülünü uygula. Cihaz değişimi, misafir girişi ve hesap değişimini test et.
- Özel oyuncu adı ve profil özelliklerine uygun User entegrasyonunu değerlendir. Çevrimiçi odalar için SDK oda durumu, davet ve doğrudan katılım akışlarını tamamla. Oda kodu tek başına bu özellikleri sağlamıyor.
- Basic Launch'ta gelir kapalı. Full Launch onayıyla platformun reklam kurallarına göre uygun maç aralarını değerlendir. İlk sürümde harici reklam ekleme.

## Resmî kaynaklar

[Aşamalar](https://docs.crazygames.com/requirements/intro/) · [Teknik sınırlar](https://docs.crazygames.com/requirements/technical/) · [Oynanış ve okunabilirlik](https://docs.crazygames.com/requirements/gameplay/) · [Kapaklar](https://docs.crazygames.com/requirements/game-covers/) · [SDK olayları](https://docs.crazygames.com/sdk/game/) · [Çok oyunculu](https://docs.crazygames.com/requirements/multiplayer/) · [Kayıt ve hesap](https://docs.crazygames.com/requirements/account-integration/)
