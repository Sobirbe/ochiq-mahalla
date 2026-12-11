"""Checks for the nationwide Open Budget matching and the per-district gate (research/openbudget/national_match.py).
Synthetic fixtures only; nothing here is published. Run: python3 research/test_openbudget_national.py"""
import csv, json, sys, tempfile
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent / "openbudget"))
import national_match as NM  # noqa: E402

fails = 0


def ok(name, cond, info=""):
    global fails
    print(("PASS " if cond else "FAIL ") + name + ("" if cond else f"  {info}"))
    fails += 0 if cond else 1


# District keys: look-alike Cyrillic letters, apostrophes, shaxri/shahri, kind kept.
ok("cyrillic look-alike A", NM.dkey("Аngren shahri") == NM.dkey("Angren shahri"))
ok("Cyrillic district = Latin district", NM.dname("Мирзо Улуғбек тумани") == NM.dname("Mirzo Ulugʻbek tumani"))
ok("city kind kept without a space", NM.dname("Yangiyoʻlshahri") != NM.dname("Yangiyoʻl tumani") and NM.dname("Янгийўл шаҳри") == NM.dname("Yangiyoʻlshahri"))
ok("Shahrisabz tumani is a district, not a city", NM.dname("Shahrisabz tumani") == NM.dname("Шаҳрисабз тумани") != NM.dname("Шаҳрисабз шаҳри"))
ok("initials offered only", NM.CW.initials("Алишер Навоий", "A.Navoiy") and not NM.CW.initials("Алишер Навоий", "Navoiy"))
ok("MFY in Cyrillic and Karakalpak w", NM.CW.norm('Соҳил" МФЙ') == NM.CW.norm("Soxil") and NM.CW.norm("Наврўз") == NM.CW.norm("Navrwz MFY"))
ok("apostrophes", NM.dkey("Boʼka tumani") == NM.dkey("Boʻka tumani"))
ok("shaxri = shahri", NM.dkey("Yangiyo'l shaxri") == NM.dkey("Yangiyoʻl shahri"))
ok("city and district differ", NM.dkey("Bekobod shahri") != NM.dkey("Bekobod tumani"))
ok("region key", NM.rkey("Toshkent viloyati") == NM.rkey("Toshkent viloyati") and NM.rkey("Toshkent shahri") != NM.rkey("Toshkent viloyati"))

W_F = ["official_id", "uuid", "board_id", "year", "season", "region_id", "region", "district_id", "district", "ob_quarter_id", "ob_quarter", "category",
       "description", "stage", "vote_count", "requested_amount_uzs", "granted_amount_uzs", "is_partnership", "deputy_project", "created_date", "official_url", "retrieved_at"]


def run(winners, envelope, quarters):
    tmp = Path(tempfile.mkdtemp())
    nat = tmp / "national"; nat.mkdir()
    (nat / "districts.json").write_text(json.dumps({"regions": {"regions": [{"id": 14, "title": "Toshkent viloyati"}]},
                                                    "districts": [{"id": 197, "title": "Toshkent tumani", "region_id": 14},
                                                                  {"id": 999, "title": "Xayoliy tumani", "region_id": 14}]}))
    (nat / "quarters.json").write_text(json.dumps({"197": quarters}))
    with (nat / "winners.csv").open("w", newline="") as f:
        w = csv.DictWriter(f, fieldnames=W_F, lineterminator="\n"); w.writeheader()
        for r in winners:
            w.writerow({k: r.get(k, "") for k in W_F})
    (nat / "envelope.json").write_text(json.dumps(envelope))
    (nat / "seasons.json").write_text(json.dumps([{"id": 53, "year": 2026, "season": 1}]))
    names = [["900001", "Chigʻatoy", "1727265"], ["900002", "Navroʻz", "1727265"]]
    (tmp / "names.json").write_text(json.dumps(names)); (tmp / "mergers.json").write_text(json.dumps({"ids": {}}))
    (tmp / "meta.json").write_text(json.dumps({"districts": {"1727265": ["Toshkent tumani", "toshkent_region", 12],
                                                             "1727259": ["Yangiyoʻl tumani", "toshkent_region", 12]}}))
    NM.OUT_DIR = tmp
    import contextlib, io
    with contextlib.redirect_stdout(io.StringIO()):
        summ = NM.main(tmp / "names.json", tmp / "mergers.json", nat, tmp / "meta.json")
    with (tmp / "openbudget_district_status.csv").open() as f:
        st = {r["ob_district_id"]: r for r in csv.DictReader(f)}
    with (tmp / "openbudget_review.csv").open() as f:
        rv = list(csv.DictReader(f))
    return summ, st, rv


