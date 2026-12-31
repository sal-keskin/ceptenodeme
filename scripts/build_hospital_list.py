#!/usr/bin/env python3
"""
Builds clean, deduplicated, province-by-province Turkish hospital & health
facility datasets from official Sağlık Bakanlığı public sources:

1. SKRS (Sağlık Kodlama Referans Sunucusu) — Teletıp Kurum Önek Listesi (Excel)
   https://skrs.saglik.gov.tr/Anasayfa/TeletipKurumOnekExportExcel
2. SHGM (Sağlık Hizmetleri Genel Müdürlüğü) — Yetkili Hastaneler & Tıp Merkezleri (PDF)
   https://shgmturizmdb.saglik.gov.tr/TR-94834/yetkili-hastaneler.html
   https://shgmturizmdb.saglik.gov.tr/TR-94835/yetkili-tip-merkezleri.html

Usage:
    python3 scripts/build_hospital_list.py          # Build from data/raw/
    python3 scripts/build_hospital_list.py --fetch  # Re-download latest official files first
"""

from __future__ import annotations

import argparse
import csv
import json
import os
import re
import subprocess
import urllib.request
import xml.etree.ElementTree as ET
import zipfile
from collections import Counter, defaultdict
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parent.parent
RAW_DIR = ROOT / "data" / "raw"
OUT_DIR = ROOT / "data"

SKRS_EXCEL_URL = "https://skrs.saglik.gov.tr/Anasayfa/TeletipKurumOnekExportExcel"
SHGM_HOSPITALS_PAGE = "https://shgmturizmdb.saglik.gov.tr/TR-94834/yetkili-hastaneler.html"
SHGM_MEDCENTERS_PAGE = "https://shgmturizmdb.saglik.gov.tr/TR-94835/yetkili-tip-merkezleri.html"

PROVINCES_81 = [
    "ADANA", "ADIYAMAN", "AFYONKARAHİSAR", "AĞRI", "AKSARAY", "AMASYA",
    "ANKARA", "ANTALYA", "ARDAHAN", "ARTVİN", "AYDIN", "BALIKESİR",
    "BARTIN", "BATMAN", "BAYBURT", "BİLECİK", "BİNGÖL", "BİTLİS",
    "BOLU", "BURDUR", "BURSA", "ÇANAKKALE", "ÇANKIRI", "ÇORUM",
    "DENİZLİ", "DİYARBAKIR", "DÜZCE", "EDİRNE", "ELAZIĞ", "ERZİNCAN",
    "ERZURUM", "ESKİŞEHİR", "GAZİANTEP", "GİRESUN", "GÜMÜŞHANE", "HAKKARİ",
    "HATAY", "IĞDIR", "ISPARTA", "İSTANBUL", "İZMİR", "KAHRAMANMARAŞ",
    "KARABÜK", "KARAMAN", "KARS", "KASTAMONU", "KAYSERİ", "KIRIKKALE",
    "KIRKLARELİ", "KIRŞEHİR", "KİLİS", "KOCAELİ", "KONYA", "KÜTAHYA",
    "MALATYA", "MANİSA", "MARDİN", "MERSİN", "MUĞLA", "MUŞ",
    "NEVŞEHİR", "NİĞDE", "ORDU", "OSMANİYE", "RİZE", "SAKARYA",
    "SAMSUN", "SİİRT", "SİNOP", "SİVAS", "ŞANLIURFA", "ŞIRNAK",
    "TEKİRDAĞ", "TOKAT", "TRABZON", "TUNCELİ", "UŞAK", "VAN",
    "YALOVA", "YOZGAT", "ZONGULDAK",
]

TR_ALPHABET = "0123456789abcçdefgğhıijklmnoöprsştuüvyz"
TR_ORDER = {ch: i for i, ch in enumerate(TR_ALPHABET)}


def tr_upper(text: str) -> str:
    return (text or "").replace("i", "İ").replace("ı", "I").upper().strip()


