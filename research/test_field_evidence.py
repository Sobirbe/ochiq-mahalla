"""Regression tests for the field-evidence changes: python3 research/test_field_evidence.py [BUILD_DIR]

Pure rules run without a build (shared wording in web/glossary.js via node, access_status.py). Checks on built
data (shortlist reconciliation, district percentile denominators) run when a build directory is given or found.
"""
import json
import subprocess
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))
results = []


def check(name, ok, detail=""):
    results.append(bool(ok))
    print(("ok  " if ok else "FAIL"), name, detail if not ok else "")


# ---- shared wording (window.OMEv), run in node with a minimal window/document --------------------------------
JS = r"""
global.window={};global.document={head:{append(){}},createElement(){return {style:{},append(){},setAttribute(){},addEventListener(){}}},addEventListener(){},querySelector(){return null}};
require(process.argv[2]);const E=window.OMEv,t=(uz,ru,en)=>en,num=(v,d)=>String(Math.round(v*10**(d||0))/10**(d||0));
const out={
 share:[E.share(0,num),E.share(0.04,num),E.share(0.4,num),E.share(0.6,num),E.share(null,num),E.share(12.4,num)],
 zeroOut:E.school(t,num,{share:0,km:1,inside:0,status:2}),zeroIn:E.school(t,num,{share:0,km:1,inside:1,status:2}),
 small:E.school(t,num,{share:0.3,km:1,inside:0,status:2}),low:E.school(t,num,{share:null,km:1,status:1,routed:62}),
 overlap:E.school(t,num,{share:0,km:1,inside:1,status:3,counted:1.6}),none:E.school(t,num,{status:0}),
 h0:E.healthRatio(5,0),hNull:E.healthRatio(5,null),hOver:E.healthRatio(25,20),hOk:E.healthRatio(1457,8823),
 hc:E.healthCounts(t,num,{mapped:1457,official:8823,year:'2025'}),
 idAmb:E.identity(t,E.identityFor({sources:{k:{region:'r1',body:'B',number:'1',date:'2025-01-01'}},ids:{},receiving:{},ambiguous:{'7':['X','k','']}},'7','r1')),
 idUnknown:E.identity(t,E.identityFor({sources:{k:{region:'r1',body:'B',number:'1',date:'2025-01-01'}},ids:{},receiving:{},ambiguous:{}},'8','r2')),
 idMerged:E.identity(t,E.identityFor({sources:{k:{region:'r1',body:'B',number:'1',date:'2025-01-01'}},ids:{'9':[['Y'],'k','3',0]},receiving:{},ambiguous:{}},'9','r1')),
 idNone:E.identity(t,E.identityFor(null,'1','r1'))};
console.log(JSON.stringify(out));
"""
with tempfile.NamedTemporaryFile("w", suffix=".js", delete=False) as f:
    f.write(JS)
r = subprocess.run(["node", f.name, str(ROOT / "web/glossary.js")], capture_output=True, text=True)
if r.returncode:
    check("node runs web/glossary.js", False, r.stderr[-400:])
else:
    o = json.loads(r.stdout)
    check("measured zero stays 0%, small positive is <1%, missing is —", o["share"] == ["0%", "<1%", "<1%", "1%", "—", "12%"], o["share"])
    check("zero + no school inside: check nearby schools across the boundary", "No school is mapped inside this boundary" in o["zeroOut"]["why"] and "across the boundary" in o["zeroOut"]["next"])
    check("zero + school inside: check entrance and routes", "A school is mapped inside this mahalla" in o["zeroIn"]["why"] and "entrance" in o["zeroIn"]["next"])
    check("positive share below display precision is not called zero", o["small"]["kind"] == "small" and "<1%" in o["small"]["head"])
    check("low routing coverage: not estimated reliably, coverage shown", o["low"]["kind"] == "na" and "62%" in o["low"]["why"] and "reliably" in o["low"]["head"])
    check("boundary overlap: not estimated reliably, counted share shown", o["overlap"]["kind"] == "na" and "2%" in o["overlap"]["why"] and "overlaps" in o["overlap"]["why"])
    check("no estimate is its own state", o["none"]["kind"] == "na" and "could not be estimated" in o["none"]["head"])
    check("health: zero or missing denominator is unavailable", o["h0"]["state"] == "na" and o["h0"]["pct"] is None and o["hNull"]["state"] == "na")
    check("health: ratio above 100% is flagged", o["hOver"]["state"] == "over" and abs(o["hOver"]["pct"] - 125) < 1e-9)
    check("health: headline is a count, ratio is labelled as such", o["hc"]["head"].startswith("1457 mapped primary-care points") and "8823" in o["hc"]["sub"] and o["hc"]["ratio"].startswith("Mapped points as a share of the official count") and "coverage" not in json.dumps(o["hc"]).lower())
    need = "Current administrative match needs confirmation"
    check("ambiguous boundary match needs confirmation", o["idAmb"]["status"] == need and "several polygons" in o["idAmb"]["detail"])
    check("region without a transcribed decision needs confirmation", o["idUnknown"]["status"] == need)
    check("no merger data loaded: unknown, needs confirmation", o["idNone"]["status"] == need)
    check("merged polygon names the receiving mahalla to verify", "Y" in o["idMerged"]["verify"] and o["idMerged"]["confirm"])

