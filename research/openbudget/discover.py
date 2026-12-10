"""Open Budget source discovery (read-only): which data requests does the public portal itself make?

Opens a handful of public pages of new.openbudget.uz in a headless browser, as a visitor would, and records every
XHR/fetch request the site makes: URL, method, status, content type, the JSON keys of the response and one sample
record. No login, no voting, no form submission. Fields that could identify people (phone, passport, names of
voters/authors, tokens) are redacted before anything is written. A pause between pages keeps the load small.

Usage: python3 research/openbudget/discover.py   (writes research/openbudget/discovery/)
"""
import json, re, time, pathlib, hashlib
from datetime import datetime, timezone
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright

OUT = pathlib.Path("research/openbudget/discovery"); OUT.mkdir(parents=True, exist_ok=True)
SUFFIX = "_6"
PAGES = [
    "https://new.openbudget.uz/uz/initiative-budget/moderation-result/53",
    "https://new.openbudget.uz/uz/neighborhood-budget/my-neighborhood",
]
FILTERS = {"https://new.openbudget.uz/uz/initiative-budget/moderation-result/53": ["Toshkent viloyati", "Toshkent tumani"],
           "https://new.openbudget.uz/uz/neighborhood-budget/my-neighborhood": ["Toshkent viloyati", "Toshkent tumani", "Авлиё ота"]}
# Reference lists small enough to keep whole (no personal data in them).
FULL = ("/api/v1/boards", "/api/v1/regions", "/api/v1/districts", "/api/v1/initiative-categories")
PII = re.compile(r"phone|tel|passport|pinfl|jshshir|inn|email|token|password|author|fio|full_?name|first_?name|last_?name|middle|birth|address_?home|voter|user", re.I)


def redact(x, depth=0):
    if isinstance(x, dict):
        return {k: ("<redacted>" if PII.search(k) else redact(v, depth + 1)) for k, v in list(x.items())[:60]}
    if isinstance(x, list):
        return [redact(v, depth + 1) for v in x[:2]]
    if isinstance(x, str) and len(x) > 300:
        return x[:300] + "…"
    return x


def keys(x, prefix=""):
    out = set()
    if isinstance(x, dict):
        for k, v in x.items():
            out.add(prefix + k); out |= keys(v, prefix + k + ".")
    elif isinstance(x, list) and x:
        out |= keys(x[0], prefix + "[]."); out.add(prefix.rstrip(".") + "[] (len %d)" % len(x))
    return out


def main():
    seen, log = {}, []
    with sync_playwright() as p:
        b = p.chromium.launch()
        pg = b.new_page(user_agent="Mozilla/5.0 (OchiqMahalla research; read-only discovery)", locale="uz-UZ")

        def on_response(r):
            req = r.request
            if req.resource_type not in ("xhr", "fetch"):
                return
            u = r.url
            entry = {"url": u, "method": req.method, "status": r.status, "type": r.headers.get("content-type", ""), "from_page": pg.url,
                     "query": urlparse(u).query, "post": (req.post_data or "")[:400] if req.method != "GET" else ""}
            try:
                if "json" in entry["type"]:
                    body = r.json()
                    entry["keys"] = sorted(keys(body))[:200]
                    entry["sample"] = redact(body)
                    if any(u.split("?")[0].endswith(f) for f in FULL):
                        entry["full"] = body
                    entry["bytes"] = len(json.dumps(body))
            except Exception as e:
                entry["error"] = str(e)[:200]
            key = req.method + " " + u.split("?")[0]
            seen.setdefault(key, 0); seen[key] += 1
            if seen[key] <= 3:
                log.append(entry)
        pg.on("response", on_response)
        visited = []
        for u in PAGES:
            try:
                pg.goto(u, wait_until="networkidle", timeout=60000)
                time.sleep(4)
                try:
                    visited.append({"page": u, "form_html": pg.eval_on_selector("main", "e=>e.innerHTML")[:6000]})
                except Exception as e:
                    visited.append({"page": u, "form_html_error": str(e)[:200]})
                for label, ph in zip(FILTERS.get(u, []), ["Viloyatni tanlang", "Tuman/Shahar", "Mahallani tanlang"]):
                    try:
                        pg.get_by_text(ph, exact=False).first.click(timeout=5000); time.sleep(1.5)
                        opt = pg.get_by_text(label, exact=False)
                        n = opt.count()
                        target = None
                        for i in range(n):
                            if opt.nth(i).is_visible():
                                target = opt.nth(i)
                        if target is not None:
                            target.click(timeout=5000); time.sleep(5)
                        visited.append({"filter": label, "options_found": n, "clicked": target is not None, "url": pg.url})
                    except Exception as e:
                        visited.append({"filter": label, "error": str(e)[:300]})
                for tab in ["O'tdi", "O'tmadi", "Tanlovdan o'tgan", "Tanlovdan o'tmagan", "Rad etilgan", "Qabul qilingan", "Mahalla budjet", "Tashabbusli budjet", "Boshqa tadbirlar", "Daromadlar", "Xarajatlar"]:
                    try:
                        n = pg.evaluate("""t=>{const els=[...document.querySelectorAll('button,a,div,span,li,p')].filter(e=>e.children.length<4&&(e.textContent||'').trim().startsWith(t));
                          const el=els.sort((a,b)=>a.textContent.length-b.textContent.length)[0];if(!el)return 0;(el.closest('button,a,[role=tab],li,div[class*=step],div[class*=stage]')||el).click();return els.length}""", tab)
                        time.sleep(4); visited.append({"tab": tab, "matches": n, "url": pg.url})
                    except Exception as e:
                        visited.append({"tab": tab, "error": str(e)[:200]})
                links = [a for a in pg.eval_on_selector_all("a[href]", "els=>els.map(e=>e.href)") if "openbudget.uz" in a]
                visited.append({"page": u, "final": pg.url, "title": pg.title(), "links": sorted(set(links))[:80],
                                "text": pg.inner_text("body")[:1500]})
            except Exception as e:
                visited.append({"page": u, "error": str(e)[:300]})
            time.sleep(3)
        proj = [l for v in visited for l in v.get("links", []) if re.search(r"/(initiative|project|offer|application)[^/]*/\d+", l)]
        for u in proj[:3]:
            try:
                pg.goto(u, wait_until="networkidle", timeout=60000); time.sleep(4)
                visited.append({"page": u, "final": pg.url, "title": pg.title(), "text": pg.inner_text("body")[:1500]})
            except Exception as e:
                visited.append({"page": u, "error": str(e)[:300]})
            time.sleep(3)
        b.close()
    now = datetime.now(timezone.utc).isoformat()
    (OUT / f"requests{SUFFIX}.json").write_text(json.dumps({"checked_at": now, "requests": log, "counts": seen}, ensure_ascii=False, indent=1))
    (OUT / f"pages{SUFFIX}.json").write_text(json.dumps({"checked_at": now, "pages": visited}, ensure_ascii=False, indent=1))
    lines = [f"# Open Budget discovery ({now})", "", "| Method | Endpoint | Status | Type | Calls |", "|---|---|---|---|---|"]
    for k, n in sorted(seen.items()):
        e = next(x for x in log if (x["method"] + " " + x["url"].split("?")[0]) == k)
        lines.append(f"| {e['method']} | {e['url'].split('?')[0]} | {e['status']} | {e['type'][:30]} | {n} |")
    (OUT / f"README{SUFFIX}.md").write_text("\n".join(lines) + "\n")
    print("\n".join(lines))


if __name__ == "__main__":
    main()