def tr_lower(text: str) -> str:
    return (text or "").replace("I", "ı").replace("İ", "i").lower().strip()


def tr_sort_key(text: str) -> list[int]:
    return [TR_ORDER.get(ch, 100 + ord(ch)) for ch in tr_lower(text)]


def ascii_fold(text: str) -> str:
    s = tr_lower(text)
    repl = str.maketrans({
        "ç": "c", "ğ": "g", "ı": "i", "ö": "o", "ş": "s", "ü": "u",
        "â": "a", "î": "i", "û": "u", "í": "i", "á": "a", "é": "e", "ó": "o", "ú": "u",
    })
    s = s.translate(repl)
    s = re.sub(r"[^a-z0-9 ]+", " ", s)
    return re.sub(r"\s+", " ", s).strip()


PROVINCE_LOOKUP = {ascii_fold(p).replace(" ", ""): p for p in PROVINCES_81}
PROVINCE_LOOKUP["icel"] = "MERSİN"
PROVINCE_LOOKUP["afyon"] = "AFYONKARAHİSAR"


def normalize_province(raw: str) -> str | None:
    key = ascii_fold(raw).replace(" ", "")
    return PROVINCE_LOOKUP.get(key)


def clean_ws(text: str) -> str:
    return re.sub(r"\s+", " ", (text or "")).strip()


STOP_TOKENS = {
    "ozel", "tc", "t", "c", "saglik", "bakanligi", "hastanesi", "hastane",
    "hospital", "tip", "merkezi", "merkez", "uygulama", "ve", "arastirma",
    "universitesi", "universite", "universtesi", "univesitesi", "fakultesi",
    "suam", "kompleksi", "subesi", "sbu", "eah", "e", "a", "h",
    "as", "s", "ltd", "sti", "international", "internasyonel",
    "genel", "dal", "egitim", "egitimi", "devlet", "sehir", "agiz", "dis", "sagligi",
    "poliklinigi", "hast", "hst", "mrk", "dr", "prof", "turk",
}


def compact_signature(name: str) -> tuple[str, set[str]]:
    folded = ascii_fold(name)
    # Normalize common Turkish compound brand spellings & official typos
    for pat, rep in [
        (r"\bmedical\s+park\b", "medicalpark"),
        (r"\bdunya\s+goz\b", "dunyagoz"),
        (r"\byuzuncu\s+yil\b", "yuzuncuyil"),
        (r"\bflorence\s+nightingale\b", "florencenightingale"),
        (r"\bmikro\s+cerrahi\b", "mikrocerrahi"),
        (r"\bibn\s+i\s+sina\b", "ibnisina"),
        (r"\bibni\s+sina\b", "ibnisina"),
        (r"\btobb\s+ekonomi\s+ve\s+teknoloji\b", "tobb etu"),
        (r"\bn\s+e\s+u\b", "necmettin erbakan"),
        (r"\blokman\s+hekim\b", "lokmanhekim"),
        (r"\bkudret\s+goz\b", "kudretgoz"),
        (r"\bbaskent\b", "baskent"),
    ]:
        folded = re.sub(pat, rep, folded)
    tokens = [t for t in folded.split() if t not in STOP_TOKENS and len(t) > 1]
    return "".join(tokens), set(tokens)


