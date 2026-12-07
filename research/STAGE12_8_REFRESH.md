# Stage 12.8 — review-only data refresh

The production data remain pinned to the committed Stage 12.2 and 12.4 inputs. No new timer, service or automatic data promotion is introduced.

## Refresh procedure
1. Retrieve a source snapshot (existing SIAT workflow, or authenticated Earth Engine exports when quota allows). Preserve raw files, reference periods, license, retrieval time, and SHA-256.
2. Rebuild Stage 12.2 and Stage 12.4 together from the candidate sources, not by editing the public CSV alone. Preserve missingness, provenance, geographical scope, and alternative scenario definitions. Keep Stage 12.5 and seven held indicators outside the display export. Do not commit private data to this public repo.
3. Open a branch and pull request containing the complete changed research inputs and an updated research/refresh_review.md (source links, reference periods, rationale, changes, limitations, reviewer).
4. Run the Research release gate. It recalculates all distribution quantiles, checks peer eligibility and distances, registry coverage, masks, geography, and input checksums. The JSON artifact reports changes and regional coverage. The existing Docker build performs further application smoke tests.
5. Review the actual candidate and audit artifact manually. Merge only after scientific and technical review; Railway deploys main as before. Record the approved commit and deployment ID. A blocked audit must not be merged; enforce required checks via GitHub settings if desired. No bot merges or writes data.
6. Verify production routes and compare with previous release. Roll back to the last known-good commit/deployment if necessary.

## Explicit gates and limits
The current 9,471 IDs are mapped polygons, not the official 2026 count of 8,994 reported in SIAT indicator 4620. Boundary or identity changes require a separate official crosswalk, versioned migration and rederived indicators. Never remove 477 polygons simply to match an aggregate.
Existing SIAT retrieval is review-only and has its own schedule; this new workflow adds no schedule and does not change that existing configuration. To run it manually, select Actions → Research release gate → Run workflow once the workflow is on the default branch. Pull requests trigger checks only, not publication.

The gate checks internal coherence, not scientific truth. It does not download source archives to independently confirm their hashes, prove nearest-neighbor optimality, update Earth Engine products, conduct field validation, or automatically reconstruct Stage 12.2. Existing public experimental screens require separate review. Historical source releases remain frozen until deliberately updated.
