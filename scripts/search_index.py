"""Build the public Search registry from the same lists readers can browse."""
import json
import re
from collections import Counter
from dataclasses import dataclass, field
from html.parser import HTMLParser
from urllib.parse import quote, unquote, urljoin, urlsplit


@dataclass
class Element:
    tag: str
    attrs: dict = field(default_factory=dict)
    children: list = field(default_factory=list)

    def find(self, match):
        for child in self.children:
            if isinstance(child, Element):
                if match(child):
                    yield child
                yield from child.find(match)

    def classes(self):
        return self.attrs.get("class", "").split()

    def text(self):
        return "".join(c.text() if isinstance(c, Element) else c for c in self.children)


class Document(HTMLParser):
    void = set("area base br col embed hr img input link meta param source track wbr".split())

    def __init__(self, path):
        super().__init__()
        self.root = Element("")
        self.stack = [self.root]
        self.feed(path.read_text(encoding="utf-8"))
        self.close()

    def handle_starttag(self, tag, attrs):
        node = Element(tag, dict(attrs))
        self.stack[-1].children.append(node)
        if tag not in self.void:
            self.stack.append(node)

    def handle_startendtag(self, tag, attrs):
        self.stack[-1].children.append(Element(tag, dict(attrs)))

    def handle_endtag(self, tag):
        for i in range(len(self.stack) - 1, 0, -1):
            if self.stack[i].tag == tag:
                del self.stack[i:]
                break

    def handle_data(self, data):
        self.stack[-1].children.append(data)


def first_text(node, match, default=""):
    match_node = next(node.find(match), None)
    return match_node.text().strip() if match_node else default


def build_index(public, site):
    articles = json.loads((public / "data/posts.json").read_text(encoding="utf-8"))
    records = []
    for post in articles:
        if not post["published"]:
            continue
        slug = post["slug"]
        if not re.fullmatch(r"[a-z0-9]+(?:-[a-z0-9]+)*", slug):
            raise ValueError(f"Invalid published article slug: {slug!r}")
        records.append(dict(id=f"article:{slug}", type="article", title=post["title"],
                            summary=post.get("summary", ""), category=post.get("category", "Article"),
                            tags=post.get("tags", []), url=f"/articles/{slug}.html"))

    tools = Document(public / "tools/index.html").root
    directory = next(tools.find(lambda n: n.tag == "section" and n.attrs.get("aria-label") == "Tools"))
    tool_records = {}
    for card in directory.find(lambda n: n.tag == "a" and "card" in n.classes()):
        url = urlsplit(urljoin(site + "tools/", card.attrs["href"]))
        if url.netloc != urlsplit(site).netloc or not url.path.startswith("/tools/") or url.fragment or url.query:
            raise ValueError(f"Invalid tool directory link: {url.geturl()}")
        if url.path in tool_records:
            raise ValueError(f"Duplicate tool directory link: {url.path}")
        slug = url.path.removeprefix("/tools/").removesuffix(".html")
        tool_records[url.path] = dict(
            id=f"tool:{slug}", type="tool", url=url.path, tags=[],
            title=first_text(card, lambda n: "cardTitle2" in n.classes() or n.tag in {"h2", "h3"}),
            summary=first_text(card, lambda n: n.tag == "p"),
            category=first_text(card, lambda n: set(n.classes()) & {"badge", "badge2"}, "Tool"),
        )
    # The introductory decision cards point to tools already in the directory.
    # Retain their discovery terms without showing a second result for the same tool.
    chooser = next(tools.find(lambda n: n.attrs.get("aria-labelledby") == "choose-ai-tool"), None)
    if chooser:
        for card in chooser.find(lambda n: "card" in n.classes()):
            anchor = next(card.find(lambda n: n.tag == "a" and "href" in n.attrs), None)
            if anchor:
                target = urlsplit(urljoin(site + "tools/", anchor.attrs["href"]))
                if target.netloc == urlsplit(site).netloc and target.path in tool_records:
                    tool_records[target.path]["tags"].extend(
                        n.text().strip() for n in card.find(lambda n: n.tag in {"h2", "h3", "p", "a"})
                    )
    records.extend(tool_records.values())

    news = Document(public / "news.html").root
    main = next(news.find(lambda n: n.tag == "main"))
    body = next(main.find(lambda n: "articleContent" in n.classes()))
    for section in body.find(lambda n: n.tag == "section" and "aria-labelledby" in n.attrs):
        identifier = section.attrs["aria-labelledby"]
        heading = next(section.find(lambda n: n.attrs.get("id") == identifier), None)
        if not heading or not identifier:
            raise ValueError(f"Missing news heading: {identifier!r}")
        paragraphs = list(section.find(lambda n: n.tag == "p"))
        records.append(dict(id=f"news:{identifier}", type="news", title=heading.text().strip(),
                            summary=paragraphs[1].text().strip() if len(paragraphs) > 1 else "",
                            category="Regulatory updates", tags=[], url="/news.html#" + quote(identifier, safe="")))

    ids = set()
    counts = Counter(record["type"] for record in records)
    if set(counts) != {"article", "tool", "news"}:
        raise ValueError(f"Missing search content category: {counts}")
    for record in records:
        if record["id"] in ids:
            raise ValueError(f"Duplicate search ID: {record['id']}")
        ids.add(record["id"])
        if not record["title"].strip() or not all(isinstance(tag, str) for tag in record["tags"]):
            raise ValueError(f"Invalid search listing: {record['id']}")
        path = public / unquote(urlsplit(record["url"]).path).lstrip("/")
        if not path.is_file():
            raise ValueError(f"Missing public search destination: {record['url']}")
    data = dict(version=1, counts=counts, items=records)
    (public / "data/search-index.json").write_text(
        json.dumps(data, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8"
    )
    print("Verified Search index: " + ", ".join(f"{counts[k]} {k}" for k in ("article", "tool", "news")))
