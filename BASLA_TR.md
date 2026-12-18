# NEXORA 0.12.0 · Dustline

## Telefon ve tablet

**Bot Maçı** çevrimdışı çalışır. **Hızlı Oyna** çevrimiçi eşleştirmeyi başlatır. **Sunucular** bölümünden arkadaşlarının odasına katılabilirsin.

Maça girdiğinde oyun tam ekran ve yatay yön ister. Tarayıcı izin vermezse dikey ekrandaki oyun alanı sağa döner. Telefonu sola çevirerek oynayabilirsin. Tarayıcı ve işletim sistemi çubukları bazı cihazlarda görünür kalabilir.

| Dokunma | İşlev |
|---|---|
| Solda sürükle | Hareket et |
| Solda iki kez dokun | Atıl |
| Sağda sürükle | Etrafına bak |
| Sağa dokun veya basılı tut | Tek atış veya otomatik silahlarda seri atış |
| Sağ alttan sürükle | Ateş ederken bakışını değiştir |
| Sağda hızla yukarı kaydır veya bakarken ikinci parmağınla dokun | Zıpla |
| Sol üst | Maç menüsü, can, süre veya oda daveti |
| Sağ üst | Çevrimiçi turun ilk 10 saniyesinde market, diğer zamanlarda silah değiştir |
| Sağ üst köşenin hemen solu | Specter ile yakınlaştır |
| Alt orta ve hemen sağı | Silah değiştir ve enerji doldur |

Yürürken ateş, zıplama, atılma, doldurma ve silah değiştirme tuşlarının üstünde diğer parmağını kaydırarak kamerayı döndürebilirsin. Mobilde göstergeler başlangıçta gizlidir. Sol üstten **Göstergeleri aç** seçeneğini kullanabilirsin. Seçim bu cihazda saklanır. Bot maçı menüde duraklar. Çevrimiçi maç devam eder.

## Bilgisayar ve düşük donanım

- WASD hareket, fare bakış, Boşluk zıplama, Shift atılma, R dolum, B market, Tab skor, H sade ekran, Esc menü.
- **Ayarlar → Grafik kalitesi → Çok Düşük · İşlemci** ile WebGL açılmaz. 16:9 ekranda iç çözünürlük en fazla 480 × 270, bilgisayarda hedef 40 kare/sn, mobilde 30 kare/sn. Yük altında çözünürlük ve kare hızı hedefi düşer. Menü açılmıyorsa oyun adresinin sonuna `?potato=1` ekle. Bu mod bilgisayarda fare kilidi kapalı başlar. Kayıtlı grafik seçimini kalıcı olarak değiştirmez.
- **M** fare kilidini açar veya kapatır. Kilit kapalıyken fareyi ekranın sol veya sağ kenarında tutarak dönmeye devam edebilirsin. Alt tuşunu basılı tutarak fareyi bakış yönünü değiştirmeden ortalayabilirsin. Canvas modunda arka arkaya ağır takılma olursa kilit otomatik bırakılır.
- Bilgisayarda **Otomatik** ve **Uyumluluk · Canvas** modları görüntüyü işlemciyle çizer. Hıza göre çözünürlük değişir. Ek ayrıntılar için WebGL 2 destekleyen bilgisayarda Düşük veya Yüksek seçebilirsin.
- **Otomatik** modda tarayıcı en fazla 4 GB bellek veya en fazla 4 mantıksal işlemci bildirirse bilgisayarda Çok Düşük profili kullanılır. Algılanmazsa Çok Düşük seçebilirsin. WebGL kodu bu profilde yüklenmez. Sekme gizlendiğinde çizim durur. Çevrimiçi oda devam eder. Tarayıcı ve diğer sekmelerin bellek kullanımı için kesin sınır konulamaz.
- PC3 istemcisi 0.12.0 sunucusuyla uyumludur. Çevrimiçi maçlarda tarayıcı son oyuncu konumlarını her çizimde en fazla bir kez okur. Saldırı, hasar ve satın alma mesajları ayrı işlenir.
- Yedi enerji silahına 1–7 tuşlarıyla erişebilirsin. Yankı (6) çift dalga, Kutup (7) kristal ışık atımı kullanır. Bot maçında hepsi açıktır. Çevrimiçi turda Pulsar ve satın aldığın bir özel silah kullanılabilir.
- Her eleme en fazla 12 can ve kullanılan silahın şarjör kapasitesinin dörtte biri kadar yedek enerji verir. Kesirli miktar yukarı yuvarlanır. Can 100 ve yedek enerji kendi kapasitesi ile sınırlıdır.

## Mevcut yayını güncelleme

