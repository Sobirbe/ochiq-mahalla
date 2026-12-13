# Phase 13C — location and favourites (0.2.0)
The existing atlas supports /xarita?locate=1 and navigator.geolocation. The Android shell now requests foreground coarse/fine location only when a trusted page requests it and the user initiates or confirms the request. No background permission, persistent geolocation grant or native coordinate storage. Existing web service behavior (including any location-dependent requests) must be audited before Play privacy declarations.

More menu: My location, Save, Saved, Share. Only numeric /mahalla/<id> profile URLs on the trusted host can be saved. Up to 100 local names/IDs with save timestamps, removable; no account. Saved names and links are accessible without internet; complete profiles and maps are NOT offline. Full offline data remains deferred pending a source-preserving bounded profile cache. No download of map tiles.

Acceptance tests pending: grant/deny/approximate location, atlas boundary match and out-of-country case, no background location, save/reopen/delete/restart, airplane mode saved list, all five languages, rotation and network errors. No physical-device tests claimed.
