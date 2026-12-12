#!/usr/bin/env python3
"""
Static Site Configurator & SEO Injector for Pharmacy Website Template (Zamify)

Reads `data/pharmacy-config.json` and `data/medicines.json` and updates static
HTML files (`index.html`, `medicines.html`, `privacy-policy.html`, `disclaimer.html`,
`print-qr.html`), `robots.txt`, and `sitemap.xml` with crawlable metadata,
branding fallbacks, canonical links, and production LocalBusiness/Pharmacy JSON-LD.

Usage:
  python tools/build-site.py                 # Update files in current directory
  python tools/build-site.py --out ./dist    # Export a clean static deployment bundle to ./dist
"""

import argparse
import html
import json
import os
import re
import shutil
from datetime import date

HTML_PAGES = [
    "index.html",
    "medicines.html",
    "privacy-policy.html",
    "disclaimer.html",
    "print-qr.html",
]


def load_json(path):
    with open(path, "r", encoding="utf-8") as fh:
        return json.load(fh)


def format_template(tpl, mapping):
    out = tpl
    for k, v in mapping.items():
        out = out.replace("{" + k + "}", str(v or ""))
    return out


def build_pharmacy_schema(config, base_url):
    pharmacy = config.get("pharmacy", {})
    loc = config.get("location", {})
    contact = config.get("contact", {})

    schema = {
        "@context": "https://schema.org",
        "@type": "Pharmacy",
        "name": pharmacy.get("name", ""),
        "url": base_url,
        "address": {
            "@type": "PostalAddress",
            "streetAddress": loc.get("address", ""),
            "addressLocality": loc.get("city", ""),
            "addressRegion": loc.get("state", ""),
            "postalCode": loc.get("pinCode", ""),
            "addressCountry": "IN",
        },
    }
    if contact.get("phone"):
        schema["telephone"] = contact["phone"]
    if contact.get("hoursStructured"):
        schema["openingHours"] = contact["hoursStructured"]
    return schema


def replace_meta_tag(content, attr_name, attr_val, new_content):
    pattern = rf'(<meta\s+{attr_name}="{re.escape(attr_val)}"\s+content=")[^"]*(")'
    escaped = html.escape(new_content, quote=True)
    return re.sub(pattern, rf"\g<1>{escaped}\g<2>", content, count=1)


def update_html_file(filepath, config, page_name):
    with open(filepath, "r", encoding="utf-8") as fh:
        text = fh.read()

    demo_mode = bool(config.get("demoMode", True))
    seo = config.get("seo", {})
    is_indexable = (not demo_mode) and bool(seo.get("enableIndexing", False))

    pharmacy = config.get("pharmacy", {})
    loc = config.get("location", {})
    branding = config.get("branding", {})
    website = config.get("website", {})
    contact = config.get("contact", {})

    name = pharmacy.get("name", "Pharmacy")
    city = loc.get("city", "")
    state = loc.get("state", "Uttar Pradesh")
    base_url = (website.get("canonicalUrl") or "https://zamify.online/demo/aarogya-medicos").rstrip("/")

    page_suffix = "" if page_name == "index.html" else f"/{page_name}"
    page_canonical = f"{base_url}{page_suffix}" if page_suffix else f"{base_url}/"

    if demo_mode:
        title_map = {
            "index.html": f"{name} – Demonstration Pharmacy Website by {config.get('developer', {}).get('name', 'Zamify')}",
            "medicines.html": f"Complete Medicine Inventory – {name} (Demo)",
            "privacy-policy.html": f"Privacy Policy – {name} (Demo)",
            "disclaimer.html": f"Disclaimer – {name} (Demo)",
            "print-qr.html": f"Printable A5 Counter QR Display – {name} (Demo)",
        }
        desc_map = {
            "index.html": f"Demonstration pharmacy website for {name} in {city}, {state}.",
            "medicines.html": f"Published medicine availability list for {name} (demonstration data).",
            "privacy-policy.html": f"Privacy policy for {name} static pharmacy information website.",
            "disclaimer.html": f"Disclaimer and informational notices for {name}.",
            "print-qr.html": f"Print-ready A5 QR counter display for {name}.",
        }
    else:
        tpl_vars = {"name": name, "city": city, "state": state}
        home_title = format_template(
            seo.get("homeTitleTemplate", "{name} – Medical Store & Pharmacy in {city}"),
            tpl_vars,
        )
        home_desc = format_template(
            seo.get(
                "homeDescriptionTemplate",
                "Find published medicine availability, drug licence details, registered pharmacist information and contact details for {name} in {city}, {state}.",
            ),
            tpl_vars,
        )
        title_map = {
            "index.html": home_title,
            "medicines.html": f"Medicine Availability – {name} ({city})",
            "privacy-policy.html": f"Privacy Policy – {name}",
            "disclaimer.html": f"Disclaimer – {name}",
            "print-qr.html": f"Counter QR Display – {name}",
        }
        desc_map = {
            "index.html": home_desc,
            "medicines.html": f"Search published medicine inventory and availability status at {name}, {city}.",
            "privacy-policy.html": f"Privacy policy for {name} informational pharmacy website.",
            "disclaimer.html": f"Medical and stock availability disclaimer for {name}.",
            "print-qr.html": f"Printable counter QR poster for {name}.",
        }

    title = title_map.get(page_name, name)
    desc = desc_map.get(page_name, "")

    text = re.sub(r"<title>.*?</title>", f"<title>{html.escape(title)}</title>", text, count=1, flags=re.DOTALL)
    text = replace_meta_tag(text, "name", "description", desc)
    text = replace_meta_tag(
        text,
        "name",
        "robots",
        "index, follow" if (is_indexable and page_name != "print-qr.html") else "noindex, nofollow",
    )
    text = re.sub(
        r'(<link\s+rel="canonical"\s+href=")[^"]*(")',
        rf'\g<1>{html.escape(page_canonical, quote=True)}\g<2>',
        text,
        count=1,
    )

    # Update OG / Twitter tags on index.html
    text = replace_meta_tag(text, "property", "og:title", title)
    text = replace_meta_tag(text, "property", "og:description", desc)
    text = replace_meta_tag(text, "name", "twitter:title", title)
    text = replace_meta_tag(text, "name", "twitter:description", desc)
    if branding.get("ogImagePath"):
        text = replace_meta_tag(text, "property", "og:image", branding["ogImagePath"])
        text = replace_meta_tag(text, "name", "twitter:image", branding["ogImagePath"])

    # Update static fallback text inside HTML for crawlability without JS
    text = re.sub(
        r'(<span id="topbar-location">)[^<]*(</span>)',
        rf"\g<1>{html.escape(city + ', ' + state)}\g<2>",
        text,
    )
    text = re.sub(
        r'(<span id="topbar-hours">)[^<]*(</span>)',
        rf"\g<1>{html.escape(contact.get('hours', ''))}\g<2>",
        text,
    )
    text = re.sub(
        r'(<span id="footer-address">)[^<]*(</span>)',
        rf"\g<1>{html.escape(loc.get('address', '') + ' - ' + loc.get('pinCode', ''))}\g<2>",
        text,
    )

    # Inject or remove static JSON-LD structured data on index.html
    text = re.sub(
        r'\n?\s*<script id="pharmacy-structured-data" type="application/ld\+json">[\s\S]*?</script>',
        "",
        text,
    )
    if is_indexable and page_name == "index.html":
        schema_json = json.dumps(build_pharmacy_schema(config, f"{base_url}/"), indent=2, ensure_ascii=False)
        ld_block = f'\n  <script id="pharmacy-structured-data" type="application/ld+json">\n{schema_json}\n  </script>\n</head>'
        text = text.replace("</head>", ld_block, 1)

    with open(filepath, "w", encoding="utf-8") as fh:
        fh.write(text)


