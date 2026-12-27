# Canonical mahalla registry — prototype (P0 geography, 27 Dec 2026)

Built by `build_registry.py` from committed repo data only (no network).
Regenerate: `python3 build_registry.py` (repo path via `OM_REPO`).
Shipped 27 Dec 2026 as research data only; redirects not yet wired into the site.

## Design

**Stable ID.** `mahalla_id = om-<legacy_polygon_id>` for the 9,471 polygon
entities. It encodes neither name nor district, so renames and district
transfers never change it; IDs are never reused. Entities named in decisions
but not matched to a polygon (unmapped receivers/abolished) get provisional
`om-uNNNN` IDs when transcribed — in this prototype they appear as lineage
edges with blank successor, so no ID is invented before the entity is verified.
`legacy_polygon_id` keeps every existing URL/passport working.

**Status** (never forced): `presumed_current_2026` (6,996),
`unknown_pending_decision` (2,089 — Samarkand/Syrdarya/Surkhandarya,
adopted decision not transcribed), `abolished_merged_2025` (321, incl. 5 Jizzakh
pairs transcribed 27 Dec from regulation.gov.uz draft id=107176, corroborated
by adopted decision VII-9-106-3-0-K/25),
`abolished_split_2025` (53), `superseded_candidate` (8, Tashkent audit),
`unknown_ambiguous_match` (4). "Presumed" is deliberate: absence from a
transcribed abolition list is not proof of current existence.

**Boundary classes A–E** (proposed here; not previously defined):
- **A** — official exact-boundary geometry digitised from a decision annex.
  Count today: **0** (no polygon is proven to come from an annex).
- **B** — reconstructed union of whole predecessor polygons (279 receivers).
  Labelled reconstructed, **never official**.
- **C** — historical polygon, no known change (9,131; includes abolished
  pre-merger geometry and unknown-status regions).
- **D** — split/partial: successor(s) known, dividing line unknown, current
  geometry not drawable (53 split predecessors).
- **E** — superseded/duplicate, retained for lineage only (8 Tashkent candidates).

**Lineage** (`lineage.csv`, 448 edges) is many-to-many: `merged_into`,
`split_part_to` (share blank — missing ≠ zero, never estimated),
`merged_into/split_part_to_unmapped_receiver`, `superseded_by_candidate`,
`ambiguous_match_unresolved`. Evidence class per edge (E1 decision transcribed;
E2 official count + OB list; E3 geometry; E4 ID vintage).

**Aliases** (`aliases.csv`, 172): former names from Open Budget titles
"Current (Former)", plus Chilonzor-Oqtepa and the Jomiy candidate. Karakalpak
names are copied as-is from polygons, never invented. No ethnicity fields anywhere.

**Redirects** (`redirects.csv`, 382): whole merger → 301 to successor;
split → 200 disambiguation (no guessed target); unmapped receiver →
410-pending (keep historical page with merger notice); Tashkent candidates →
301 only after annex confirmation.

## Validation (`validation_report.json`)

- Duplicate mahalla IDs: 0. Duplicate legacy IDs: 0. Orphan lineage
  endpoints: 0. Self-loops: 0. Successor cycles: none.
- Abolished matched 369 = 316 whole + 53 splits; 279 unions drawn from 287
  abolished; 82 abolished not drawn (53 splits + 29 unmapped/cross-district).
- Overlaps (existing boundary audit): 660 pairs ≥5% of smaller, 287 ≥50%,
  172 ≥90%, 67 ≥99% — flagged, not repaired.
- Tashkent city: 593 − 8 candidates = 585 = official.
- National bridge, **not forced to 8,992**: 9,471 − 369 abolished − 8
  candidates = 9,094 presumed+unknown; residual vs census 8,992 is **+102** =
  untranscribed regions +88 (Samarkand +63, Syrdarya +18, Jizzakh +6,
  Surkhandarya +1) + transcribed-region residual +14 (Tashkent region baseline
  surplus, partly offset by unmapped receivers in Fergana/Kashkadarya).
  Per-region table in `validation_report.json` (`by_region`).

## Files

`registry.csv` (9,471) · `lineage.csv` (448) · `aliases.csv` (172) ·
`redirects.csv` (382) · `merger_pairs_20261227.csv` (97 transcribed edges) ·
`validation_report.json` · `build_registry.py` · `tashkent_city_audit.md` ·
`annex_transcription_20261227.md` · this README.

## Follow-ups

Mirzo Ulugʻbek annex retrieval (confirm the 8 Tashkent candidates); adopted
Samarkand annex (draft id=107257 proposes −87 vs census −63 — not applied);
Surkhandarya adoption/annex (draft id=109659); Syrdarya decision search;
draw Jizzakh unions; then wiring status/boundary-class into passports.
Annex sources: regulation.gov.uz kengash drafts, attribution only, no CC claim.
