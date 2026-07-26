# Anılarımız — Haritalı Fotoğraf Albümü

İki kişinin birlikte kullanabileceği, haritada konum seçip fotoğraf ve not ekleyebildiği özel anı sitesi.

## Özellikler

- Yalnızca ortak şifre ile giriş
- Haritaya tıklayarak konum seçme
- Bir anıya birden fazla fotoğraf yükleme
- Başlık, tarih ve açıklama ekleme
- Kalp pinlerine basınca fotoğraf albümünü açma
- Anı silme
- Telefon ve bilgisayar uyumlu tasarım
- Fotoğraflar herkese açık olmayan Supabase Storage bucket'ında tutulur

## 1. Supabase projesi oluştur

1. https://supabase.com üzerinden yeni proje aç.
2. Sol menüden **SQL Editor** bölümüne gir.
3. Bu projedeki `supabase.sql` dosyasının tamamını çalıştır.
4. **Authentication > Users** bölümünden bir ortak hesap oluştur.
   - `Add user > Create new user`
   - Herhangi bir e-posta ve en az 6 karakter ortak şifre belirle.
   - Sitede e-posta alanı görünmez; bu e-posta sadece arka planda giriş yapmak için kullanılır.
5. **Authentication > Providers > Email** bölümünden yeni kullanıcı kaydını kapalı tut.

## 2. Projeye Supabase bilgilerini ekle

1. Supabase'te **Project Settings > API** bölümüne gir.
2. `Project URL` ve `anon public key` değerlerini kopyala.
3. `config.js` dosyasını açıp aşağıdaki alanları değiştir:

```js
window.APP_CONFIG = {
  SUPABASE_URL: "https://senin-projen.supabase.co",
  SUPABASE_ANON_KEY: "senin-anon-key-degerin",
  LOGIN_EMAIL: "supabase-ortak-hesap@mail.com"
};
```

`LOGIN_EMAIL`, Supabase Authentication bölümünde oluşturduğun ortak hesabın e-postasıdır. Sitede gösterilmez.

`anon key` tarayıcı tarafında kullanılmak üzere tasarlanmıştır. Asıl erişim kontrolü `supabase.sql` içindeki RLS kurallarıyla yapılır. `service_role` anahtarını kesinlikle buraya yazma.

## 3. Bilgisayarda çalıştır

VS Code ile klasörü açıp `index.html` dosyasına sağ tıkla ve **Open with Live Server** seç.

Live Server yoksa eklentilerden kurabilir veya terminalde şunu kullanabilirsin:

```bash
npx serve .
```

## 4. GitHub'a yükle

Proje klasöründe terminal aç:

```bash
git init
git add .
git commit -m "Anı haritası ilk sürüm"
git branch -M main
git remote add origin GITHUB_REPO_LINKI
git push -u origin main
```

## 5. Vercel'e bağla

1. Vercel'de **Add New > Project** seç.
2. GitHub reposunu bağla.
3. Framework Preset: **Other**
4. Build Command: boş bırak.
5. Output Directory: boş bırak.
6. Deploy'a bas.

## Notlar

- Haritadaki başlangıç merkezi İzmir olarak ayarlı. `app.js` içindeki `DEFAULT_CENTER` değerinden değiştirilebilir.
- Bir fotoğraf için üst sınır 15 MB.
- HEIC fotoğraflar yüklenebilir ancak bazı bilgisayar tarayıcılarında doğrudan önizleme sorunu olabilir. JPEG/PNG/WebP daha sorunsuzdur.
