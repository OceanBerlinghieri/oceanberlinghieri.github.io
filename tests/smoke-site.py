"""Check the real rendered Jekyll entry points without modifying source content."""

from html.parser import HTMLParser
import json
from pathlib import Path
import sys


class Page(HTMLParser):
    def __init__(self, path):
        super().__init__()
        self.cards = []
        self.hrefs = set()
        self.has_header = False
        self.feed(path.read_text(encoding="utf-8"))

    def handle_starttag(self, tag, attrs):
        values = dict(attrs)
        if tag == "header" and "portfolio-header" in values.get("class", ""):
            self.has_header = True
        if tag == "a" and "href" in values:
            self.hrefs.add(values["href"])
            if "data-post-card" in values:
                tags = json.loads(values["data-tags"]) or []
                self.cards.append((values["href"], tags))


root = Path(sys.argv[1])
pages = {
    name: Page(root / name / "index.html")
    for name in ("", "blog", "imaginarium", "notas_al_margen")
}
for page in pages.values():
    assert page.has_header, "Shared header missing"
    assert {"/", "/blog/", "/imaginarium/"} <= page.hrefs, "Navigation missing"

home = (root / "index.html").read_text(encoding="utf-8")
assert "Data Engineer" in home and "Sobre mí" in home and "Contacto" in home
assert "/images/rounded-logo.png" in home and "/images/logo.png" not in home
assert "Portfolio · Data Engineering" not in home
assert "Filtrar por etiqueta" in (root / "blog/index.html").read_text(encoding="utf-8") or not pages["blog"].cards
assert "Página no encontrada" in (root / "404.html").read_text(encoding="utf-8")
assert len(pages[""].cards) <= 3
assert all("/blog/engineering/" in url for url, _ in pages[""].cards)
assert all("/blog/engineering/" in url for url, _ in pages["blog"].cards)
assert all("/blog/notas_al_margen/" in url for url, _ in pages["notas_al_margen"].cards)
assert "/notas_al_margen/" in pages["imaginarium"].hrefs
assert (root / "assets/site.css").is_file()
assert (root / "assets/post-list.js").is_file()
assert (root / "assets/mermaid.js").is_file()
assert "/assets/mermaid.js" not in home, "Mermaid should load only on posts"
assert (root / "admin/index.html").is_file()
assert not (root / "tests").exists()
assert not (root / "node_modules").exists()
assert not (root / "Gemfile").exists()
assert not (root / "Gemfile.lock").exists()
for url, _ in pages["blog"].cards + pages["notas_al_margen"].cards:
    path = root / url.lstrip("/")
    if not path.is_file() and not (path / "index.html").is_file():
        # Jekyll may write a .html file for an extensionless permalink.
        from urllib.parse import unquote
        path = root / unquote(url).lstrip("/")
        assert path.is_file() or (path / "index.html").is_file() or path.with_suffix(".html").is_file(), url
print("Jekyll pages, category separation, links and published content checks passed.")

# The published Jekyll article must preserve Mermaid fences for the client renderer.
for path in root.glob("blog/**/*.html"):
    html = path.read_text(encoding="utf-8")
    if 'language-mermaid' in html:
        assert "/assets/mermaid.js" in html, f"Mermaid renderer missing from {path}"
