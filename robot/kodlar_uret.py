#!/usr/bin/env python3
"""İş Yatırım fetch çıktısındaki `market` dizisinden site/data/kodlar.json üretir (tüm BIST kodları).
Kullanım: python3 robot/kodlar_uret.py veri.json [cikti=site/data/kodlar.json]"""
import json, os, sys

kaynak = sys.argv[1]
kok = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
cikti = sys.argv[2] if len(sys.argv) > 2 else os.path.join(kok, "site", "data", "kodlar.json")
d = json.load(open(kaynak, encoding="utf-8"))
satirlar, gorulen = [], set()
for kod, ad, sektor, kap, fk, _fdfavok, _fdsat, pddd, donem in d["market"]:
    if kod in gorulen:
        continue
    gorulen.add(kod)
    satirlar.append([kod, ad, sektor, kap, fk, pddd, donem])
satirlar.sort(key=lambda x: x[0])
json.dump({"asOf": d["asOf"], "kaynak": "İş Yatırım Temel Değerler ve Oranlar",
           "alanlar": ["kod", "ad", "sektor", "fiyat", "fk", "pddd", "donem"], "hisseler": satirlar},
          open(cikti, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
print(f"{len(satirlar)} hisse → {cikti}")