def update_robots_and_sitemap(target_dir, config, medicines_data):
    demo_mode = bool(config.get("demoMode", True))
    seo = config.get("seo", {})
    is_indexable = (not demo_mode) and bool(seo.get("enableIndexing", False))

    website = config.get("website", {})
    base_url = (website.get("canonicalUrl") or "https://zamify.online/demo/aarogya-medicos").rstrip("/")
    lastmod = medicines_data.get("metadata", {}).get("lastConfirmedDate") or date.today().isoformat()

    robots_path = os.path.join(target_dir, "robots.txt")
    if is_indexable:
        robots_txt = (
            "User-agent: *\n"
            "Allow: /\n"
            "Disallow: /print-qr.html\n\n"
            f"Sitemap: {base_url}/sitemap.xml\n"
        )
    else:
        robots_txt = (
            "# Demonstration mode enabled — set demoMode=false and seo.enableIndexing=true for production.\n"
            "User-agent: *\n"
            "Disallow: /\n"
        )
    with open(robots_path, "w", encoding="utf-8") as fh:
        fh.write(robots_txt)

    sitemap_urls = [
        (f"{base_url}/", "1.0"),
        (f"{base_url}/medicines.html", "0.8"),
        (f"{base_url}/privacy-policy.html", "0.4"),
        (f"{base_url}/disclaimer.html", "0.4"),
    ]
    url_entries = "\n".join(
        f"  <url>\n    <loc>{html.escape(loc)}</loc>\n    <lastmod>{html.escape(lastmod)}</lastmod>\n    <priority>{prio}</priority>\n  </url>"
        for loc, prio in sitemap_urls
    )
    sitemap_xml = f'<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n{url_entries}\n</urlset>\n'
    with open(os.path.join(target_dir, "sitemap.xml"), "w", encoding="utf-8") as fh:
        fh.write(sitemap_xml)


def copy_project_to_out(src_dir, out_dir):
    if os.path.exists(out_dir):
        shutil.rmtree(out_dir)
    os.makedirs(out_dir, exist_ok=True)
    for item in os.listdir(src_dir):
        if item in {".git", "node_modules", "__pycache__", os.path.basename(out_dir), "tools"}:
            continue
        s = os.path.join(src_dir, item)
        d = os.path.join(out_dir, item)
        if os.path.isdir(s):
            shutil.copytree(s, d)
        else:
            shutil.copy2(s, d)


def main():
    parser = argparse.ArgumentParser(description="Inject pharmacy configuration & SEO into static HTML.")
    parser.add_argument("--root", default=".", help="Project root directory (default: current directory)")
    parser.add_argument("--out", default="", help="Optional output directory to export a clean deployable site")
    args = parser.parse_args()

    root_dir = os.path.abspath(args.root)
    config = load_json(os.path.join(root_dir, "data", "pharmacy-config.json"))
    medicines_data = load_json(os.path.join(root_dir, "data", "medicines.json"))

    target_dir = os.path.abspath(args.out) if args.out else root_dir
    if args.out:
        copy_project_to_out(root_dir, target_dir)

    for page in HTML_PAGES:
        p = os.path.join(target_dir, page)
        if os.path.exists(p):
            update_html_file(p, config, page)

    update_robots_and_sitemap(target_dir, config, medicines_data)

    mode_label = "DEMO (noindex)" if config.get("demoMode", True) else "PRODUCTION"
    print(f"Static build complete in '{target_dir}' [{mode_label}] for '{config.get('pharmacy', {}).get('name', '')}'.")


if __name__ == "__main__":
    main()
