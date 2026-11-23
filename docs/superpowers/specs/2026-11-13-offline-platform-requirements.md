# Omnave Offline Platform and Device Requirements

**Date:** 2026-11-13
**Status:** Product flow confirmed by the user; technical baseline proposed, with physical-device and generation-quality validation pending.
**Scope:** Platform storage, user requirements, reference test devices, optional local/cloud generation, and release gates. This document does not report implemented offline support.
**Parent specification:** [User-Controlled Study Desk](2026-10-21-omnave-study-desk-design.md).

**Authority and execution:** The parent owns the product architecture; this appendix supplies platform/device targets and feasibility gates. [The reconciled roadmap](../../../tasks/plan.md), [checklist](../../../tasks/todo.md), and [O1 implementation plan](../plans/2026-11-13-offline-notes-and-startup.md) own execution order and evidence. Device targets below remain provisional after this documentation update.

## 1. Product direction

Students keep a working Library on their device and can create, edit, organize, and study without a network connection. Optional assistance runs through rules, a downloaded local model on qualified devices, or an explicitly selected cloud model. Changing the generation location does not change where the Library is saved.

Local storage, generation location, and cloud backup/sync are independent settings. Cloud AI does not automatically enable Library synchronization. There is no silent fallback from local generation to a cloud request.

Basic offline study must remain available when the device cannot run a local LLM. No model download or active cloud login is required for local notes, cards, quizzes, and review activity.

There are two generation journeys. With a qualified local model installed, the student chooses a source and task, generates an editable draft offline, accepts the wanted items, and studies locally. Without that model, or when cloud assistance is preferred, the student connects, generates only the chosen materials, saves them to the device, then disconnects and studies. A student can install Omnave without a local LLM and use the latter journey indefinitely; no model is required to review accepted material.

AnyDoc conversion and ordinary editing/review logic do not use an LLM. Local AI is the preferred generation option when the installed model is qualified for the requested task and the student selects it. Cloud AI remains an explicit optional choice. Neither importing nor editing starts generation automatically.

A student can also generate on a laptop, transfer the accepted material to their phone, and study it there offline without the phone running the generating model. A sufficiently capable laptop may run a larger local model, but laptop form factor alone does not establish better quality or performance.

## 2. Platform decisions

| Platform | Working storage | Optional AI | Distribution |
| --- | --- | --- | --- |
| Android installed app | Native SQLite for study records; app-owned files for originals, assets, and downloaded models | Cloud AI on supported devices; local AI on separately qualified devices | Google Play app with the UI and required core assets bundled |
| iPhone/iPad | IndexedDB for records; locally stored file assets through supported browser storage | Cloud AI in the first release | Safari PWA added to the Home Screen |
| Laptop/desktop | IndexedDB and local file/blob storage within the installed PWA | Cloud AI first; browser local AI only after its own compatibility and quality gate | Browser and installable PWA on Windows, macOS, and Linux |

The existing React study UI and domain logic should be reused where practical. Android can use a Capacitor container with native storage/inference integration; packaging does not make existing Next.js server routes work offline. Vercel remains relevant to the web entry point and optional online services.

For the Android app, browser cache or WebView LocalStorage is not the authoritative study database. For PWAs, request persistent storage, handle quota failure without losing the draft, and provide backup/export. A denied persistence request must not disable ordinary editing.

## 3. Proposed requirements and reference devices

The numbers below are engineering targets for validation, not measured minimums supplied by a runtime vendor. RAM refers to physical RAM, excluding RAM expansion/swap. Users do not need these exact phone brands.

