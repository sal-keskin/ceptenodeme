# SGK ekranıyla karşılaştırma

## Ön deneme, 31 Aralık 2026

30 örnek SGK'nın [ilave ücret hesaplama ekranında](https://gss.sgk.gov.tr/SaglikHizmetSunuculari/pages/ilaveUcretHesaplama.faces) ve bu sitenin hesap motorunda hesaplandı. Oran %200 seçildi. Tutarlar TL'dir, KDV dahildir.

**Sonuç: Düzeltmeden sonra 30 örnekte fark 0,00 TL.** İlk hesapta 10 örnekte 1-3 kuruş fark vardı.

Bu bir ön denemedir. Yeni tarife 1 Ocak 2027'de yürürlüğe giriyor; karşılaştırma o tarihten sonra yinelenecek.

### Bulunan fark ve düzeltme

SGK yuvarlama yöntemini yayımlamıyor. Aşağıdaki kurallar sonuçlardan çıkarıldı ve 20 tahlil ile işlemin hepsine uyuyor.

- SGK, puanı önce iki basamağa yuvarlıyor. Üç ondalıklı puanlarda (sünnet, kapalı apandisit) bu sonucu değiştiriyor.
- SGK, KDV'yi ve iki katı uygulayıp en sonda bir kez yuvarlıyor. Site önce KDV'li tutarı yuvarlayıp sonra ikiyle çarpıyordu.
- Toplam da yuvarlanmamış kalemlerden alınıyor. Kalemlerin toplamı bu yüzden genel toplamdan 1 kuruş farklı görünebilir.

### Muayeneler

| Yer | Bölüm | SGK öder | SGK üst sınır | Site | İlk fark |
|---|---|---|---|---|---|
| Özel hastane | Kardiyoloji | 217,80 | 435,60 | 435,60 | 0,00 |
| Özel hastane | İç Hastalıkları | 185,90 | 371,80 | 371,80 | 0,00 |
| Özel hastane | Kadın Hastalıkları ve Doğum | 198,00 | 396,00 | 396,00 | 0,00 |
| Özel hastane | Çocuk Sağlığı ve Hastalıkları | 168,30 | 336,60 | 336,60 | 0,00 |
| Özel hastane | Göz Hastalıkları | 155,10 | 310,20 | 310,20 | 0,00 |
| Tıp merkezi | Kulak-Burun-Boğaz Hastalıkları | 149,60 | 299,20 | 299,20 | 0,00 |
| Tıp merkezi | Ortopedi ve Travmatoloji | 149,60 | 299,20 | 299,20 | 0,00 |
| Tıp merkezi | Nöroloji | 181,50 | 363,00 | 363,00 | 0,00 |
| Tıp merkezi | Üroloji | 159,50 | 319,00 | 319,00 | 0,00 |
| Tıp merkezi | Göğüs Hastalıkları | 159,50 | 319,00 | 319,00 | 0,00 |

### Tahliller (özel hastane, ayaktan, kardiyoloji)

| Kod | Ad | SGK öder | SGK üst sınır | Site | İlk fark |
|---|---|---|---|---|---|
| 700540 | 24 saat EKG kaydı (Holter) | 366,82 | 733,63 | 733,63 | +0,01 |
| 700470 | Ambulatuar kan basıncı ölçümü (24 saat) | 326,48 | 652,96 | 652,96 | 0,00 |
| 700610 | Transözefajiyal ekokardiyografi | 580,46 | 1.160,92 | 1.160,92 | 0,00 |
| L102830 | Glike hemoglobin (Hb A1c) (HPLC) | 123,13 | 246,27 | 246,27 | -0,01 |
| L100220 | 25-Hidroksi vitamin D | 145,77 | 291,54 | 291,54 | 0,00 |
| 909340 | Servikal veya vajinal sitoloji | 77,74 | 155,47 | 155,47 | +0,01 |
| L103620 | İkili test (PAPP-A+Serbest/total beta HCG) | 153,56 | 307,12 | 307,12 | 0,00 |
| 803710 | Obstetrik renkli Doppler US | 178,17 | 356,33 | 356,33 | +0,01 |
| 802130 | Histerosalpingografi (HSG) | 316,99 | 633,97 | 633,97 | +0,01 |
| 703650 | Fluorescein Fundus Anjiyografi (FFA), iki göz | 896,81 | 1.793,62 | 1.793,62 | 0,00 |
| R100320 | BT, Paranazal sinüs | 398,34 | 796,69 | 796,69 | -0,01 |
| 703991 | Videonistagmografi (VNG) | 120,86 | 241,71 | 241,71 | +0,01 |
| R103410 | MRG, Lomber vertebra, kontrastsız | 470,83 | 941,67 | 941,67 | -0,01 |
| 703020 | Rutin EEG (Çocuk-büyük) | 242,12 | 484,24 | 484,24 | 0,00 |
| 803680 | Karotis renkli Doppler US (Tek, bilateral) | 153,56 | 307,12 | 307,12 | 0,00 |

### İşlemler (özel hastane, yatarak)

| Kod | Ad | SGK öder | SGK üst sınır | Site | İlk fark |
|---|---|---|---|---|---|
| P619930 | Sezaryen | 5.867,74 | 11.735,48 | 11.735,48 | 0,00 |
| P619921 | Normal vajinal doğum (İlk doğum) | 28.252,20 | 56.504,40 | 56.504,40 | 0,00 |
| P621071 | Sünnet | 901,26 | 1.802,53 | 1.802,53 | -0,03 |
| P603080 | Tonsillektomi | 7.992,70 | 15.985,40 | 15.985,40 | 0,00 |
| P610131 | Appendektomi, laparoskopik | 9.500,16 | 19.000,32 | 19.000,32 | -0,02 |

Kardiyoloji muayenesi ve 15 tahlilin toplam üst sınırı: SGK 9.538,87, site 9.538,87.

### Karşılaştırılamayanlar

- **Üçüncü basamak özel hastane:** SGK ekranı basamak sormuyor. Hastane adı seçilmeden ikinci basamak tutarını gösteriyor.
- **Üç kat sınırı olan ve ilave ücret alınamayan işlemler:** SGK ekranı bunları hesaba katmadığını kendisi yazıyor.

Bu 30 örnek `test/sgk.test.ts` içinde kalıcı test olarak duruyor.
