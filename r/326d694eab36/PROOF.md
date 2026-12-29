Proof of concept / Machbarkeitsnachweis. Not a release / Keine Veröffentlichungsfassung.

- App channel 27.
- Host patches 01-06, 08-30, 40-43, 45-49, 51-54 and 56 of the Procedural ticket, shell-patches/01 of this ticket, and the empty palette hint adjustment.
- Engines (Surface, Editor, NodeGraph), shard worker, preview2 shim, fonts and renderer assets reused from the site-trial-release build of capture f58975f9e9af.
- Module host files (bridge.js, host shim) rendered with the capture's own generators, because the packaged ones belong to app channel 28.
- Built outside the regular builder; the regular builder and its receipt check were not used.

- Architect sources from retained capture 205b07b81843.

The Pages proof adds the bilingual notice and sample link in the HTML shell; the captured Architect and renderer assets are unchanged. German relationship labels are incomplete in this capture; cross-window catalogue and report actions were not validated.
