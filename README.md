# İlave ücret hesaplama

SGK'lı bir vatandaşın özel hastanede kendisinden en fazla ne kadar ilave ücret istenebileceğini gösterir. Fazla ödeme varsa dilekçe hazırlar. Deneme sürümüdür, resmî SGK sitesi değildir.

Site: https://sal-keskin.github.io/ceptenodeme/

## Nasıl çalışır?

- Fiyatlar Sağlık Uygulama Tebliği'nin [resmî eklerinden](https://www.mevzuat.gov.tr/MevzuatMetin/yonetmelik/9.5.17229-ek.zip) okunur ve `public/veri/` altında tarihli dosyalar olarak saklanır.
- `Listeleri denetle` iş akışı her sabah kaynağa bakar. Yeni liste denetimden geçerse yayımlanır, geçmezse yayın durur ve bu depoda bir kayıt (issue) açılır.
- Hesap her zaman eldeki en güncel listeyle yapılır. Kuralı duruma göre değişen kalemlerde olası en yüksek tutar yıldızla gösterilir.
- `src/site/sgk-betik.js` bir yer imi betiğidir. Kullanıcı SGK'nın hesaplama ekranında tıkladığında seçimleri oradaki forma girer.
- Hesap tarayıcıda yapılır. Yazılan bilgiler cihazdan çıkmaz; çerez ve ziyaretçi takibi yoktur.

## Kapsam dışı

Vakıf üniversiteleri, aynı seansta birden çok ameliyat, oda ücreti ve diş tedavileri.

## Komutlar

| Komut | İşi |
|---|---|
| `npm run gelistir` | Siteyi yerelde açar |
| `npm test` | Birim testleri |
| `npm run ekran-testi` | Tarayıcı ve erişilebilirlik testleri |
| `npm run guncelle` | Resmî listeleri denetler |
| `npm run guncelle -- --yururluk=YYYY-AA-GG` | Tarihi listeden okunamayan sürümü yayımlar |
| `npm run guncelle -- --onayla` | Denetime takılan listeyi, incelendikten sonra yayımlar |
