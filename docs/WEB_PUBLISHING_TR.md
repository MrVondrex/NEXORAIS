> Mevcut nexora-web Worker ve Render yayını için [BASLA_TR.md](../BASLA_TR.md) dosyasını kullan. Aşağıdaki statik Pages seçeneği zamanlanmış kontrolü kurmaz.

# NEXORA'yı internette yayınlama (Türkçe)

Bu proje iki parçadır: statik web istemcisi ve sürekli çalışan Colyseus oyun sunucusu. Tek başına ZIP'i bir statik siteye yüklemek yalnızca menüyü/istemci dosyalarını yayınlar; internet üzerinden multiplayer için Node.js sunucusu da yayınlanmalıdır.

Kalıcı oda ve harici izleme ayarlarını [Türkçe başlangıç rehberinde](../BASLA_TR.md) bulabilirsin.

## Önerilen test yayını

- **Kaynak kod:** GitHub deposu.
- **Oyun sitesi:** Cloudflare Pages.
- **Multiplayer sunucusu:** Render Web Service.

Bu, deneme yayını için uygun bir başlangıçtır. Render Free web servisleri 15 dakika gelen trafik almazsa uykuya alınabilir; tekrar bağlanma yaklaşık bir dakika sürebilir. Kesintisiz bir oyun topluluğu için uyumayan, ücretli bir sunucu planı gerekir.

## 1. ZIP'i GitHub'a yükle

1. `NEXORAIS-0.11.0-Render.zip` arşivini bilgisayarında ayrı bir klasöre çıkart.
2. GitHub'da yeni, boş bir repository oluştur.
3. Proje kökündeki dosyaları ve klasörleri repository'ye yükle. `apps`, `packages`, `scripts`, `docs` ve kök dosyaları aynı repository kökünde kalmalı.
4. `node_modules`, `.env` veya gizli anahtarları yükleme. Bunlar `.gitignore` içinde hariç tutulur.
5. Repository'yi Public veya Private seçebilirsin. Public seçersen kaynak kod herkesçe görülebilir.

## 2. Multiplayer sunucusunu Render'a dağıt

Render Dashboard → **New → Web Service** → GitHub repository'ni seç.

Ayarlar:

| Alan | Değer |
|---|---|
| Root Directory | boş / repository root |
| Runtime | Node |
| Build Command | `npm ci --include=dev --no-audit --no-fund && npm run build -w @nexora/server` |
| Start Command | `npm run start -w @nexora/server` |
| Health Check Path | `/healthz` |

`NODE_VERSION` ortam değişkenini `22.16.0` yap. Projede `.nvmrc` de aynı sürümü gösterir. Render `PORT` değerini kendisi sağlar; uygulama bu değişkeni kullanır.

Deploy tamamlandığında Render sana `https://<servis-adin>.onrender.com` biçiminde bir adres verir. Tarayıcıda `https://<servis-adin>.onrender.com/healthz` açıldığında `status: ok` içeren JSON dönmeli.

## 3. Oyun sitesini Cloudflare Pages'e dağıt

Cloudflare Dashboard → Workers & Pages → **Create → Pages → Connect to Git** → aynı GitHub repository'sini seç.

Ayarlar:

| Alan | Değer |
|---|---|
| Framework preset | None / Vite |
| Root Directory | `/` (repository root) |
| Build Command | `npm ci --include=dev --no-audit --no-fund && npm run build -w @nexora/client` |
| Build Output Directory | `apps/client/dist` |

Pages projesinin **Settings → Environment variables** bölümüne şu değişkenleri ekle:

| Variable | Value |
|---|---|
| `VITE_SERVER_URL` | `https://<servis-adin>.onrender.com` |
| `NODE_VERSION` | `22.16.0` |

`VITE_SERVER_URL` derleme sırasında kullanılır. Render sunucusunun gerçek HTTPS adresini yaz, örnek adresi aynen bırakma. Değişkeni ekledikten sonra yeni bir deployment başlat.

Deploy tamamlanınca Pages sana `https://<proje-adin>.pages.dev` biçiminde oyun adresi verir. Oyunu açıp Server Browser'ın bağlandığını ve bir public oda açılabildiğini test et.

## 4. İlk yayın kontrolü

- [ ] `/healthz` yanıtı `status: ok`.
- [ ] Pages sayfası HTTPS üzerinden açılıyor.
- [ ] Tarayıcı konsolunda WebSocket bağlantı hatası yok.
- [ ] Bir oyuncu public oda oluşturabiliyor.
- [ ] İkinci farklı bağlantıdan oda listelenip katılabiliyor.
- [ ] Private oda listede görünmüyor, oda kimliğiyle katılım denenebiliyor.
- [ ] Çağrı adı (callsign) kaydedilip sonraki oturumda korunuyor.
- [ ] Profil ve görev ilerlemesi aynı tarayıcıda korunuyor.

## Profil verileri hakkında önemli not

Oyuncu adı, profil seviyesi, XP, günlük görevler ve profil rozeti şu an **bu tarayıcıdaki localStorage** alanında saklanır. Kullanıcı başka bilgisayara/telefona geçince otomatik taşınmaz; hesap girişi veya bulut senkronizasyonu henüz yoktur. İstatistikler sunucu tarafından doğrulanmış rekabetçi leaderboard değildir. Bu özellikler çevrimdışı deneme ve yerel profil için hazırlanmıştır.

Oda davet bağlantıları `?join=<roomId>` içerir. Linki alan kişinin aynı üretim sitesi ve aynı çalışan oyun sunucusu üzerinden bağlanması gerekir.

## Üretim uyarısı

Render Free test içindir; 15 dakika gelen trafik olmazsa servis uyur ve tekrar açılması yaklaşık bir dakika sürebilir. Canlı topluluk için daima açık bir plan seç. Ayrıca kalıcı hesaplar, PostgreSQL tabanlı profil, moderasyon/şikâyet akışı, yeniden bağlanma ve yük testi tamamlanmadan bunu büyük ölçekli halka açık servis olarak tanıtma.