def read_xlsx(path: Path) -> list[list[str]]:
    ns = {"m": "http://schemas.openxmlformats.org/spreadsheetml/2006/main"}
    with zipfile.ZipFile(path) as z:
        sst: list[str] = []
        if "xl/sharedStrings.xml" in z.namelist():
            root = ET.fromstring(z.read("xl/sharedStrings.xml"))
            for si in root.findall("m:si", ns):
                sst.append("".join(t.text or "" for t in si.findall(".//m:t", ns)))
        sheet_name = [n for n in z.namelist() if n.startswith("xl/worksheets/sheet")][0]
        root = ET.fromstring(z.read(sheet_name))
        rows: list[list[str]] = []
        for row in root.findall(".//m:sheetData/m:row", ns):
            vals: dict[int, str] = {}
            for c in row.findall("m:c", ns):
                ref = c.attrib.get("r", "")
                col = "".join(ch for ch in ref if ch.isalpha())
                idx = 0
                for ch in col:
                    idx = idx * 26 + (ord(ch.upper()) - 64)
                t = c.attrib.get("t")
                v_el = c.find("m:v", ns)
                if t == "s" and v_el is not None:
                    val = sst[int(v_el.text or "0")]
                elif t == "inlineStr":
                    val = "".join(x.text or "" for x in c.findall(".//m:t", ns))
                elif v_el is not None:
                    val = v_el.text or ""
                else:
                    val = ""
                vals[idx - 1] = clean_ws(val)
            if vals:
                max_i = max(vals.keys())
                rows.append([vals.get(i, "") for i in range(max_i + 1)])
        return rows


def parse_shgm_pdf(pdf_path: Path) -> list[dict[str, str]]:
    xml_bytes = subprocess.check_output(["pdftotext", "-bbox", str(pdf_path), "-"])
    root = ET.fromstring(xml_bytes)
    ns = {"x": "http://www.w3.org/1999/xhtml"}
    records: list[dict[str, str]] = []
    for pi, page in enumerate(root.findall(".//x:page", ns)):
        words = []
        for w in page.findall(".//x:word", ns):
            yMin = float(w.attrib["yMin"])
            yMax = float(w.attrib["yMax"])
            xMin = float(w.attrib["xMin"])
            xMax = float(w.attrib["xMax"])
            txt = clean_ws(w.text or "")
            if not txt:
                continue
            if pi == 0 and yMin < 75:
                continue
            if yMin < 40 and txt in {
                "SIRA", "NO", "İL", "SAĞLIK", "TESİSİ", "ADI", "TÜRÜ", "ADRES", "TELEFON",
            }:
                continue
            words.append((yMin, yMax, xMin, xMax, txt))
        anchors = sorted(
            [w for w in words if w[2] < 92 and w[4].isdigit()],
            key=lambda w: w[0],
        )
        for ai, anc in enumerate(anchors):
            y_top = (anchors[ai - 1][1] + anc[0]) / 2.0 if ai > 0 else anc[0] - 25.0
            y_bot = (anc[1] + anchors[ai + 1][0]) / 2.0 if ai + 1 < len(anchors) else anc[1] + 25.0
            row_words = [w for w in words if y_top <= (w[0] + w[1]) / 2.0 < y_bot]
            cols: list[list[tuple[float, float, float, float, str]]] = [[] for _ in range(6)]
            for w in row_words:
                x = w[2]
                if x < 92:
                    c = 0
                elif x < 160:
                    c = 1
                elif x < 390:
                    c = 2
                elif x < 510:
                    c = 3
                elif x < 712:
                    c = 4
                else:
                    c = 5
                cols[c].append(w)
            fields = []
            for c_words in cols:
                c_words.sort(key=lambda w: (round(w[0] / 4.0), w[2]))
                fields.append(clean_ws(" ".join(w[4] for w in c_words)))
            il = normalize_province(fields[1])
            if not il or not fields[2]:
                continue
            records.append({
                "sira_no": fields[0],
                "il": il,
                "ad": fields[2],
                "tur_shgm": fields[3],
                "adres": fields[4],
                "telefon": fields[5],
            })
    return records


