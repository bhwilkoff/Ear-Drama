# 1.3 loop queue (owner, 2026-12-20: "The scope of work seems like 4 things long and still isn't getting us closer to 1.3")

The loop's rule: keep three lanes busy at all times and start the next package in a lane the moment one merges.
Never stop with a lane empty while this queue has rows. Each package is a unit from `FIX-LIST-1.3.0.md`
(196 findings still to do at its last refresh). Release is cut when every row is merged, device-passed and
the owner's store items are done. Update the State column at each merge.

| Lane | Package (FIX-LIST id) | Platform | State |
|---|---|---|---|
| Devices | Pixel phone pass (DEVICES, dm:A09) | Android | agent running 2026-12-20 |
| Devices | iPad pass, Duo fold, Recorded, D3; Apple re-pass of D1-D7, H4, H6, H7, H11 | Apple | iPad needs the owner to approve the passcode prompt |
| Apple | P06 make flow leftovers (37) | Apple | next |
| Apple | P09 listening remainder (Mac transport, TV, downloads, accessibility) | Apple | queued |
| Apple | P15 Home and first run for a stranger | Apple | queued |
| Android | P07b make flow leftovers (A26-A42, A20 sound library, A28 etc) | Android | partly merged (1.2.60) |
| Android | P11 listening remainder (shelves, Marks, Continue Undo, Auto, Cast, backup) | Android | queued |
| Android | P10 TV and Auto (Back keeps the item, focus ring, Auto reach) | Android | queued |
| Android | H6 App Actions and shortcuts | Android | queued |
| Web | P12 listening remainder; P04 make remainder; web "my work on this device" | Web | queued |
| Worker/catalog | P01b Worker remainder; P02 and P02b catalog; H3 Singles shelf | Worker, all | queued |
| All | H10 radio as optional download, persisted Home, TV contract | all | queued, not started |
| Stores | PLAY first release (Console items), App Store 1.3 metadata, NEXT-VERSION.md | stores | Console via Chrome |
| Stores | H12 sound pack upload and one URL line per client | all | keys stored 2026-12-20; upload next |
| Release | bump 1.3.0, refresh FIX-LIST states, cold-start review on Fable after 2026-12-23 05:00 Mountain, submit with owner go-ahead | all | last |
