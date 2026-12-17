# Project progress (18 Dec 2026)

**Architecture:** Flask app (`app.py`) serving a JS single-page front end from `web/`; data prepared by `prepare_*.py` scripts at Docker build time; deployed on Fly.io (Frankfurt, one shared CPU). Scheduled data refreshes run from `.github/workflows/`.

**Live scope:** home (search + map), mahalla passport, About. Other pages are retired and redirect to home; their code and data stay in the repo for a future district-level site.

**Known weaknesses (from the 18 Dec review):**
1. Nearest-school data can contradict Open Budget (Gultepa, ID 2722039: no school found within 3 km, yet a 2026 school renovation is attributed to it). Needs a systematic cross-check.
2. Mahalla population is an allocation estimate; ranks (density, budget per person) are shown to the unit. Rank denominators differ (70 / 63 / 65 mahallas in one district).
3. Boundaries predate the 2025 mergers; the caveat is only on the About page.
4. PM2.5 comes from a ~45 km grid, identical across many mahallas.
5. Pages are rendered by JavaScript; the HTML shell holds only a placeholder.
6. Raw Cyrillic Open Budget titles appear on Latin pages; mahalla names are not transliterated in the Russian interface.
7. `web/` carries about 8 MB including retired modules and `stage8.zip`; Python test coverage is thin.

**Next:** fix 1 and 3, server-render core facts, replace exact ranks with ranges.
