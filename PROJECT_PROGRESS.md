# Project progress (26 Dec 2026)

**Ochiq Mahalla 2.0 programme** (owner-authorised 26 Dec 2026; target public beta
2–3 Jan 2027 subject to validation): Phase 0 audit complete
(`docs/implementation/current_state_audit.md`); geography reconciliation in
`research/mergers/reconciliation_2026.csv` (census 8,992 verified, SIAT 8,994,
9,471 pre-merger polygons, decisions transcribed 8/14 regions). Branch
`feature/ochiq-mahalla-2`, one PR per coherent change; preserve current visual
simplicity, recover analytical depth selectively behind the citizen profile.
Next: missing-region merger decisions, canonical registry with lineage/aliases,
boundary classes A–E, national validation. Rollback: revert on main (redeploys).

## Earlier state (18 Dec 2026)

**Architecture:** Flask app (`app.py`) serving a JS single-page front end from `web/`; data prepared by `prepare_*.py` scripts at Docker build time; deployed on Fly.io (Frankfurt, one shared CPU). Scheduled data refreshes run from `.github/workflows/`.

**Live scope:** home (search + map), mahalla passport, About. Other pages are retired and redirect to home; their code and data stay in the repo for a future district-level site.

**Fixed 18 Dec 2026:** passport no longer has the "choose another mahalla" block; exact ranks replaced by thirds of the district; generic pre-merger boundary note on every passport; note when Open Budget records school projects but the Giga register shows no school inside the boundary (417 of 3,858 matched mahallas, 705 projects: `research/education_accessibility/school_projects_in_zero_school_mahallas.csv`); heading and summary in the HTML of home and About; mahalla names in Cyrillic in the Russian interface and capitalised.

**Still open:**
1. School register check (`research/education_accessibility/school_register_check.py`, output `school_register_check.csv`): of the 705 school projects in the 417 mahallas with no mapped school, 307 name no school number; of the 390 that do, 269 cite a school within 3 km (likely in a neighbouring mahalla, so benign), 99 cite a numbered school that exists in the district but lies farther away (Gultepa: no. 15 is 8.9 km away; check the mahalla match or the Giga coordinates), and 22 find no such number (mostly text-extraction noise). Of the 32 "far" cases whose project carries coordinates, 26 lie closer to the mahalla (median 1.1 km) than to the numbered school (median 5.0 km), which points to a missing or misplaced school in the Giga register rather than a wrong mahalla match (coordinates in Open Budget are unverified). Next step: check those 26, then the rest, against a district's official school list.
2. Mahalla population is an allocation estimate (WorldPop is unreliable in Uzbekistan, per `prepare_passports.py`).
3. PM2.5 comes from a ~45 km grid.
4. Open Budget titles are now converted to Latin on the passport (`UZS.cyrToLat`); the PDF export still prints them in Cyrillic.
5. `web/` carries about 8 MB including retired modules and `stage8.zip`; Python test coverage is thin.
6. Changes of 18 Dec were not run through `smoke.py` locally (it needs the Docker-built data); the Fly deploy runs it.
