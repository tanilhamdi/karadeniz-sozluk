#!/usr/bin/env python3
"""
Ekibin Excel dosyalarını sitenin CSV dosyalarına dönüştürür.

Kullanım (proje klasöründe):
    python3 araclar/excel_aktar.py

Okuduğu dosyalar (proje klasöründeki tüm .xlsx dosyaları taranır):
  - İfade listesi: başlığında "Term ID" ve "Regional Expression" olan tablo
  - Çeviri tabloları: başlığında "AI Translation" olan tablolar (her model için bir dosya)

Ürettiği dosyalar:
  - veri/ifadeler.csv
  - veri/ceviriler.csv

Çeviri tablolarındaki satır sırası, ifade listesindeki Term ID sırasıyla aynı kabul edilir
(1. satır = Term ID 1). Sıra tutmazsa betik uyarı verir.
"""
import csv
import datetime as dt
import glob
import os
import re
import sys
import unicodedata

try:
    import openpyxl
except ImportError:
    sys.exit("openpyxl gerekli: pip install openpyxl")

KOK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
VERI = os.path.join(KOK, "veri")

KAYNAK_ADI = "Doğu Karadeniz Kültür Envanteri Projesi – Yerel Sözlük (karadeniz.gov.tr)"

# Excel'in gün/ay sırasını karıştırdığı bilinen tarihler: (model, okunan) -> doğru
# ChatGPT tablosunda "04.12.2026" (4 Aralık) Amerikan biçiminde 12 Nisan olarak okunmuş.
TARIH_DUZELTME = {("ChatGPT", "2026-04-12"): "2026-12-04"}

# Hata türlerindeki bilinen yazım hataları
HATA_YAZIM = {"trunction": "Truncation"}


def sade(s):
    s = str(s or "").strip().replace("I", "ı").replace("İ", "i").lower().replace("ı", "i")
    return "".join(c for c in unicodedata.normalize("NFD", s) if unicodedata.category(c) != "Mn")


def metin(v):
    if v is None:
        return ""
    return re.sub(r"\s+", " ", str(v)).strip()


def basliklar(ws):
    return [c.value for c in next(ws.iter_rows(min_row=1, max_row=1))]


def sutun_bul(bas, *adaylar):
    for i, b in enumerate(bas):
        if isinstance(b, str) and any(sade(a) in sade(b) for a in adaylar):
            return i
    return None


def model_coz(ham):
    s = sade(ham).replace(" ", "")
    if "gpt" in s:
        ad = "ChatGPT"
    elif "gemini" in s:
        ad = "Gemini"
    elif "claude" in s:
        ad = "Claude"
    else:
        return metin(ham), ""
    surum = metin(ham) if sade(ham).replace(" ", "") not in (sade(ad), "chatgpt") else ""
    return ad, surum


def tarih_coz(v, model):
    if isinstance(v, (dt.datetime, dt.date)):
        t = v.strftime("%Y-%m-%d")
    else:
        t = metin(v)
    return TARIH_DUZELTME.get((model, t), t)


def hatalar_coz(v):
    """'Accuracy – Mistranslation; Style – Awkward' -> 'Mistranslation / Awkward'"""
    parcalar = re.split(r";|,|\band\b|/", metin(v))
    sonuc = []
    for p in parcalar:
        p = p.strip()
        p = re.split(r"\s[–-]\s", p)[-1].strip()  # MQM ana başlığını at
        if not p or sade(p) == "none":
            continue
        p = HATA_YAZIM.get(sade(p), p)
        p = p[0].upper() + p[1:]
        if p not in sonuc:
            sonuc.append(p)
    return " / ".join(sonuc)


def puan(v):
    try:
        n = float(str(v).replace(",", "."))
    except (TypeError, ValueError):
        return ""
    return str(int(n)) if n.is_integer() else str(n)