| Capability | Initial requirement target | Reference device/environment |
| --- | --- | --- |
| Android offline study and rules-based drafts | Android 12+, 64-bit app support, 4 GB RAM; plan for 1 GB free space plus the user's documents | Samsung Galaxy A15 5G, specifically the 4 GB / 128 GB configuration; test on physical hardware. Use an Android 12 emulator separately for OS compatibility. |
| Android optional local LLM | Android 14+, ARM64, at least 8 GB physical RAM, an initial 6 GB free-space budget, and a successful model/runtime check | Google Pixel 8a, 8 GB / 128 GB, Tensor G3. This is the first qualification target, not proof that all 8 GB phones qualify. |
| Apple PWA offline study and cloud AI | iOS/iPadOS 17+, Safari, Home Screen installation for the intended offline experience, sufficient granted storage | iPhone 11 with a supported iOS version; test the minimum WebKit version and the current supported release separately |
| Laptop offline study and cloud AI | A supported OS with a current browser; initial performance target is 8 GB RAM and 1 GB free local storage plus documents | Windows 11 laptop with an Intel Core i5-8250U-class CPU and 8 GB RAM; test Chrome and Edge. Also test Safari on an 8 GB M1 MacBook Air and Firefox on a supported desktop OS. |
| Laptop optional local LLM | Initial target: 16 GB RAM, a compatible WebGPU backend, sufficient model storage, and a successful device test | A separate 16 GB machine with a compatible GPU. No dedicated GPU is required for ordinary study. This capability remains unqualified until measured. |

The 1 GB core allowance and 6 GB local-model allowance are starting budgets, not advertised package sizes. The selected model manifest must supply actual download, installed, and temporary storage requirements. Check these and a reserve before downloading. Never block reading existing materials merely because free space falls below the initial setup allowance.

Additional Android chipsets need physical-device qualification before broad local-AI support is advertised. At minimum, add a Qualcomm/Adreno device to the local-AI matrix after the first reference passes; one Tensor phone cannot establish GPU compatibility for other vendors.

## 4. First-use and mode behavior

- Android core study assets ship with the installation, allowing local use without a signup. PWA users first need an online visit to install/cache the app and its required assets; show when offline preparation is complete.
- Import supported files from the device, retain the local original, and save the editable working copy locally. Existing cloud files must be downloaded before they can be used offline.
- Offer rules-based draft creation for supported structures, such as selected cloze deletions and explicit term/definition pairs. Do not represent these as general document understanding.
- Local AI is a separate, optional download. Show its size and supported tasks, run hardware/storage checks, then perform a small on-device compatibility test. A failed check leaves all basic study and cloud-AI options available.
- Manage the local model as an optional asset: verify its integrity and version, recover from interrupted downloads, permit removal without deleting study materials, and cancel generation safely. Chunk long sources into bounded jobs and keep completed draft batches when a later batch fails.
- Cloud AI requires internet, cloud authentication/credits where applicable, explicit source selection, and confirmation. Send only the source context required for that request; save accepted output to the local Library.
- After cloud generation, persist the complete accepted study material and its required assets locally before showing it as available offline. Disconnecting must still allow reading, card review, supported quiz scoring, and locally saved progress; these must not require another model call. Free-text questions without deterministic grading can use explicit self-grading.
- Explain that cloud assistance transmits selected content for processing. Local Library storage does not imply that the request never reaches servers or that a provider has zero retention. Verify provider and job/log retention before making such a claim.
- Cloud backup/sync is separately opt-in. Without it, the phone and laptop have separate local libraries; an export/import can transfer material. Installing on another device does not reproduce a local-only Library automatically.
- Provide an explicit laptop-to-phone transfer through selected-material sync/download under the same account, or export/import when cloud transfer is not wanted. Transfer the accepted content, answer keys, relevant sources, and required assets. Show download/transfer progress and confirm offline availability on the receiving phone only after its local save completes. Keep local edits safe when later syncing revisions.
- Local study must continue if a cloud session expires. Account switching and sign-out must not erase the authoritative local Library as though it were a disposable cache; separate local libraries by identity and expose deletion explicitly.
- Clearly label features that need internet or a qualified local model. Full offline study is the core promise; local generation supports only tasks that pass evaluation, and does not imply that every online feature works offline.

## 5. Engines and supported promises

