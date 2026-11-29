"""One-time patch that applied the SEO head tags and link clean-up to the hand-written pages.
Kept for reference; re-running it is safe (every step checks before it changes anything)."""
import json, re, html, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SITE = "https://www.sundaywaterct.com"
OG_IMAGE = f"{SITE}/assets/opt/og-image.jpg"
PHONE = "+1-475-241-4486"

PAGES = {
    "index.html": dict(
        path="/",
        title="Connecticut Water Testing & Filtration | Sunday Water Co.",
        desc="Free in-home water tests, whole-house filters, softeners and reverse osmosis for Connecticut homes. Check your town's water. Installed by licensed CT plumbers.",
    ),
    "about.html": dict(
        path="/about",
        title="About Sunday Water Co. | Connecticut Water Treatment",
        desc="Sunday makes water treatment straightforward for Connecticut homeowners, and puts 10% of annual profits toward clean drinking water for communities in need.",
    ),
    "book.html": dict(
        path="/book",
        title="Book a Free In-Home Water Test in Connecticut | Sunday",
        desc=None,
    ),
    "sources.html": dict(
        path="/sources",
        title="Sources for Our Water Quality Figures | Sunday Water Co.",
        desc="Every study and dataset behind the water-quality figures on the Sunday Water Co. site: EPA, CDC/ATSDR, EWG, AWWA and peer-reviewed PFAS research.",
    ),
    "start.html": dict(path="/start", title=None, desc=None, robots="noindex, follow"),
    "plan.html": dict(path="/plan", title=None, desc=None, robots="noindex, follow"),
}

# Internal links: point straight at the clean URL so no visit or crawl pays a 308 redirect.
LINK_MAP = [
    (r'href="index\.html#', 'href="/#'),
    (r'href="index\.html"', 'href="/"'),
    (r'href="(about|book|start|sources)\.html', r'href="/\1'),
    (r'action="start\.html"', 'action="/start"'),
]


def esc(s):
    return html.escape(s, quote=True)


def head_block(page, title, desc):
    url = SITE + page["path"]
    lines = [f'<link rel="canonical" href="{url}">']
    if page.get("robots"):
        lines.append(f'<meta name="robots" content="{page["robots"]}">')
    else:
        lines += [
            '<meta property="og:type" content="website">',
            '<meta property="og:site_name" content="Sunday Water Co.">',
            '<meta property="og:locale" content="en_US">',
            f'<meta property="og:title" content="{esc(title)}">',
            f'<meta property="og:description" content="{esc(desc)}">',
            f'<meta property="og:url" content="{url}">',
            f'<meta property="og:image" content="{OG_IMAGE}">',
            '<meta property="og:image:width" content="1200">',
            '<meta property="og:image:height" content="630">',
            '<meta property="og:image:alt" content="Sunday Water Co. wordmark over an engraving of the Connecticut countryside">',
            '<meta name="twitter:card" content="summary_large_image">',
        ]
    return "\n  ".join(["<!-- SEO -->"] + lines + ["<!-- /SEO -->"])


def faq_jsonld(src):
    items = re.findall(r"<summary>(.*?)</summary>\s*<p>(.*?)</p>", src, re.S)
    return {
        "@type": "FAQPage",
        "@id": f"{SITE}/#faq",
        "mainEntity": [
            {"@type": "Question", "name": html.unescape(q.strip()),
             "acceptedAnswer": {"@type": "Answer", "text": html.unescape(re.sub(r"<[^>]+>", "", a).strip())}}
            for q, a in items
        ],
    }


def home_jsonld(src):
    graph = [
        {
            "@type": "HomeAndConstructionBusiness",
            "@id": f"{SITE}/#business",
            "name": "Sunday Water Co.",
            "alternateName": "Sunday",
            "url": f"{SITE}/",
            "logo": f"{SITE}/assets/opt/sunday-wordmark.png",
            "image": OG_IMAGE,
            "description": "Water testing and filtration for Connecticut homes: free in-home water tests, whole-house sediment and carbon filters, water softeners and reverse osmosis, installed by licensed Connecticut plumbers.",
            "telephone": PHONE,
            "priceRange": "Free in-home water test",
            "address": {"@type": "PostalAddress", "addressRegion": "CT", "addressCountry": "US"},
            "areaServed": {"@type": "State", "name": "Connecticut", "sameAs": "https://en.wikipedia.org/wiki/Connecticut"},
            "knowsAbout": ["Water testing", "Water filtration", "Water softeners", "Reverse osmosis",
                           "Private well water", "PFAS", "Hard water"],
            "makesOffer": [
                {"@type": "Offer", "price": "0", "priceCurrency": "USD",
                 "itemOffered": {"@type": "Service", "name": "Free in-home water test",
                                 "description": "A technician tests your tap at home for hardness, iron, chlorine and more, and walks you through the results."}},
                {"@type": "Offer", "itemOffered": {"@type": "Service", "name": "Essential: whole-house sediment and carbon filtration"}},
                {"@type": "Offer", "itemOffered": {"@type": "Service", "name": "Soft: whole-house water softener"}},
                {"@type": "Offer", "itemOffered": {"@type": "Service", "name": "Complete: water softener plus reverse osmosis at the kitchen tap"}},
            ],
        },
        {
            "@type": "WebSite",
            "@id": f"{SITE}/#website",
            "url": f"{SITE}/",
            "name": "Sunday Water Co.",
            "publisher": {"@id": f"{SITE}/#business"},
            "inLanguage": "en-US",
        },
        faq_jsonld(src),
    ]
    return '<script type="application/ld+json">\n' + json.dumps({"@context": "https://schema.org", "@graph": graph}, ensure_ascii=False, indent=1) + "\n  </script>"