def classify_skrs(tur_adi: str, tipi: str, ad: str) -> tuple[str, str | None, bool, bool]:
    """
    Returns (kategori, sgk_hastane_turu, is_hospital_or_mc, is_ilave_ucret_scope).
    """
    tur = clean_ws(tur_adi)
    tip = clean_ws(tipi)
    ad_u = tr_upper(ad)

    if tur == "Özel Hastane":
        if "DİŞ" in tr_upper(tip) or "GÖZ" in tr_upper(tip) or "DOĞUM" in tr_upper(tip) or "KALP" in tr_upper(tip) or "ORTOPEDİ" in tr_upper(tip) or "RUH" in tr_upper(tip) or "FİZİK" in tr_upper(tip):
            sgk_t = "Özel - Dal Hastanesi"
        else:
            sgk_t = "Özel - Hastane"
        return ("ozel_hastane", sgk_t, True, True)

    if tur == "Vakıf Üniversitesi SUAM":
        if "DİŞ" in tr_upper(tip) or "DİŞ" in ad_u:
            return ("vakif_universitesi", "Vakıf Üniversite-Diş Hekimliği Fakültesi", True, True)
        return ("vakif_universitesi", "Vakıf Üniversite- Tıp Fakültesi Hastanesi", True, True)

    if tur == "Vakıf Üniversitesi+Özel":
        return ("vakif_universitesi", "Vakıf Üniversite-Tıp Fak. Hastanesi(Afilasyon)", True, True)

    if tur == "Tıp Fakültesi (Hastanesi Olmayan-Vakıf)":
        if "DİŞ" in ad_u:
            return ("vakif_universitesi", "Vakıf Üniversite-Diş Hekimliği Fakültesi", True, True)
        if "Tıp Merkezi" in tip:
            return ("tip_merkezi", "Özel - Tıp Merkezi", True, True)
        # Academic faculties without a hospital are not clinical hospitals
        return ("diger_vakif_fakulte", None, False, False)

    if tur == "Tıp Merkezi":
        if "TÜP BEBEK" in ad_u:
            return ("ozel_merkez", "Özel - Tüp Bebek Merkezi", True, True)
        if "GÖZ" in ad_u or "DAL MERKEZİ" in ad_u or "FİZİK TEDAVİ" in ad_u:
            return ("tip_merkezi", "Özel - Dal Merkezi", True, True)
        return ("tip_merkezi", "Özel - Tıp Merkezi", True, True)

    if tur in {"Diyaliz", "Diyaliz Merkezi", "DİYALİZ MERKEZİ"}:
        return ("ozel_merkez", "Özel - Diyaliz Merkezi", False, True)

    if tur == "FTR":
        return ("ozel_merkez", "Özel - Fizik Tedavi Rehabilitasyon Merkezi", False, True)

    if tur in {"Radyoloji", "Nükleer Tıp"}:
        if "ÖZEL" in ad_u or "Özel" in tip:
            return ("ozel_merkez", "Özel - Dal Merkezi", False, True)
        return ("diger_saglik_tesisi", None, False, False)

    if tur in {
        "DEVLET HASTANESİ",
        "ENTEGRE İLÇE HASTANESİ",
        "SB+SBÜ",
        "SB+Üniversite",
        "EĞİTİM HASTANESİ",
        "AĞIZ VE DİŞ SAĞLIĞI HASTANESİ",
        "FİZİK TED. ve REHABİLİTASYON HASTANESİ",
        "RUH SAĞLIĞI HASTALIKLARI HASTANESİ",
        "KADIN, DOĞUM VE ÇOCUK HAST. HASTANESİ",
        "GÖĞÜS HASTALIKLARI HASTANESİ",
        "MESLEK HASTALIKLARI HASTANESİ",
        "KEMİK HASTALIKLARI HASTANESİ",
        "LEPRA HASTANESİ",
        "ÇOCUK HASTALIKLARI HASTANESİ",
        "ONKOLOJİ HASTANESİ",
        "Belediye Bünyesinde Hastane",
        "Belediye Tıp Merkezi",
    }:
        return ("kamu_hastanesi", None, True, False)

    if tur in {"Devlet Üniversitesi SUAM", "Diş Hekimliği Fakültesi Hastanesi"}:
        return ("kamu_universitesi", None, True, False)

    return ("diger_saglik_tesisi", None, False, False)