[MrVondrex/NEXORAIS](https://github.com/MrVondrex/NEXORAIS) için paketin içeriğini depo köküne yerleştir. İstemci ve sunucu aynı sürümde olmalı. Sunucu yeniden başladığında maçlar ve oda kodları sıfırlanır. [Sunucu durumunda](https://nexora-server-3oaz.onrender.com/healthz) sürümün 0.12.0 olduğunu doğrula.

## Windows’ta ilk maç

1. ZIP’i yeni bir klasöre çıkar. Node.js 22.16 veya uyumlu daha yeni bir LTS sürümü ve npm 10+ kurulu olmalı.
2. `START_NEXORA.bat` dosyasını çift tıkla. İlk kurulum internet bağlantısı ister. Açılan sunucu penceresini maç boyunca açık bırak.
3. Tarayıcıda [localhost:5173](http://localhost:5173) adresini aç. Bir oyuncu adı gir. **Hızlı Oyna** ile ATLAS’a karşı başlayabilir veya **Bot Maçı** ile altı botun katıldığı serbest maça girebilirsin.
4. Düşük kare hızında Ayarlar → Grafik kalitesi → Uyumluluk seç.

Terminalden başlatmak için proje kökünde önce `npm ci`, ardından `npm run dev` çalıştır.

## Çevrimiçi bot ayarları

**Sunucular → Oda Kur → Botlar** menüsünü kullan. 2v2 için kapasiteyi en az 4 seç.

| Seçim | Davranış |
|---|---|
| Otomatik | Herkese açık odada tek insan varsa rakip bot gelir. Özel odada yalnız insanlar oynar. |
| Bot yok | Odaya bot eklenmez. |
| 2 kişiye tamamla | Tek kişi için bir rakip eklenir. |
| 4 kişiye tamamla | Bir insanla üç bot, iki insanla iki bot oynar. Dört insan geldiğinde bot kalmaz. |

Sunucu açıldığında bir genel oda ve bir ATLAS botu hazır olur. Oda boşken tur ilerlemez. İlk katılımcıyla satın alma aşaması başlar. Oyuncular geldikçe botların yerini alır. Devam eden turda gelen oyuncu devraldığı botun konumu, canı ve mevcut cephanesiyle başlar. Elenmiş bir kontenjan sonraki turu bekler. Yeni botlar da canlı turun ortasında yeniden doğmaz. Botlar sunucu listesinde insanlardan ayrı sayılır.

## Render kurulumu ve uyku

Mevcut Render Web Service’i güncellerken proje kökünü kullan. Yeni bir hizmet satın alman veya ikinci bir sunucu oluşturman gerekmez. Ayrıntılar [yayınlama rehberinde](docs/WEB_PUBLISHING_TR.md).

| Ayar | Değer |
|---|---|
| Build Command | `npm ci --include=dev --no-audit && npm run build:server` |
| Start Command | `npm run start:server` |
| Health Check Path | `/healthz` |
| Node sürümü | `22.16.0` |
| İstemci derleme değişkeni | `VITE_SERVER_URL=https://nexora-server-3oaz.onrender.com` |

Yayın derlemesi otomatik olarak bu adresi kullanır. Tanımlı bir VITE_SERVER_URL değişkeni varsa önceliklidir. Yerel geliştirme varsayılan olarak 2567 portunu kullanır.

[Render Free](https://render.com/docs/free) dışarıdan 15 dakika trafik gelmezse uyuyabilir. Süreç içindeki ATLAS bu trafiği üretmez. Uyanınca genel oda yeniden kurulur. Önceki maç ve davet kodunun korunması beklenmez.

**Sunucu kontrolü** ayrı `nexora-health-3oaz` Worker’ında her 10 dakikada bir çalışır. Bu nedenle oyunun `wrangler.jsonc` dosyasında `triggers.crons` boş bırakıldı. Bilgisayar kapalıyken de kontrol devam eder. Görevi durdurmak için Cloudflare’da `nexora-health-3oaz` → Settings → Trigger events → Cron triggers bölümünde kaydı sil ve Save ile kaydet. [Cloudflare Cron Triggers](https://developers.cloudflare.com/workers/configuration/cron-triggers/)

**Alternatif yerel kontrol** yalnızca Cloudflare görevini kullanmıyorsan ayrı bir bilgisayarda çalıştırılabilir.

```bash
npm run monitor -- https://nexora-server-3oaz.onrender.com
```

Araç hemen ve sonra her 10 dakikada bir kendi sunucunun sağlık yanıtını kontrol eder. Sürümü, yanıt süresini ve çalışma süresini yazar. Tek kontrol için sonuna `--once` ekle. Ctrl+C ile durdurabilirsin. Oyun sunucusunun başlatma komutuna ekleme. İzleme cihazı kapanırsa kontroller de durur. Servisin açık kaldığı süre aylık kotadan düşer. Kota, yeniden başlatma ve ağ kesintileri nedeniyle bu yöntem 7/24 erişim garantisi vermez. Boşta uyumaması gerekiyorsa Render’da sürekli açık bir sunucu planı kullan.

## Kontrol komutları

- `npm run check` ile TypeScript, ortak kurallar ve üretim derlemelerini doğrula.
- `npm run test:skirmish` ile iki dakikalık bot maçını hızlı simüle et.
- `npm run test:online` ile geçici yerel sunucu, lobi, bot devri, özel oda ve 2v2 etkileşimlerini sına.

Paket herkese açık sunucu adresini içerir. Hesap anahtarı gerektiren ayarları GitHub’a yükleme.
