"""Copy public website assets and verify the Pages artifact."""
import re
import shutil
import sys
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import unquote, urljoin, urlsplit
from xml.etree import ElementTree

ROOT = Path(__file__).resolve().parents[1]
ROOT_FILES = """
404.html CNAME about.html ads.txt affiliate-disclosure.html articles.html
best-of.html case-studies.html cookie-policy.html disclaimer.html glossary.html
downloads/audit-trail-reconciliation.csv
index.html learn.html news.html post.html practice-guides.html privacy-policy.html
qa-news.xml references.html resources.html robots.txt script.js search.html
site-search.js sitemap.xml styles.css tags.html terms-and-conditions.html
""".split()
PUBLIC_EXTENSIONS = {
    "articles": {".html"},
    "assets": {".svg", ".png", ".jpg", ".jpeg", ".webp", ".js", ".woff2"},
    "data": {".json"},
    "tools": {".html", ".docx", ".pdf", ".csv"},
}
AD_LOADER = re.compile(
    r'<script\b[^>]*\bsrc="https://pagead2\.googlesyndication\.com/pagead/js/'
    r'adsbygoogle\.js[^"]*"[^>]*>\s*</script>\s*',
    re.I,
)


SITE = "https://www.aiforqa.org/"
LINK_ATTRIBUTES = {"a": "href", "link": "href", "img": "src", "script": "src"}


class PageLinks(HTMLParser):
    def __init__(self):
        super().__init__()
        self.links = []

    def handle_starttag(self, tag, attrs):
        value = dict(attrs).get(LINK_ATTRIBUTES.get(tag))
        if value:
            self.links.append(value)


def public_target(output, url):
    target = unquote(url.path).lstrip("/")
    if not target or target.endswith("/"):
        target += "index.html"
    return output / target


def verify_links(output):
    missing = []
    for page in sorted(output.rglob("*.html")):
        relative = page.relative_to(output).as_posix()
        parser = PageLinks()
        parser.feed(page.read_text(encoding="utf-8"))
        for link in parser.links:
            url = urlsplit(urljoin(SITE + relative, link))
            if url.hostname not in {"www.aiforqa.org", "aiforqa.org"}:
                continue
            if not public_target(output, url).is_file():
                missing.append(f"{relative} links to missing {url.path}")
    if missing:
        raise ValueError("\n".join(missing))


def build(output):
    output.mkdir()
    paths = [ROOT / name for name in ROOT_FILES]
    for directory, extensions in PUBLIC_EXTENSIONS.items():
        paths += sorted(
            path for path in (ROOT / directory).iterdir()
            if path.is_file() and path.suffix.lower() in extensions
        )

    for source in paths:
        destination = output / source.relative_to(ROOT)
        destination.parent.mkdir(exist_ok=True)
        if source.suffix == ".html":
            html = AD_LOADER.sub("", source.read_text(encoding="utf-8"))
            if "adsbygoogle.js" in html:
                raise ValueError(f"Unexpected advertising loader: {source.name}")
            if "googletagmanager.com/gtag/js" in html:
                raise ValueError(f"Analytics must load through visitor preferences: {source.name}")
            destination.write_text(html, encoding="utf-8")
        else:
            shutil.copyfile(source, destination)

    sitemap = ElementTree.parse(output / "sitemap.xml")
    for loc in sitemap.getroot().findall(".//{*}loc"):
        url = urlsplit(loc.text)
        if url.hostname != "www.aiforqa.org" or not public_target(output, url).is_file():
            raise ValueError(f"Sitemap URL missing from public output: {loc.text}")
    verify_links(output)
    print(f"Verified public output: {len(paths)} files")


if __name__ == "__main__":
    build(Path(sys.argv[1]))