def classify_shgm(tur_shgm: str, ad: str) -> tuple[str, str | None, bool, bool]:
    t = tr_upper(tur_shgm)
    ad_u = tr_upper(ad)
    if "VAKIF" in t or "ÖZEL ÜNİVERSİTE" in t:
        if "DİŞ" in ad_u:
            return ("vakif_universitesi", "Vakıf Üniversite-Diş Hekimliği Fakültesi", True, True)
        return ("vakif_universitesi", "Vakıf Üniversite- Tıp Fakültesi Hastanesi", True, True)
    if "ÖZEL TIP MERKEZİ" in t:
        if "TÜP BEBEK" in ad_u:
            return ("ozel_merkez", "Özel - Tüp Bebek Merkezi", True, True)
        if "GÖZ" in ad_u or "DAL MERKEZİ" in ad_u:
            return ("tip_merkezi", "Özel - Dal Merkezi", True, True)
        return ("tip_merkezi", "Özel - Tıp Merkezi", True, True)
    if "ÖZEL" in t:
        if "DİŞ" in t or "DİŞ" in ad_u or "GÖZ" in ad_u:
            return ("ozel_hastane", "Özel - Dal Hastanesi", True, True)
        return ("ozel_hastane", "Özel - Hastane", True, True)
    if "KAMU ÜNİVERSİTESİ" in t:
        return ("kamu_universitesi", None, True, False)
    return ("kamu_hastanesi", None, True, False)


def fetch_latest_raw() -> None:
    RAW_DIR.mkdir(parents=True, exist_ok=True)
    headers = {"User-Agent": "Mozilla/5.0 (compatible; IlaveUcretDataSync/1.0)"}

    print(f"Downloading SKRS Excel from {SKRS_EXCEL_URL} ...")
    req = urllib.request.Request(SKRS_EXCEL_URL, headers=headers)
    with urllib.request.urlopen(req, timeout=60) as resp:
        (RAW_DIR / "TeletipOnekListesi.xlsx").write_bytes(resp.read())

    for page_url, out_name in [
        (SHGM_HOSPITALS_PAGE, "hastanelerpdf.pdf"),
        (SHGM_MEDCENTERS_PAGE, "tip-merkezleripdf.pdf"),
    ]:
        print(f"Checking SHGM page {page_url} ...")
        req = urllib.request.Request(page_url, headers=headers)
        html = urllib.request.urlopen(req, timeout=60).read().decode("utf-8", errors="replace")
        m = re.search(r"https://dosyamerkez\.saglik\.gov\.tr/Eklenti/[^\"'<> ]+\.pdf[^\"'<> ]*", html)
        if not m:
            raise RuntimeError(f"Could not locate PDF link on {page_url}")
        pdf_url = m.group(0).replace("&amp;", "&")
        print(f"Downloading {out_name} from {pdf_url} ...")
        preq = urllib.request.Request(pdf_url, headers=headers)
        with urllib.request.urlopen(preq, timeout=60) as presp:
            (RAW_DIR / out_name).write_bytes(presp.read())


