# AI for QA Content Guide

Primary article content must be crawlable static HTML, not JavaScript-injected content. The current publishing model uses article pages, tool landing pages, and the regulatory news page.

## Publishing structure

```text
/articles/<slug>.html       # Full article page
/articles.html              # Article index
/data/posts.json            # Article metadata and related-card data
/tools/<slug>.html          # Downloadable tool landing page
/tools/<file>               # PDF/DOCX companion files
/tools/index.html           # Tool directory
/news.html                   # Dated regulatory updates and related resources
/sitemap.xml                # Canonical URLs for search engines
```

`/resources.html` is retained as a legacy redirect to `/references.html`; link directly to the reference library. Do not use the retired `/pdfs/` or `/posts/` paths for new content unless the repository architecture is deliberately changed and reviewed.

## Add an article

1. Create `/articles/<slug>.html` using the current article template.
2. Add the article to `articles.html` and the matching topic sections on `tags.html`. Update the topic counts and link from the relevant guide or tool where useful.
3. Add its title, summary, category, date, reading time, publication state, and useful tags to `data/posts.json`.
4. Add the canonical URL to `sitemap.xml`.
5. If providing a PDF or DOCX companion, store it under `/tools/` and link it from the article. Do not create a download link without a matching file.
6. Check the article's citations, canonical URL, robots directive, headings, responsive layout, and related links.

## Add a downloadable tool

1. Create a useful explanatory landing page at `/tools/<slug>.html`.
2. Store the PDF/DOCX file under `/tools/` and add a working download link on the landing page.
3. Add the landing-page card to `/tools/index.html` and its canonical URL to `sitemap.xml`.
4. Keep the download available to readers even if search engines choose not to index the binary file.

## Legacy routes

- `post.html?p=<slug>` redirects to `/articles/<slug>.html`.
- `best-of.html` redirects to `/articles.html`.
- `/resources.html` redirects to `/references.html` as a legacy entry point; the regulatory reference library lives at `/references.html`.
- Older mixed-case, spaced, or underscore article filenames are redirect aliases to their lowercase canonical article URLs. Keep them only to preserve existing incoming links; each alias must use a permanent redirect, `noindex,follow`, and stay out of the sitemap and internal navigation.

Retain these only to preserve useful incoming links. New pages should link directly to canonical article/tool landing pages.


## Regulatory reference library

- Keep entries linked to official agency or ICH sources.
- Label regulations, final guidance, discussion papers, and harmonized guidelines accurately; do not describe nonbinding guidance as law.
- Include each source’s jurisdiction and scope, plus a page-level review date.
- Verify the source’s current version and regional applicability before publishing edits.

## Add a regulatory news update

- Add a dated update to `news.html` with a stable heading ID, a link to the original source, the document's status, and what it means for QA readers.
- Link to a related guide or tool when it helps readers apply the update.
- Site search reads the news sections directly. Verify the new heading appears in a News-filtered search and links back to the correct section.
- Update the news page's sitemap modification date when its public content changes. Check the public page and sitemap after deployment.