Use AnyDoc's WASM package as the first candidate for local document conversion. Cache/bundle it with the app and run conversion away from the UI thread. Plain text and Markdown can use native file APIs. Text-based PDF and Office format coverage must be checked on the actual local package. Image-only scans need a separate OCR decision and must not silently call hosted OCR.

Use small application rules for the supported basic draft types. Existing question editors, playback, scoring, and review logic should be shared. A rules engine must leave ambiguous or unsupported passages for the student rather than inventing a requested number of questions.

Use LiteRT-LM as the first Android inference candidate, with llama.cpp as an alternative if runtime/model testing warrants it. Benchmark a compact quantized text model before choosing model weights, redistribution terms, or a fixed model download size. An open-source runtime's license does not determine the model's redistribution terms.

No general claim of equal cloud/local quality is approved. A local model must pass task-specific evaluation; generation output remains an editable draft. Source-span and format checks are useful but do not prove question correctness.

## 6. Feasibility and release gates

Reduce uncertainty in this order before committing to the full local-AI implementation:

| Milestone | Smallest useful proof | Decision it enables |
| --- | --- | --- |
| Local saving | Create/edit a note offline, cold-reopen it, and export/restore it without an active cloud session | Confirms the Library can be authoritative on the device rather than a cache |
| Early model benchmark | Compare two existing compact instruction models through one runtime on the same short passages and physical reference phone; start with ten flashcards per passage | Selects a model/runtime based on memory, time, and manually checked usefulness; a failure narrows scope before expensive integration |
| Local import | Convert a representative PDF, DOCX, and PPTX through the actual WASM package and save the source/original locally | Confirms local conversion fidelity and memory behavior; the installed Node-only package does not establish browser support |
| One complete generation task | Selected source section to local-model flashcard draft, source references, edit/accept, local save, and offline review | Establishes one production path before adding quiz and summary generation |
| Portable study materials | Export accepted content, keys, source/version information, and required assets on a laptop; import on a phone and cold-open offline | Proves cross-device use without first building automatic synchronization |
| Additional tasks and online assistance | Qualify quiz generation and short summaries separately; reuse the same local draft/save flow for explicitly selected cloud generation | Extends only the tasks that pass their own quality gates; cloud sync remains separate |

Keep one supported model and runtime in the first local-AI release after benchmarking. Do not require training/fine-tuning or multiple selectable model downloads to prove the product. Existing study records and playback should be shared across manual, rules-based, local-AI, and cloud-AI creation.

Generation requires the student's chosen source/version, sections, task, quantity, and language. Keep generated material separate from existing work until acceptance. Validate record shape, duplicates, answer keys, and supporting source spans; then evaluate factual support and ambiguity through reviewed fixtures, since those structural checks cannot establish semantic correctness. If the source cannot support the requested quantity, explain the shortfall instead of padding the draft.

The first generation input is clean text/Markdown with short sections. Full-book generation, image understanding, general Tutor conversations, and scanned-document OCR are separate tasks, each requiring evaluation before support is claimed. These limits apply to the first local-AI release, not to manual editing or review of already saved material.

Before marking offline capabilities ready, prove the applicable paths below on the reference environments. Execute them through the current roadmap phases; this appendix is not a second implementation checklist:

1. Prepare/install the app and any requested assets. Disconnect the internet and cold-launch it.
2. Create and edit a note, import a small supported lecture file, create a rules-based practice draft, and save it.
3. Complete a flashcard or quiz session. Force-close/reopen and restart the device; verify sources, edits, assets, and results remain available.
4. Export and restore the local Library, including original files. Exercise storage-full and interrupted-save cases without losing the previous saved data.
5. On the local-AI device only, generate a small draft offline and verify that the operation makes no network requests. Measure cold-load time, completion time, peak memory, repeated-run thermal behavior, and cancellation/recovery.
6. On each platform, request cloud assistance with sync disabled; verify the accepted result is saved locally and the whole Library is not uploaded. Verify an interrupted response does not replace an existing artifact.
7. On a phone with no local LLM installed, generate the selected material through cloud AI, wait for the local save, disconnect, cold-launch, and finish a review/quiz session without a model or network request.
8. Generate material on a laptop, transfer it to the phone, verify all required assets are local, then disconnect and complete the same study activities. Interrupted transfers must not be labeled available offline; retrying must preserve content and avoid duplicate study items.

