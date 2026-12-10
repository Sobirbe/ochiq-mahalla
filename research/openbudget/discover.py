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
SUFFIX = "_2"
PAGES = [
    "https://new.openbudget.uz/uz/initiative-budget/active-initiatives/53/73983503-49a7-448e-9267-e5b83ee804ed",
    "https://new.openbudget.uz/uz/initiative-budget/execution-budget",
    "https://new.openbudget.uz/uz/initiative-budget/reports",
    "https://new.openbudget.uz/uz/initiative-budget/moderation-result/53",
    "https://new.openbudget.uz/uz/neighborhood-budget/general-info",
    "https://new.openbudget.uz/uz/neighborhood-budget/my-neighborhood",
    "https://new.openbudget.uz/uz/neighborhood-budget/fund-expenditure-reports",
    "https://new.openbudget.uz/uz/initiative-budget/active-initiatives/53",
]
# On the season page, choose a region and district through the page's own filters, as a reader would.
FILTERS = {"https://new.openbudget.uz/uz/initiative-budget/active-initiatives/53": ["Toshkent viloyati", "Toshkent tumani"]}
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
                for label in FILTERS.get(u, []):
                    try:
                        boxes = pg.locator("input[role=combobox], .multiselect, [class*=select] input, [class*=Select]")
                        clicked = False
                        for i in range(min(boxes.count(), 6)):
                            try:
                                boxes.nth(i).click(timeout=3000); time.sleep(1)
                                opt = pg.get_by_text(label, exact=True)
                                if opt.count():
                                    opt.first.click(timeout=3000); clicked = True; time.sleep(4); break
                                pg.keyboard.press("Escape")
                            except Exception:
                                pass
                        visited.append({"filter": label, "clicked": clicked, "url": pg.url})
                    except Exception as e:
                        visited.append({"filter": label, "error": str(e)[:200]})
                for tab in ["G'oliblar", "Tanlovdan o'tmaganlar", "Ovoz berish", "2 - bosqich"]:
                    try:
                        t_ = pg.get_by_text(tab, exact=False)
                        if t_.count():
                            t_.first.click(timeout=3000); time.sleep(3)
                    except Exception:
                        pass
                # Follow the first two project links on a board page, as a reader would.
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
