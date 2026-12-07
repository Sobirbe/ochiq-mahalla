# Refresh review — metadata correction only

The first release-gate test found that `vegetation_change_fine` lacks a limitations field in the legacy registry. The candidate adds the restriction already documented in Stage 12.1/12.2: this is an alternative 20 m eligibility view of vegetation change, including crops, not an independent measurement. No values, geometries, source periods, eligibility flags or source data were changed. The gate accepts this one legacy omission only when reading the baseline; candidates must supply limitations. Scientific review and owner approval remain pending.