def main():
    dosyalar = sorted(glob.glob(os.path.join(KOK, "*.xlsx")))
    ilk = None
    ceviri_tablolari = []
    for f in dosyalar:
        wb = openpyxl.load_workbook(f, data_only=True)
        ws = wb.worksheets[0]
        bas = basliklar(ws)
        if sutun_bul(bas, "Term ID") is not None and sutun_bul(bas, "AI Translation") is None:
            ilk = (f, ws, bas)
        elif sutun_bul(bas, "AI Translation") is not None:
            ceviri_tablolari.append((f, ws, bas))

    if not ilk:
        sys.exit("İfade listesi (Term ID sütunlu tablo) bulunamadı.")
    uyarilar = []

    # ---- İfadeler ----
    f, ws, bas = ilk
    c = {k: sutun_bul(bas, *a) for k, a in {
        "id": ["Term ID"], "ifade": ["Regional Expression"], "yore": ["Province"],
        "anlam": ["Standard Turkish"], "ornek": ["Example Sentence"], "url": ["Source URL"],
    }.items()}
    ifadeler = []
    for r in ws.iter_rows(min_row=2, values_only=True):
        if r[c["id"]] is None:
            continue
        ifadeler.append({
            "id": str(int(r[c["id"]])), "ifade": metin(r[c["ifade"]]), "yore": metin(r[c["yore"]]),
            "turkce_anlam": metin(r[c["anlam"]]),
            "ornek_cumle": metin(r[c["ornek"]]) if c["ornek"] is not None else "",
            "kaynak_url": metin(r[c["url"]]) if c["url"] is not None else "",
            "ingilizce_karsilik": "",
        })

    # ---- Çeviriler ----
    ceviriler = []
    for f, ws, bas in ceviri_tablolari:
        ad = os.path.basename(f)
        c = {k: sutun_bul(bas, *a) for k, a in {
            "ifade": ["Regional Expression"], "ref": ["Human Reference"], "model": ["Model"],
            "tarih": ["Date"], "ceviri": ["AI Translation"], "yet": ["Adequacy"],
            "aki": ["Fluency"], "hata": ["Error Type"],
        }.items()}
        if c["tarih"] is None:  # başlık hücresine yanlışlıkla tarih yazılmışsa
            c["tarih"] = next((i for i, b in enumerate(bas) if isinstance(b, (dt.datetime, dt.date))), None)
            if c["tarih"] is not None:
                uyarilar.append(f"{ad}: 'Date' başlığı yerine tarih yazılmış; o sütun tarih olarak okundu.")
        satirlar = [r for r in ws.iter_rows(min_row=2, values_only=True) if r[c["ifade"]]]
        if len(satirlar) != len(ifadeler):
            uyarilar.append(f"{ad}: {len(satirlar)} satır var, ifade listesinde {len(ifadeler)} ifade var.")
        for i, r in enumerate(satirlar[:len(ifadeler)]):
            f_ = ifadeler[i]
            if sade(r[c["ifade"]]) != sade(f_["ifade"]):
                uyarilar.append(f"{ad} satır {i + 2}: '{r[c['ifade']]}' ≠ ifade listesindeki '{f_['ifade']}'")
            ref = metin(r[c["ref"]]) if c["ref"] is not None else ""
            if ref:
                if f_["ingilizce_karsilik"] and f_["ingilizce_karsilik"] != ref:
                    uyarilar.append(f"{ad} satır {i + 2}: referans çeviri diğer tablodakinden farklı.")
                f_["ingilizce_karsilik"] = f_["ingilizce_karsilik"] or ref
            model, surum = model_coz(r[c["model"]])
            ceviriler.append({
                "ifade_id": f_["id"], "model": model, "model_surumu": surum,
                "tarih": tarih_coz(r[c["tarih"]], model) if c["tarih"] is not None else "",
                "ceviri": metin(r[c["ceviri"]]),
                "yeterlilik": puan(r[c["yet"]]) if c["yet"] is not None else "",
                "akicilik": puan(r[c["aki"]]) if c["aki"] is not None else "",
                "hata_turleri": hatalar_coz(r[c["hata"]]) if c["hata"] is not None else "",
                "degerlendirici_notu": "",
            })

    # ---- Yaz ----
    os.makedirs(VERI, exist_ok=True)

    def yaz(ad, alanlar, satirlar):
        with open(os.path.join(VERI, ad), "w", encoding="utf-8-sig", newline="") as fh:
            w = csv.DictWriter(fh, fieldnames=alanlar, delimiter=";", extrasaction="ignore")
            w.writeheader()
            w.writerows(satirlar)

    for f_ in ifadeler:
        f_.update({"kaynak": KAYNAK_ADI, "durum": "doğrulanmadı", "ornek_cumle_ingilizce": "", "not": ""})
    yaz("ifadeler.csv", ["id", "ifade", "yore", "turkce_anlam", "ingilizce_karsilik", "ornek_cumle",
                         "ornek_cumle_ingilizce", "kaynak", "kaynak_url", "durum", "not"], ifadeler)
    yaz("ceviriler.csv", ["ifade_id", "model", "model_surumu", "tarih", "ceviri", "yeterlilik",
                          "akicilik", "hata_turleri", "degerlendirici_notu"], ceviriler)

    print(f"İfade listesi : {os.path.basename(ilk[0])} ({len(ifadeler)} ifade)")
    for f, _, _ in ceviri_tablolari:
        print(f"Çeviri tablosu: {os.path.basename(f)}")
    modeller = {}
    for x in ceviriler:
        modeller[x["model"]] = modeller.get(x["model"], 0) + 1
    print("Çeviriler     :", ", ".join(f"{m} {n}" for m, n in modeller.items()))
    if uyarilar:
        print("\nUYARILAR:")
        for u in uyarilar:
            print(" -", u)


if __name__ == "__main__":
    main()
