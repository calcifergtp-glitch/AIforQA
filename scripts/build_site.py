"""Copy public website assets and verify the Pages artifact."""
import json
import re
import shutil
import sys
from collections import Counter
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import unquote, urljoin, urlsplit
from xml.etree import ElementTree

from search_index import build_index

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


class ArticleCards(HTMLParser):
    def __init__(self):
        super().__init__()
        self.urls = Counter()

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag == "a" and "data-article-card" in attrs:
            href = attrs.get("href")
            if not href:
                raise ValueError("Articles card is missing its link")
            url = urlsplit(urljoin(SITE + "articles.html", href))
            if url.hostname != urlsplit(SITE).hostname or url.query or url.fragment:
                raise ValueError(f"Noncanonical Articles card link: {href}")
            self.urls[unquote(url.path)] += 1


def verify_article_discovery(output):
    """Keep the static Articles directory in sync with Search's published list."""
    posts = json.loads((output / "data/posts.json").read_text(encoding="utf-8"))
    catalog = Counter(
        f"/articles/{post['slug']}.html" for post in posts if post.get("published")
    )
    cards = ArticleCards()
    cards.feed((output / "articles.html").read_text(encoding="utf-8"))
    duplicates = sorted({url for counts in (catalog, cards.urls)
                         for url, count in counts.items() if count > 1})
    missing = sorted(catalog.keys() - cards.urls.keys())
    extra = sorted(cards.urls.keys() - catalog.keys())
    if duplicates or missing or extra:
        raise ValueError(
            f"Articles/Search mismatch: missing cards={missing}; "
            f"cards not in published index={extra}; duplicates={duplicates}"
        )
    print(f"Verified Articles/Search parity: {len(catalog)} published articles")



class SitemapPageMetadata(HTMLParser):
    """Collect indexability metadata for a sitemap HTML page."""

    def __init__(self):
        super().__init__()
        self.canonicals = []
        self.noindex_directives = []
        self.headings = []
        self.structured_data = []
        self.capture = None
        self.parts = []

    def handle_starttag(self, tag, attrs):
        attrs = {key.lower(): value for key, value in attrs}
        if tag.lower() == "link" and "canonical" in (attrs.get("rel") or "").lower().split():
            self.canonicals.append(attrs.get("href"))

        if tag == "h1" or (tag == "script" and attrs.get("type") == "application/ld+json"):
            self.capture = tag
            self.parts = []

        if tag.lower() == "meta":
            name = (attrs.get("name") or "").strip().lower()
            content = attrs.get("content") or ""
            is_robots_meta = (
                name == "robots" or name.endswith("bot")
                or name.startswith("googlebot-") or name.startswith("bingbot-")
            )
            if is_robots_meta and re.search(r"(?<![\w-])noindex(?![\w-])", content, re.I):
                self.noindex_directives.append((name, content))


    def handle_data(self, data):
        if self.capture:
            self.parts.append(data)

    def handle_endtag(self, tag):
        if tag != self.capture:
            return
        value = "".join(self.parts)
        if tag == "h1":
            self.headings.append(" ".join(value.split()))
        else:
            self.structured_data.append(value)
        self.capture = None


def verify_article_markup(page, url):
    for source in page.structured_data:
        try:
            data = json.loads(source)
        except json.JSONDecodeError as error:
            raise ValueError(f"Invalid JSON-LD on {url}: {error}") from error
        if not isinstance(data, dict) or data.get("@type") not in ("Article", "NewsArticle", "BlogPosting"):
            continue
        headline = data.get("headline")
        if not isinstance(headline, str) or page.headings != [" ".join(headline.split())]:
            raise ValueError(f"Article headline must match the visible H1: {url}")
        entity = data.get("mainEntityOfPage")
        if isinstance(entity, dict):
            entity = entity.get("@id")
        if entity is not None and entity != url:
            raise ValueError(f"Article mainEntityOfPage must match its canonical: {url}")


def verify_sitemap_pages(output, sitemap):
    """Ensure every listed page exists, self-canonicalizes, and is indexable."""
    for loc in sitemap.getroot().findall(".//{*}loc"):
        value = (loc.text or "").strip()
        url = urlsplit(value)
        if url.scheme != "https" or url.hostname != "www.aiforqa.org" or url.query or url.fragment:
            raise ValueError(f"Invalid sitemap page URL: {value}")

        target = public_target(output, url)
        if not target.is_file():
            raise ValueError(f"Sitemap URL missing from public output: {value}")
        if target.suffix.lower() != ".html":
            raise ValueError(f"Sitemap URL does not resolve to an HTML page: {value}")

        page = SitemapPageMetadata()
        page.feed(target.read_text(encoding="utf-8"))
        verify_article_markup(page, value)
        if len(page.canonicals) != 1:
            raise ValueError(
                f"Sitemap page must have exactly one canonical: {value} "
                f"(found {len(page.canonicals)})"
            )
        if page.canonicals[0] != value:
            raise ValueError(
                f"Sitemap/canonical mismatch: {value} declares {page.canonicals[0]!r}"
            )
        if page.noindex_directives:
            raise ValueError(
                f"Sitemap page has a noindex directive: {value} "
                f"({page.noindex_directives})"
            )

def build(output):
    output.mkdir()
    paths = [ROOT / name for name in ROOT_FILES]
    for directory, extensions in PUBLIC_EXTENSIONS.items():
        paths += sorted(
            path for path in (ROOT / directory).iterdir()
            if path.is_file() and path.suffix.lower() in extensions
        )

    # Regenerate the public registry; the checked-in copy serves branch-backed Pages.
    paths = [source for source in paths if source != ROOT / "data/search-index.json"]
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
    verify_sitemap_pages(output, sitemap)
    verify_links(output)
    verify_article_discovery(output)
    build_index(output, SITE)
    print(f"Verified public output: {len(paths) + 1} files")


if __name__ == "__main__":
    build(Path(sys.argv[1]))