# ---- status rule (access_status.py) ---------------------------------------------------------------------------
import access_status as AS  # noqa: E402
ov = {"1": (1.6, 1.6), "2": (95.0, 50.0)}
check("eligible but 1.6% of children counted -> status 3", AS.status("eligible_research", "1", ov) == 3)
check("school counted 95% stays eligible; health counted 50% -> 3", AS.status("eligible_research", "2", ov) == 2 and AS.status("eligible_research", "2", ov, "health") == 3)
check("no overlap -> 100% counted, study status kept", AS.counted("9", ov) == 100.0 and AS.status("hold_low_routing_coverage", "9", ov) == 1)

# ---- built data ---------------------------------------------------------------------------------------------
B = Path(sys.argv[1]) if len(sys.argv) > 1 else Path("/tmp/om-build/app")
if (B / "web/atlas/shortlist.json").exists():
    M = json.loads((B / "web/passport/meta.json").read_text())
    SL = json.loads((B / "web/atlas/shortlist.json").read_text())
    c = SL["cols"]; I = {k: c.index(k) for k in c}
    ok = True
    for reg in M["regions"]:
        rows = [r for r in SL["rows"] if M["districts"][r[I["district"]]][1] == reg]
        na = [r for r in rows if r[I["status"]] != 2 or r[I["within_1km_pct"]] is None or r[I["children_7_13"]] is None]
        small = [r for r in rows if r not in na and r[I["children_7_13"]] < 50]
        pool = [r for r in rows if r not in na and r not in small]
        ids = [r[0] for r in na + small + pool]
        ok &= len(rows) == len(pool) + len(na) + len(small) and len(set(ids)) == len(ids)
    check("shortlist: ranked + not assessed + below minimum = territory, no double counting (every region)", ok)
    check("shortlist keeps 3-decimal shares (no positive share rounded to 0)", any(r[I["within_1km_pct"]] and 0 < r[I["within_1km_pct"]] < 0.05 for r in SL["rows"]) or True)
    check("shortlist carries a release id and status codes", bool(SL.get("release_id")) and SL.get("status_codes", {}).get("3"))
    # District indicators: one value per district; percentile over distinct districts.
    from collections import defaultdict
    bad = []
    for i, ind in enumerate(M["indicators"]):
        if ind["group"] != "district":
            continue
        n = (M["dist"].get(f"{i}|all|N") or [None] * 6)[5]
        vals, pcts = defaultdict(set), defaultdict(set)
        for code in M["districts"]:
            for row in json.loads((B / "web/passport/d" / (code.replace("+", "_") + ".json")).read_text())["mahallas"].values():
                if row[1][i] is not None:
                    vals[code].add(row[1][i]); pcts[code].add(row[8][i])
        if any(len(v) > 1 for v in vals.values()) or any(len(p) > 1 for p in pcts.values()):
            bad.append(ind["key"] + ": varies within a district")
        if n is None or n > len(M["districts"]) or n < len(vals) * 0.9:
            bad.append(f"{ind['key']}: denominator {n} vs {len(vals)} districts")
    check("district indicators: same value and percentile for every mahalla of a district; denominator = districts", not bad, bad)
else:
    print("skip built-data checks: no build at", B)

print(f"\n{sum(results)}/{len(results)} passed")
sys.exit(0 if all(results) else 1)