def find_match(shgm_rec: dict[str, str], candidates: list[dict[str, Any]]) -> dict[str, Any] | None:
    sig_compact, sig_tokens = compact_signature(shgm_rec["ad"])
    il_ascii = ascii_fold(shgm_rec["il"])
    sig_tokens_no_il = sig_tokens - {il_ascii}
    shgm_is_private = ("ozel" in ascii_fold(shgm_rec["tur_shgm"]) or "vakif" in ascii_fold(shgm_rec["tur_shgm"]))

    # 1. Exact compact name match in the same province (handles occasional PDF category typos like Adnan Menderes Üni.)
    for item in candidates:
        c_compact, c_tokens = item["_sig"]
        c_tokens_no_il = c_tokens - {il_ascii}
        if c_compact == sig_compact or (sig_tokens_no_il and len(sig_tokens_no_il) >= 2 and sig_tokens_no_il == c_tokens_no_il):
            return item

    # 2. High-precision token similarity match (same public/private polarity required)
    GENERIC_SINGLE = {"plus", "life", "clinic", "hospital", "med", "health", "care", "goz", "dis", "kadin", "dogum"}
    best_score = 0.0
    best_item = None
    for item in candidates:
        cand_is_private = item["kategori"] in {"ozel_hastane", "vakif_universitesi", "tip_merkezi", "ozel_merkez"}
        if shgm_is_private != cand_is_private:
            continue
        _, c_tokens = item["_sig"]
        c_tokens_no_il = c_tokens - {il_ascii}
        t1 = sig_tokens_no_il or sig_tokens
        t2 = c_tokens_no_il or c_tokens
        if not t1 or not t2:
            continue
        inter = len(t1 & t2)
        if inter == 0:
            continue
        jaccard = inter / len(t1 | t2)
        overlap = inter / min(len(t1), len(t2))
        if min(len(t1), len(t2)) == 1:
            token = next(iter(t1 & t2))
            if token in GENERIC_SINGLE or len(token) < 3:
                continue
            # Single-token exact brand match: require exact 1:1 or known unique institution token
            if t1 == t2:
                score = 0.95
            elif token in {"koc", "sada", "fizyomer", "kizilay", "yenimahalle", "meram", "ibnisina", "estetik", "ufuk", "koru", "okan"}:
                score = 0.80
            else:
                continue
        else:
            # Multi-token match: require high Jaccard so e.g. "Basaksehir Cam ve Sakura" never merges into "Basaksehir Devlet"
            score = 0.40 * overlap + 0.60 * jaccard
        if not item.get("saglik_turizmi_yetkili"):
            score += 0.01
        if score > best_score:
            best_score = score
            best_item = item

    if best_item is not None and best_score >= 0.72:
        return best_item
    return None


def write_csv(path: Path, rows: list[dict[str, Any]], fieldnames: list[str]) -> None:
    with path.open("w", encoding="utf-8-sig", newline="") as f:
        w = csv.DictWriter(f, fieldnames=fieldnames, extrasaction="ignore")
        w.writeheader()
        for r in rows:
            w.writerow(r)