def patch(fname, page):
    p = ROOT / fname
    src = p.read_text()
    orig = src

    if page.get("title"):
        src = re.sub(r"<title>.*?</title>", f"<title>{esc(page['title'])}</title>", src, count=1)
    if page.get("desc"):
        src = re.sub(r'<meta name="description" content="[^"]*">',
                     f'<meta name="description" content="{esc(page["desc"])}">', src, count=1)
    # Drop the old robots tag; head_block writes the one we want.
    src = re.sub(r'\n\s*<meta name="robots" content="[^"]*">', "", src)

    title = html.unescape(re.search(r"<title>(.*?)</title>", src, re.S).group(1))
    dm = re.search(r'<meta name="description" content="([^"]*)">', src)
    desc = html.unescape(dm.group(1)) if dm else ""

    src = re.sub(r"\n\s*<!-- SEO -->.*?<!-- /SEO -->", "", src, flags=re.S)
    anchor = dm.group(0) if dm else re.search(r"<title>.*?</title>", src).group(0)
    src = src.replace(anchor, anchor + "\n  " + head_block(page, title, desc), 1)

    for pat, rep in LINK_MAP:
        src = re.sub(pat, rep, src)

    # Wordmark: 85 KB 741px PNG -> 17 KB 470px PNG (shown at most 235px wide).
    src = src.replace('src="assets/sunday-wordmark.png?v=2"', 'src="assets/opt/sunday-wordmark.png?v=3"')

    if fname == "index.html":
        src = re.sub(r'\n\s*<script type="application/ld\+json">.*?</script>', "", src, flags=re.S)
        src = src.replace("</head>", "  " + home_jsonld(src) + "\n</head>", 1)
        # Start the LCP image (hero engraving) with the HTML instead of after the CSS.
        preload = '<link rel="preload" as="image" href="assets/opt/hero-1920.avif" type="image/avif" fetchpriority="high">'
        if preload not in src:
            src = src.replace('<link rel="stylesheet" href="styles.css', preload + '\n  <link rel="stylesheet" href="styles.css', 1)
        # H1: keep the brand line, lead with what and where.
        old_h1 = '<h1 class="clear-display sunday-in">\n        <span>Good water.</span>'
        new_h1 = '<h1 class="clear-display sunday-in">\n        <span class="hero-kicker clear-caps">Connecticut water testing &amp; filtration</span>\n        <span>Good water.</span>'
        if "hero-kicker" not in src:
            assert old_h1 in src, "hero H1 markup changed"
            src = src.replace(old_h1, new_h1, 1)
        # Below-the-fold art: lazy, and WebP (10 KB vs 86 KB each).
        for n in ("essential", "soft", "complete"):
            src = src.replace(f'class="price-art" src="assets/price-{n}.png"',
                              f'class="price-art" src="assets/opt/price-{n}.webp" loading="lazy" decoding="async"')
        # Poster: use the same plate.webp drop.js loads, so the browser fetches it once, not jpg + webp.
        src = src.replace('<img class="drop-poster" src="assets/drop/plate.jpg"',
                          '<img class="drop-poster" src="assets/drop/plate.webp" loading="lazy" decoding="async"')
        # Footer: links to the new town pages.
        foot = '<a href="/sources" class="clear-navlink" style="text-decoration: none">Sources</a>'
        if 'href="/water"' not in src:
            assert foot in src
            src = src.replace(foot, '<a href="/water" class="clear-navlink" style="text-decoration: none">Town water reports</a>\n          ' + foot, 1)

    if src != orig:
        p.write_text(src)
    print(f"{fname:14} {'patched' if src != orig else 'unchanged'}  title={len(title)}ch desc={len(desc)}ch")


if __name__ == "__main__":
    for f, pg in PAGES.items():
        patch(f, pg)
