#!/usr/bin/env python3
"""Ensure the search sitemap contains exactly the public, self-canonical HTML routes."""
from pathlib import Path
from html.parser import HTMLParser
from urllib.parse import urlsplit
import subprocess
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parents[1]
BASE = "https://iconic.onl"
NS = "{http://www.sitemaps.org/schemas/sitemap/0.9}"

class Head(HTMLParser):
    def __init__(self):
        super().__init__()
        self.canon = []
        self.excluded = False
    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == "link" and "canonical" in a.get("rel", "").lower().split():
            self.canon.append(a.get("href"))
        if tag == "meta":
            if a.get("name", "").lower() in ("robots", "googlebot"):
                self.excluded |= "noindex" in a.get("content", "").lower()
            self.excluded |= a.get("http-equiv", "").lower() == "refresh"

def route(path):
    return BASE + "/" + (path[:-len("index.html")] if path.endswith("index.html") else path)

files = subprocess.check_output(["git", "ls-files", "*.html"], cwd=ROOT, text=True).splitlines()
expected = set()
for name in files:
    parser = Head()
    parser.feed((ROOT / name).read_text(encoding="utf-8"))
    url = route(name)
    if not parser.excluded and parser.canon == [url]:
        expected.add(url)
locs = [el.text for el in ET.parse(ROOT / "sitemap.xml").iter(NS + "loc")]
actual = set(locs)
assert len(locs) == len(actual), "Duplicate sitemap URLs"
assert actual == expected, f"Missing: {sorted(expected-actual)}; unexpected: {sorted(actual-expected)}"
assert f"Sitemap: {BASE}/sitemap.xml" in (ROOT / "robots.txt").read_text()
print(f"PASS: {len(actual)} public canonical HTML URLs; no redirects, noindex or machine-only entries.")