def group_by_province(items: list[dict[str, Any]]) -> dict[str, list[dict[str, Any]]]:
    grouped: dict[str, list[dict[str, Any]]] = {p: [] for p in PROVINCES_81}
    for item in items:
        grouped[item["il"]].append(item)
    for p in PROVINCES_81:
        grouped[p].sort(key=lambda x: (x["kategori"], tr_sort_key(x["ad"])))
    return grouped


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--fetch", action="store_true", help="Download latest official SKRS & SHGM files before building")
    args = parser.parse_args()

    if args.fetch:
        fetch_latest_raw()

    skrs_path = RAW_DIR / "TeletipOnekListesi.xlsx"
    shgm_h_path = RAW_DIR / "hastanelerpdf.pdf"
    shgm_t_path = RAW_DIR / "tip-merkezleripdf.pdf"

    skrs_rows = read_xlsx(skrs_path)
    all_active_facilities: list[dict[str, Any]] = []
    by_province_all: dict[str, list[dict[str, Any]]] = defaultdict(list)

    for r in skrs_rows[1:]:
        if len(r) < 8 or r[7].strip().lower() != "aktif":
            continue
        il = normalize_province(r[2])
        if not il:
            continue  # skips YURT DIŞI
        kategori, sgk_turu, is_hosp, is_ilave = classify_skrs(r[5], r[4], r[1])
        item: dict[str, Any] = {
            "skrs_kodu": r[0],
            "ad": r[1],
            "il": il,
            "ilce": tr_upper(r[3]) if len(r) > 3 else "",
            "kategori": kategori,
            "tur_adi": r[5],
            "alt_tip": r[4],
            "sgk_hastane_turu_tahmini": sgk_turu or "",
            "adres": "",
            "telefon": "",
            "saglik_turizmi_yetkili": False,
            "guncelleme_tarihi": r[9] if len(r) > 9 else "",
            "kaynak": "SKRS",
            "_is_hospital_or_mc": is_hosp,
            "_is_ilave_ucret_scope": is_ilave,
            "_sig": compact_signature(r[1]),
        }
        all_active_facilities.append(item)
        by_province_all[il].append(item)

    # Enrich & augment with SHGM Health Tourism Authorized Hospitals & Medical Centers
    shgm_h_recs = parse_shgm_pdf(shgm_h_path)
    shgm_t_recs = parse_shgm_pdf(shgm_t_path)

    matched_count = 0
    added_count = 0
    for src_label, recs in [("SHGM_HASTANE", shgm_h_recs), ("SHGM_TIP_MERKEZI", shgm_t_recs)]:
        for rec in recs:
            cands = by_province_all.get(rec["il"], [])
            # Prefer matching hospital/medical-center records first
            primary_cands = [c for c in cands if c["_is_hospital_or_mc"] or c["_is_ilave_ucret_scope"]]
            m = find_match(rec, primary_cands) or find_match(rec, cands)
            if m is not None:
                matched_count += 1
                if not m["adres"] and rec["adres"]:
                    m["adres"] = rec["adres"]
                if not m["telefon"] and rec["telefon"]:
                    m["telefon"] = rec["telefon"]
                m["saglik_turizmi_yetkili"] = True
                if "SHGM" not in m["kaynak"]:
                    m["kaynak"] = f"{m['kaynak']}+SHGM"
            else:
                added_count += 1
                kategori, sgk_turu, is_hosp, is_ilave = classify_shgm(rec["tur_shgm"], rec["ad"])
                new_item: dict[str, Any] = {
                    "skrs_kodu": "",
                    "ad": tr_upper(rec["ad"]),
                    "il": rec["il"],
                    "ilce": "",
                    "kategori": kategori,
                    "tur_adi": rec["tur_shgm"],
                    "alt_tip": rec["tur_shgm"],
                    "sgk_hastane_turu_tahmini": sgk_turu or "",
                    "adres": rec["adres"],
                    "telefon": rec["telefon"],
                    "saglik_turizmi_yetkili": True,
                    "guncelleme_tarihi": "31.12.2026",
                    "kaynak": src_label,
                    "_is_hospital_or_mc": is_hosp,
                    "_is_ilave_ucret_scope": is_ilave,
                    "_sig": compact_signature(rec["ad"]),
                }
                all_active_facilities.append(new_item)
                by_province_all[rec["il"]].append(new_item)

    def strip_private(item: dict[str, Any]) -> dict[str, Any]:
        return {k: v for k, v in item.items() if not k.startswith("_")}

    hospitals_and_mc = [strip_private(x) for x in all_active_facilities if x["_is_hospital_or_mc"]]
    ilave_ucret_scope = [strip_private(x) for x in all_active_facilities if x["_is_ilave_ucret_scope"]]
    all_clean = [strip_private(x) for x in all_active_facilities]

    # Sort flat lists deterministically in Turkish alphabetical order
    sort_fn = lambda x: (tr_sort_key(x["il"]), x["kategori"], tr_sort_key(x["ad"]))
    hospitals_and_mc.sort(key=sort_fn)
    ilave_ucret_scope.sort(key=sort_fn)
    all_clean.sort(key=sort_fn)

    meta = {
        "olusturma_zamani_utc": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "kaynaklar": [
            {
                "ad": "T.C. Sağlık Bakanlığı SKRS — Teletıp Kurum Önek Listesi",
                "url": SKRS_EXCEL_URL,
                "guncelleme": "30.12.2026",
            },
            {
                "ad": "T.C. Sağlık Bakanlığı SHGM — Sağlık Turizmi Yetkili Hastaneler",
                "url": SHGM_HOSPITALS_PAGE,
                "guncelleme": "31.12.2026",
            },
            {
                "ad": "T.C. Sağlık Bakanlığı SHGM — Sağlık Turizmi Yetkili Tıp Merkezleri",
                "url": SHGM_MEDCENTERS_PAGE,
                "guncelleme": "31.12.2026",
            },
        ],
        "not": (
            "Liste T.C. Sağlık Bakanlığı resmi aktif kayıtlarından oluşturulmuştur. "
            "SGK ile sözleşmeli branş ve güncel ilave ücret oranı (%200/%0) bilgisi "
            "kurumlar bazında değişebildiğinden SGK/e-Devlet üzerinden teyit edilmelidir."
        ),
    }

    OUT_DIR.mkdir(parents=True, exist_ok=True)

    # 1. All hospitals + medical centers (public + private + university) by province
    hosp_grouped = group_by_province(hospitals_and_mc)
    hosp_json = {
        "meta": {
            **meta,
            "toplam_kurum": len(hospitals_and_mc),
            "il_sayisi": sum(1 for v in hosp_grouped.values() if v),
            "kategori_dagilimi": dict(Counter(x["kategori"] for x in hospitals_and_mc)),
        },
        "iller": hosp_grouped,
    }
    (OUT_DIR / "hastaneler_il_il.json").write_text(
        json.dumps(hosp_json, ensure_ascii=False, indent=2), encoding="utf-8"
    )

    csv_fields = [
        "il", "ilce", "ad", "kategori", "tur_adi", "alt_tip",
        "sgk_hastane_turu_tahmini", "skrs_kodu", "adres", "telefon",
        "saglik_turizmi_yetkili", "guncelleme_tarihi", "kaynak",
    ]
    write_csv(OUT_DIR / "hastaneler_il_il.csv", hospitals_and_mc, csv_fields)

    # 2. Private / Foundation University / Medical Center / Special Center list (ilave ücret scope)
    ilave_grouped = group_by_province(ilave_ucret_scope)
    ilave_json = {
        "meta": {
            **meta,
            "toplam_kurum": len(ilave_ucret_scope),
            "il_sayisi": sum(1 for v in ilave_grouped.values() if v),
            "kategori_dagilimi": dict(Counter(x["kategori"] for x in ilave_ucret_scope)),
            "sgk_tur_dagilimi": dict(Counter(x["sgk_hastane_turu_tahmini"] for x in ilave_ucret_scope)),
        },
        "iller": ilave_grouped,
    }
    (OUT_DIR / "ozel_ve_vakif_kurumlari_il_il.json").write_text(
        json.dumps(ilave_json, ensure_ascii=False, indent=2), encoding="utf-8"
    )
    write_csv(OUT_DIR / "ozel_ve_vakif_kurumlari_il_il.csv", ilave_ucret_scope, csv_fields)

    # 3. Full active SKRS+SHGM registry
    write_csv(OUT_DIR / "tum_aktif_saglik_tesisleri.csv", all_clean, csv_fields)

    print("=== BUILD SUMMARY ===")
    print(f"SHGM PDF records: {len(shgm_h_recs)} hospitals + {len(shgm_t_recs)} medical centers")
    print(f"Matched into SKRS (enriched adres/tel): {matched_count}")
    print(f"Added new from SHGM (missing in SKRS):  {added_count}")
    print(f"Total active facilities (81 provinces): {len(all_clean)}")
    print(f"Hospitals & Medical Centers:            {len(hospitals_and_mc)} ({hosp_json['meta']['il_sayisi']} provinces)")
    print(f"  Breakdown: {hosp_json['meta']['kategori_dagilimi']}")
    print(f"Ilave Ucret Scope (Ozel/Vakif/TM/Mrk):  {len(ilave_ucret_scope)} ({ilave_json['meta']['il_sayisi']} provinces)")
    print(f"  Breakdown: {ilave_json['meta']['kategori_dagilimi']}")


if __name__ == "__main__":
    main()