Initial local-import scope: one file at a time, starting with representative text PDF, DOCX, and PPTX fixtures up to 10 MiB. This is a provisional on-device test envelope, not a change to the existing hosted upload limit or a claim that compressed file size predicts memory use. Include malformed, encrypted, oversized, and scanned-file cases. Broaden formats/limits only after measurement.

Initial local-AI acceptance targets: valid application records for every accepted item; at least 95% source-supported, unambiguous items and at least 90% usable without substantive edits in a manually reviewed set of 100 varied draft questions/cards. Test English and any language we advertise separately. Do not make unsupported medical/scientific explanations or other invented facts acceptable merely to reach an aggregate score.

Use ten-item batches from short source sections. Initial performance gate: a ten-item draft within two minutes on the local-AI reference, with responsive progress/cancel controls and no crashes or lost edits across repeated runs. This is a proposed go/no-go target, not a measured latency or a promise of instant results. If it fails, reduce the supported task scope or change the model; retain core offline study and the explicit cloud option.

Physical-device testing is required for RAM pressure, GPU compatibility, battery/thermal behavior, and generation speed. Emulators and desktop browser tests cannot certify these. Until results exist, describe every listed device as a qualification target rather than a supported-device certification.

## 7. Consequences for the existing implementation

Current Desk save/upload paths depend on authenticated server APIs and hosted Supabase, while existing offline helpers cache Library/lesson content. Full offline creation therefore requires a local persistence path and local conversion; service-worker registration alone is insufficient.

The current execution roadmap in `tasks/plan.md` now incorporates this direction and preserves the unfinished hosted AnyDoc record; `tasks/todo.md` owns completion. O1's dated plan defines local notes/startup; O2 runs the small model/packaging benchmark early, before a broad Android/generation rewrite. Later phases cover local import/manual study, qualified generation, portable materials, optional cloud assistance/sync, and release qualification. Updating the documents changes no hosted schema or stored content. The no-model generate-online/study-offline journey remains a target even if local-AI qualification fails.

## 8. Evidence and remaining uncertainty

Official sources checked on 2026-11-13:

- [Samsung Galaxy A15 5G official specification](https://image-us.samsung.com/SamsungUS/samsungbusiness/mobile/phones/galaxy-a/HHP449741_A15_5G_Spec_Sheet.pdf): Android 14 and the 4 GB / 128 GB configuration. Confirms hardware only.
- [Google Pixel hardware specifications](https://support.google.com/pixelphone/answer/7158570?hl=en): Pixel 8a has 8 GB RAM, 128/256 GB storage, and Tensor G3. Confirms hardware only.
- [WebKit storage policy](https://webkit.org/blog/14403/updates-to-storage-policy/): Safari/Home Screen apps support local storage and persistence requests; best-effort storage may be evicted and quota availability is not guaranteed. This makes backup/export part of the PWA design.
- [Capacitor storage guidance](https://capacitorjs.com/docs/guides/storage): SQLite is a supported large-data approach; WebView storage has durability limitations.
- [AnyDoc WASM documentation](https://github.com/firecrawl/anydoc/blob/main/wasm/README.md): local byte-based conversion, worker guidance, and OCR/error diagnostics. The installed version and phone behavior still need verification.
- [LiteRT-LM Android integration](https://developers.google.com/edge/litert-lm/android): native runtime integration and CPU/GPU/NPU choices. Does not establish Omnave device support or question quality.

No listed physical phone was available for benchmarking in this session. No model was downloaded and no offline feature was implemented as part of choosing these targets. Final public requirements depend on the actual app, model, runtime, and document corpus passing the gates above.
