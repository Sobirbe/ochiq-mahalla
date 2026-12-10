# SIAT files in use

Every official SIAT district/region file the site reads (`raw/sdmx_data_<id>.csv`). They started as the reviewed
snapshots `research/siat/20261207` and `20261208`, which stay as the record of that review.

`research/siat_publish.py` checks SIAT every week (`.github/workflows/siat-publish.yml`) and replaces a file here
only when the change is plausible (see the script for the checks) and the whole site still builds with it.
`published.json` records the date and latest year of each file; `history.csv` logs every replacement. Unusual
changes are held in `research/siat/pending/` on a review branch, with an issue.
