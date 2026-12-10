# Foreign trade (SIAT 2360 exports, 2361 imports)

Annual values by territory, million current US dollars, National Statistics Committee:
- exports https://siat.stat.uz/data/2360/ , imports https://siat.stat.uz/data/2361/
- files read: `https://api.siat.stat.uz/media/uploads/sdmx/sdmx_data_<id>.json` (metadata + data with MHOBT/SOATO codes)

Observation frequency is **annual**. The source is **checked quarterly** (1 Jan, 1 Apr, 1 Jul, 1 Oct, 09:00 Tashkent;
`.github/workflows/trade-refresh.yml`, cron `0 4 1 1,4,7,10 *` UTC). A check never creates quarterly values; an
unchanged source only advances `last_success` in `status.json`.

## One command for every run

    python3 research/trade_refresh.py               # live check; publishes a validated change
    python3 research/trade_refresh.py --dry-run     # report only
    python3 research/trade_refresh.py --source DIR  # local copies (tests); offline tests: research/test_trade_refresh.py

Manual run between quarters: GitHub → Actions → "Foreign trade source check" → Run workflow.
Job logs and summaries: GitHub Actions run page; a failed run fails the job (GitHub notifies) and records only
`last_attempt`/`outcome` in `status.json`; a candidate that fails validation is pushed to a `trade-review-*` branch with an issue.

## Files

- `releases/<id>/` original downloads, `observations.csv` (published text values), `release.json` (sources, checksums,
  latest years, changes against the previous release: new years, late observations, revisions with old/new values)
- `current.json` the published release (switched atomically after the release directory is complete)
- `status.json` last attempted and successful checks, outcome, latest year per indicator and common year, warnings
- `crosswalk.csv` SIAT code → site territory (code match only; Namangan shahri + tumani share one polygon → "combined")
- `COVERAGE.md` coverage by year and level with denominators

## Recovery

    python3 research/trade_refresh.py --restore <earlier release id>   # then commit research/siat/trade
or revert the bot's commit on main. The site rebuild (`prepare_trade.py`) always reads `current.json`.
