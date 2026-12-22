"""Unit tests for sitemap page metadata validation."""
import json
import tempfile
import unittest
from pathlib import Path
from xml.etree import ElementTree

from build_site import verify_sitemap_pages


SITE = "https://www.aiforqa.org"


class SitemapValidationTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.output = Path(self.temp.name)
        (self.output / "index.html").write_text(
            f'<html><head><link rel="canonical" href="{SITE}/"></head></html>',
            encoding="utf-8",
        )

    def tearDown(self):
        self.temp.cleanup()

    def sitemap(self, loc=f"{SITE}/"):
        return ElementTree.ElementTree(ElementTree.fromstring(
            f'<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'
            f'<url><loc>{loc}</loc></url></urlset>'
        ))

    def test_accepts_directory_index_with_matching_canonical_and_no_robots_meta(self):
        verify_sitemap_pages(self.output, self.sitemap())

    def test_rejects_missing_canonical(self):
        (self.output / "index.html").write_text("<html><head></head></html>", encoding="utf-8")
        with self.assertRaisesRegex(ValueError, "exactly one canonical"):
            verify_sitemap_pages(self.output, self.sitemap())

    def test_rejects_duplicate_canonical(self):
        (self.output / "index.html").write_text(
            f'<link rel="canonical" href="{SITE}/">'
            f'<link rel="canonical" href="{SITE}/">',
            encoding="utf-8",
        )
        with self.assertRaisesRegex(ValueError, "exactly one canonical"):
            verify_sitemap_pages(self.output, self.sitemap())

    def test_rejects_canonical_mismatch(self):
        (self.output / "index.html").write_text(
            f'<link rel="canonical" href="{SITE}/about.html">',
            encoding="utf-8",
        )
        with self.assertRaisesRegex(ValueError, "mismatch"):
            verify_sitemap_pages(self.output, self.sitemap())

    def test_rejects_generic_and_crawler_specific_noindex(self):
        for meta in (
            '<meta name="robots" content="index, noindex">',
            '<meta name="googlebot" content="noindex">',
        ):
            with self.subTest(meta=meta):
                (self.output / "index.html").write_text(
                    f'<link rel="canonical" href="{SITE}/">{meta}',
                    encoding="utf-8",
                )
                with self.assertRaisesRegex(ValueError, "noindex directive"):
                    verify_sitemap_pages(self.output, self.sitemap())

    def test_validates_article_markup(self):
        markup = {"@type": "Article", "headline": "Quality & review",
                  "mainEntityOfPage": {"@id": f"{SITE}/"}}
        for data, error in (
            (json.dumps(markup), None),
            ("{", "Invalid JSON-LD"),
            (json.dumps({**markup, "headline": "Different"}), "visible H1"),
            (json.dumps({**markup, "mainEntityOfPage": f"{SITE}/about.html"}), "its canonical"),
        ):
            with self.subTest(error=error):
                (self.output / "index.html").write_text(
                    f'<link rel="canonical" href="{SITE}/">'
                    f'<script type="application/ld+json">{data}</script>'
                    '<h1>Quality &amp; <span>review</span></h1>',
                    encoding="utf-8",
                )
                if error:
                    with self.assertRaisesRegex(ValueError, error):
                        verify_sitemap_pages(self.output, self.sitemap())
                else:
                    verify_sitemap_pages(self.output, self.sitemap())


if __name__ == "__main__":
    unittest.main()
