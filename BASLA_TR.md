# NEXORA 0.11.0 · Dustline

## Mevcut yayını güncelleme

Bu paket [MrVondrex/NEXORAIS](https://github.com/MrVondrex/NEXORAIS) deposunun `6415498` sürümüne ve `nexora-web` yapılandırmasına göre hazırlandı. Mevcut Web Service adresi [nexora-server-3oaz.onrender.com](https://nexora-server-3oaz.onrender.com/healthz).

Cloudflare panelinde 16 Aralık 2026 tarihinde görünen `nexorav1` uygulaması `MrVondrex/NEXORAv1` deposuna bağlı. Bu paketin hedefi ise `MrVondrex/NEXORAIS`. Oyun sitesini dağıtmadan önce hedef depo ve uygulama adını kontrol et.

1. GitHub’da yeni bir değişiklik varsa önce karşılaştır. ZIP’i çıkar. Depo köküne çıkarılan klasörün **içeriğini** yükle. GitHub’da `package.json`, `package-lock.json`, `wrangler.jsonc`, `deployment`, `apps` ve `packages` aynı seviyede görünmeli. ZIP dosyasını veya üst klasörü yükleme.
2. Render ve Cloudflare’ın izlediği dala değişiklikleri kaydet. Otomatik yayın kapalıysa iki panelde de güncel commit’i dağıt. Sunucu yeniden başlarken mevcut maçlar ve oda kodları sıfırlanır.
3. Render için aşağıdaki ayarları kullan. Cloudflare Workers için proje kökünde derleme komutu `npm ci --include=dev --no-audit && npm run build:client`, dağıtım komutu `npx wrangler deploy`. Worker adı `nexora-web`. Derlenmiş çıktıyı tek başına statik siteye yüklemek zamanlanmış görevi kurmaz.
4. [Sunucu durumunda](https://nexora-server-3oaz.onrender.com/healthz) `version` değeri `0.11.0` olmalı. Oyunda Servers ekranında botlu genel odayı doğrula. Sağlık kontrolleri için ayrı `nexora-health-3oaz` Worker’ının Observability sekmesini kontrol et.

## Windows’ta ilk maç

1. ZIP’i yeni bir klasöre çıkar. Node.js 22.16 veya uyumlu daha yeni bir LTS sürümü ve npm 10+ kurulu olmalı.
2. `START_NEXORA.bat` dosyasını çift tıkla. İlk kurulum internet bağlantısı ister. Açılan sunucu penceresini maç boyunca açık bırak.
3. Tarayıcıda [localhost:5173](http://localhost:5173) adresini aç. Bir oyuncu adı gir. **Quick Play** ile ATLAS’a karşı başlayabilir veya **Bot Skirmish** ile altı botun katıldığı serbest maça girebilirsin.
4. Düşük kare hızında Settings → Graphics Profile → Low veya Potato seç. WebGL 2 gereklidir.

Terminalden başlatmak için proje kökünde önce `npm ci`, ardından `npm run dev` çalıştır.

## Ne değişti?

- Dustline-09 artık taş döşeli bir avlu. Ahşap kasalar, kemerli kapılar, renkli kepenkler, yön işaretleri ve çatı silüetleri eklendi. A ve B iki koridoru gösteriyor. Tek ele geçirme noktası yine merkezdeki Relay.
- Mini harita, yeşil dinamik nişangâh, daha okunaklı can ve enerji göstergeleri, yeni yüzeyler ve karakterlerin adım animasyonu eklendi. Dar ekranlarda mini harita gizlenir.
- Haritanın oynanabilir ölçüleri, siper çarpışmaları, hareket, dash, zıplama, hasar değerleri, satın alma ekonomisi ve beş tur kazanma kuralı korundu. Satın alınan özel ekipmana geri dönmeyi engelleyen durum eşitleme hatası düzeltildi.
- Çevrimdışı modda botlar birbirini görebilir, hedef değiştirebilir, kısa süre son gördükleri konuma gidebilir ve birbirini eleyebilir. TAB ile skorları görürsün. Diğer botların elemeleri senin skoruna ya da XP’ne yazılmaz.

## Online bot ayarları

**Servers → Create Server → Bot Slots** menüsünü kullan. 2v2 için kapasiteyi en az 4 seç.

| Seçim | Davranış |
|---|---|
| Auto | Herkese açık odada tek insan varsa rakip bot gelir. Özel odada yalnız insanlar oynar. |
| Humans only | Odaya bot eklenmez. |
| Fill to 2 | Tek kişi için bir rakip eklenir. |
| Fill to 4 | Bir insanla üç bot, iki insanla iki bot oynar. Dört insan geldiğinde bot kalmaz. |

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