Q = [{"id": 1, "title": "Чиғатой", "status": "ACTIVE"}, {"id": 2, "title": "Наврўз", "status": "ACTIVE"}]
base = dict(year=2026, season=1, district_id=197, region_id=14, category="Ички йўлларни таъмирлаш", is_partnership="False")
good = [dict(base, official_id="a1", ob_quarter_id="1", ob_quarter="Чиғатой", granted_amount_uzs="900", deputy_project="False"),
        dict(base, official_id="a2", ob_quarter_id="2", ob_quarter="Наврўз", granted_amount_uzs="100", deputy_project="True")]
env_ok = {"seasons": ["2026-1"], "districts": {"197": {"2026-1": {"budgetSum": 1000, "deputyBudgetSum": 100, "partnershipBudgetSum": 0, "totalBudgetSum": 1100}}}}

s, st, rv = run(good, env_ok, Q)
ok("clean district goes live", st["197"]["status"] == "live", st["197"])
ok("district absent from Ochiq Mahalla is held for review", st["999"]["status"] == "held" and any(r["kind"] == "district" for r in rv))

s, st, rv = run(good, {"seasons": ["2026-1"], "districts": {"197": {"2026-1": {"budgetSum": 800, "deputyBudgetSum": 100, "partnershipBudgetSum": 0, "totalBudgetSum": 900}}}}, Q)
ok("winners above the envelope: published with the overshoot noted", st["197"]["status"] == "live" and "2026-1:" in st["197"]["envelope_over"] and any(r["kind"] == "envelope" for r in rv))

s, st, rv = run(good, {"seasons": ["2026-1"], "districts": {"197": {"2026-1": {"budgetSum": 1000, "deputyBudgetSum": 150, "partnershipBudgetSum": 0, "totalBudgetSum": 1150}}}}, Q)
ok("deputies within their quota: live", st["197"]["status"] == "live")
s, st, rv = run(good, {"seasons": ["2026-1"], "districts": {"197": {"2026-1": {"budgetSum": 1000, "deputyBudgetSum": 50, "partnershipBudgetSum": 0, "totalBudgetSum": 1050}}}}, Q)
ok("deputies above their quota: noted, listed for review", st["197"]["status"] == "live" and "MISMATCH" in st["197"]["envelope"])

s, st, rv = run(good, {"seasons": [], "districts": {}}, Q)
ok("no published envelope: reported, not a failure", st["197"]["status"] == "live" and st["197"]["envelope"] == "not available")

s, st, rv = run(good + [dict(good[0])], env_ok, Q)
ok("identical repeat counts once", st["197"]["status"] == "live" and s["exact_duplicates_dropped"] == 1)
s, st, rv = run(good + [dict(good[0], granted_amount_uzs="901")], env_ok, Q)
ok("same ID with different contents: held", st["197"]["status"] == "held" and st["197"]["duplicates"] == "1")

odd = good + [dict(base, official_id="a3", ob_quarter_id="3", ob_quarter="Янги ҳаёт", granted_amount_uzs="0", deputy_project="False")]
s, st, rv = run(odd, env_ok, Q)
ok("project in an unmatched mahalla: district published, project not linked, listed for review", st["197"]["status"] == "live" and st["197"]["projects_open"] == "1" and any(r["ob_quarter_id"] == "3" for r in rv))

s, st, rv = run(good[:1] + [dict(good[1], granted_amount_uzs="")], env_ok, Q)
ok("missing granted amount is not taken as zero", "granted amount missing" in st["197"]["envelope"] and "MISMATCH" not in st["197"]["envelope"])

