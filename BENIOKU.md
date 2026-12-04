# Karadeniz Yöresel İfadeler Sözlüğü

TÜBİTAK 2209-A projesi *"Doğu Karadeniz Yöresel İfadelerinin İngilizceye Yapay Zekâ Destekli Çevirisinin Değerlendirilmesi ve Dijital Sözlük Tasarımı"* için dijital sözlük prototipi.

Site yalnızca `veri/` klasöründeki iki tabloyu okur ve gösterir. Sunucu, veritabanı ya da yapay zekâ API'si kullanmaz.

## Klasör yapısı

```
index.html          Sayfa iskeleti
css/stil.css        Görünüm (Karadeniz teması)
js/uygulama.js      Arama, sayfalar, grafikler, istatistik
veri/ifadeler.csv   50 yöresel ifade (sözlük)
veri/ceviriler.csv  150 yapay zekâ çevirisi ve puanları
```

## Bilgisayarda açmak

`index.html`'e çift tıklamak **çalışmaz**, çünkü tarayıcılar güvenlik nedeniyle veri dosyalarını okumaz. Bunun yerine şunu yapın:

```bash
cd tubitak
python3 -m http.server 8000
```

Ardından tarayıcıda **http://localhost:8000** adresini açın.

## Verileri güncellemek

Şu an sitede **örnek veriler** var: 5 ifade ve uydurma yapay zekâ çıktıları. Bunlar yalnızca tasarımı göstermek için konuldu. Gerçek verileri girince sarı "örnek veri" uyarısı kendiliğinden kaybolur.

1. CSV dosyasını Excel ile açın. Excel'in Türkçe sürümü dosyayı doğru sütunlara ayırır.
2. Satırları düzenleyin. **İlk satırdaki sütun adlarını değiştirmeyin.**
3. Kaydederken **"CSV UTF-8"** biçimini seçin. Böylece Türkçe karakterler bozulmaz.
4. Sayfayı yenileyin.

### `veri/ifadeler.csv`: bir satır = bir ifade

| Sütun | Açıklama |
|---|---|
| `id` | Benzersiz numara (1, 2, 3…). Çeviriler bu numarayla eşleşir. |
| `ifade` | Yöresel ifade (zorunlu) |
| `yore` | İl veya yöre. Birden fazlaysa virgülle ayırın: `Trabzon, Rize` |
| `turkce_anlam` | Standart Türkçe açıklama |
| `ingilizce_karsilik` | İnsanların hazırladığı referans çeviri |
| `ornek_cumle` | İsteğe bağlı örnek kullanım |
| `ornek_cumle_ingilizce` | Örnek cümlenin İngilizcesi (isteğe bağlı) |
| `kaynak` | Kaynak bilgisi (ör. TDK Derleme Sözlüğü, cilt/sayfa) |
| `durum` | `doğrulandı`, `doğrulanmadı` veya `örnek` |
| `not` | İsteğe bağlı açıklama |

`durum` değeri `doğrulandı` olmayan karşılıklar sitede "doğrulanmamıştır, kesin bilgi değildir" uyarısıyla gösterilir. Bu, proje önerisindeki koşulu karşılar.

### `veri/ceviriler.csv`: bir satır = bir yapay zekâ çevirisi

| Sütun | Açıklama |
|---|---|
| `ifade_id` | `ifadeler.csv` dosyasındaki `id` |
| `model` | `ChatGPT`, `Gemini` veya `Claude` |
| `model_surumu` | Kullanılan model veya sürüm (ör. GPT-5) |
| `tarih` | Çıktının alındığı tarih |
| `ceviri` | Yapay zekânın verdiği çeviri |
| `anlamsal_dogruluk` | 0, 1 veya 2 |
| `kulturel_anlam` | 0, 1 veya 2 |
| `baglam_uygunlugu` | 0, 1 veya 2 |
| `eksiksizlik` | 0, 1 veya 2 |
| `dogallik` | 0, 1 veya 2 |
| `hata_turleri` | Birden fazlaysa `/` ile ayırın: `Eksiltme / Kültürel anlam kaybı` |
| `degerlendirici_notu` | İsteğe bağlı |

Toplam puan (10 üzerinden) otomatik hesaplanır. Beş ölçütten biri boş kalırsa o çeviri grafiklere katılmaz.

Hata türleri: Yanlış anlamlandırma, Sözcüğü sözcüğüne çeviri, Kültürel anlam kaybı, Eksiltme, Yanıltıcı ekleme, Bağlama uygunsuzluk.

## Bulgular sayfası

Bulgular sayfası şunları otomatik hesaplar:
- Sistem başına ortalama toplam puan ve ölçüt bazında ortalamalar
- Kültürel anlam ile anlamsal doğruluk karşılaştırması (ek inceleme)
- Hata türlerinin dağılımı
- **Friedman testi** (H0 sınaması) ve Kendall W

Bu istatistikler bir önizlemedir. Raporda kullanılacak değerleri SPSS, R veya Jamovi ile doğrulayın.

## İnternette yayınlamak (ücretsiz)

- **Netlify Drop:** https://app.netlify.com/drop adresine `tubitak` klasörünü sürükleyip bırakın.
- **GitHub Pages:** Dosyaları bir GitHub deposuna yükleyin, ardından *Settings → Pages → Deploy from branch* yolunu izleyin.
