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

### Excel dosyalarından (önerilen)

Ekibin Excel dosyalarını proje klasörüne koyup şunu çalıştırın:

```bash
python3 araclar/excel_aktar.py
```

Betik klasördeki tüm `.xlsx` dosyalarını tarar:
- **İfade listesi:** başlığında `Term ID` olan tablo (ör. *50 Terms First Table Edited.xlsx*)
- **Çeviri tabloları:** başlığında `AI Translation` olan tablolar, her model için bir dosya

Ardından `veri/ifadeler.csv` ve `veri/ceviriler.csv` dosyalarını yeniden üretir ve sorunları (satır sayısı farkı, ifade uyuşmazlığı, farklı referans çeviri) uyarı olarak yazar.

Çeviri tablolarında satır sırası ifade listesindeki Term ID sırasıyla aynı olmalıdır (1. satır = Term ID 1). Excel dosyaları GitHub'a gönderilmez (`.gitignore`), yalnızca üretilen CSV'ler gönderilir.

### `veri/ifadeler.csv`: bir satır = bir ifade

| Sütun | Açıklama |
|---|---|
| `id` | Term ID. Çeviriler bu numarayla eşleşir. |
| `ifade` | Yöresel ifade (zorunlu) |
| `yore` | İl. Birden fazlaysa virgülle ayırın. |
| `turkce_anlam` | Standart Türkçe karşılık |
| `ingilizce_karsilik` | İnsan referans çevirisi |
| `ornek_cumle`, `ornek_cumle_ingilizce` | İsteğe bağlı |
| `kaynak`, `kaynak_url` | Kaynak adı ve bağlantısı |
| `durum` | `doğrulandı`, `doğrulanmadı` veya `örnek` |
| `not` | İsteğe bağlı |

`durum` değeri `doğrulandı` olmayan karşılıklar sitede "doğrulanmamıştır" uyarısıyla gösterilir ve sayfanın üstünde "ön sonuçlar" şeridi çıkar.

### `veri/ceviriler.csv`: bir satır = bir yapay zekâ çevirisi

| Sütun | Açıklama |
|---|---|
| `ifade_id` | `ifadeler.csv` dosyasındaki `id` |
| `model` | `ChatGPT`, `Gemini` veya `Claude` |
| `model_surumu` | Ör. Claude Sonnet 5.5 |
| `tarih` | YYYY-AA-GG |
| `ceviri` | Yapay zekânın çevirisi |
| `yeterlilik` | Anlam aktarımı (Adequacy), 1–5 |
| `akicilik` | Akıcılık (Fluency), 1–5 |
| `hata_turleri` | İngilizce MQM adları, `/` ile ayrılmış (ör. `Mistranslation / Omission`). Sitede Türkçe gösterilir. |
| `degerlendirici_notu` | İsteğe bağlı |

## Bulgular sayfası

Bulgular sayfası şunları otomatik hesaplar:
- Sistem başına ortalama anlam aktarımı ve akıcılık puanları
- Anlam aktarımı puanlarının dağılımı (1–5)
- Hata türlerinin dağılımı ve ifade bazında puan tablosu
- **Friedman testi** (H0 sınaması) ve Kendall W

Bu istatistikler bir önizlemedir. Raporda kullanılacak değerleri SPSS, R veya Jamovi ile doğrulayın.

## İnternette yayınlamak (ücretsiz)

- **Netlify Drop:** https://app.netlify.com/drop adresine `tubitak` klasörünü sürükleyip bırakın.
- **GitHub Pages:** Dosyaları bir GitHub deposuna yükleyin, ardından *Settings → Pages → Deploy from branch* yolunu izleyin.
