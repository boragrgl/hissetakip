#!/usr/bin/env python3
"""Siteyi hazırlar.
- site/data/sonuc.json : robotun çıktısı (repoda yayınlanan site bunu fetch ile okur)
- site/hisse-takip.html : veri gömülü tek dosya (yan panel / artifact için)
Kullanım: python3 robot/build_site.py site/data/sonuc.json site
"""
import json, os, shutil, sys

src, site = sys.argv[1], (sys.argv[2] if len(sys.argv) > 2 else "site")
os.makedirs(os.path.join(site, "data"), exist_ok=True)
dst = os.path.join(site, "data", "sonuc.json")
if os.path.abspath(src) != os.path.abspath(dst):
    shutil.copyfile(src, dst)
html = open(os.path.join(site, "hisseler.html"), encoding="utf-8").read()
data = json.dumps(json.load(open(src, encoding="utf-8")), ensure_ascii=False).replace("</", "<\\/")
css = open(os.path.join(site, "stil.css"), encoding="utf-8").read()
html = html.replace('<link rel="stylesheet" href="stil.css">', "<style>\n" + css + "\n</style>", 1)
kodlar = json.dumps(json.load(open(os.path.join(site, "data", "kodlar.json"), encoding="utf-8")), ensure_ascii=False).replace("</", "<\\/")
ortak = open(os.path.join(site, "ortak.js"), encoding="utf-8").read()
html = html.replace('<script src="ortak.js"></script>', "<script>window.HT_LISTE=\"\"</script>\n<script>\n" + ortak + "\n</script>", 1)
html = html.replace("<script>\n{", "<script>window.__TA_DATA__=" + data + ";window.__TA_KODLAR__=" + kodlar + ";</script>\n<script>\n{", 1)
open(os.path.join(site, "hisse-takip.html"), "w", encoding="utf-8").write(html)
print("ok", os.path.join(site, "hisse-takip.html"))