s, st, rv = run([], env_ok, Q)
ok("no listed winners: held", st["197"]["status"] == "held")

# Location: projects whose monitoring points fall in a map mahalla with no match of its own place their Open Budget
# mahalla there; points outside the district, or in a mahalla that already has a match, do not.
def run_loc(points_by_id, taken_name="Chigʻatoy"):
    import contextlib, io
    tmp = Path(tempfile.mkdtemp()); nat = tmp / "national"; nat.mkdir(); bd = tmp / "boundaries"; bd.mkdir()
    sq = lambda x0, y0: {"type": "Polygon", "coordinates": [[[x0, y0], [x0 + .01, y0], [x0 + .01, y0 + .01], [x0, y0 + .01], [x0, y0]]]}
    (bd / "1727265.json").write_text(json.dumps({"type": "FeatureCollection", "features": [
        {"type": "Feature", "properties": {"id": "900001"}, "geometry": sq(69.20, 41.20)},
        {"type": "Feature", "properties": {"id": "900002"}, "geometry": sq(69.21, 41.20)}]}))
    (nat / "districts.json").write_text(json.dumps({"regions": {"regions": [{"id": 14, "title": "Toshkent viloyati"}]},
                                                    "districts": [{"id": 197, "title": "Toshkent tumani", "region_id": 14}]}))
    (nat / "quarters.json").write_text(json.dumps({"197": [{"id": 1, "title": "Чиғатой"}, {"id": 5, "title": "Янги номли"}]}))
    W = [dict(base, official_id="a1", ob_quarter_id="1", ob_quarter="Чиғатой", granted_amount_uzs="9", deputy_project="False")]
    W += [dict(base, official_id=f"n{i}", ob_quarter_id="5", ob_quarter="Янги номли", granted_amount_uzs="9", deputy_project="False") for i in range(3)]
    with (nat / "winners.csv").open("w", newline="") as f:
        w = csv.DictWriter(f, fieldnames=W_F, lineterminator="\n"); w.writeheader(); [w.writerow({k: r.get(k, "") for k in W_F}) for r in W]
    with (nat / "monitoring.csv").open("w", newline="") as f:
        w = csv.writer(f, lineterminator="\n"); w.writerow(["official_id", "latitude", "longitude"])
        for oid, ps in points_by_id.items():
            for x, y in ps:
                w.writerow([oid, y, x])
    (nat / "seasons.json").write_text("[]"); (nat / "envelope.json").write_text(json.dumps({"seasons": [], "districts": {}}))
    (tmp / "names.json").write_text(json.dumps([["900001", taken_name, "1727265"], ["900002", "Boshqa", "1727265"]]))
    (tmp / "mergers.json").write_text(json.dumps({"ids": {}}))
    (tmp / "meta.json").write_text(json.dumps({"districts": {"1727265": ["Toshkent tumani", "toshkent_region", 12]}}))
    NM.OUT_DIR = tmp
    with contextlib.redirect_stdout(io.StringIO()):
        NM.main(tmp / "names.json", tmp / "mergers.json", nat, tmp / "meta.json", bd)
    with (tmp / "openbudget_mahalla_crosswalk.csv").open() as f:
        return {r["ob_quarter_id"]: r for r in csv.DictReader(f) if r["ob_quarter_id"]}


inside2 = (69.215, 41.205); inside1 = (69.205, 41.205); away = (70.5, 40.5)
cw = run_loc({"n0": [inside2], "n1": [inside2, inside2], "n2": [inside1]})
ok("2 of 3 projects in a free mahalla: located", cw["5"]["method"] == "located" and cw["5"]["om_mahalla_ids"] == "900002", cw["5"])
cw = run_loc({"n0": [inside2], "n1": [inside1], "n2": [away]})
ok("split votes: not located", cw["5"]["method"] != "located")
cw = run_loc({"n0": [inside1], "n1": [inside1]})
ok("points in a mahalla that already has a match: not located", cw["5"]["method"] != "located")
cw = run_loc({"n0": [away], "n1": [away]})
ok("points outside the district: not located", cw["5"]["method"] != "located")

print("FAILED", fails) if fails else print("ALL PASS")
sys.exit(1 if fails else 0)
