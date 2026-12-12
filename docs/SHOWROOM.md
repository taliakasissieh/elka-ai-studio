# ELKA Studio · Visual review

[Interactive preview](https://raw.githack.com/taliakasissieh/elka-ai-studio/c1bd6133a3594edcb385745de1c2dddee97eb309/index.html#welcome) · [Provider activation](AI-PROVIDER-DEVELOPMENT.md)

Select **Open the page** on the external preview host. Use fictional information. This mirror serves static files with offline guidance. The private showroom server runs separately.

## Before and after

The left column shows the recovered development site at 0864538. The right column shows c1bd613. Select any image for the full-resolution capture. All captures use Chromium and SwiftShader, with simulated touch on phone and tablet. No physical iPhone or iPad was used.

### Phone · 393 × 852

| Before | After |
| --- | --- |
| [![welcome before](old-welcome-393.jpg)](old-welcome-393.jpg) | [![welcome after](new-welcome-393.jpg)](new-welcome-393.jpg) |
| [![collection before](old-collection-393.jpg)](old-collection-393.jpg) | [![collection after](new-collection-393.jpg)](new-collection-393.jpg) |
| [![furniture before](old-furniture-393.jpg)](old-furniture-393.jpg) | [![furniture after](new-furniture-393.jpg)](new-furniture-393.jpg) |

### Tablet · 820 × 1180

| Before | After |
| --- | --- |
| [![welcome before](old-welcome-820.jpg)](old-welcome-820.jpg) | [![welcome after](new-welcome-820.jpg)](new-welcome-820.jpg) |
| [![collection before](old-collection-820.jpg)](old-collection-820.jpg) | [![collection after](new-collection-820.jpg)](new-collection-820.jpg) |
| [![furniture before](old-furniture-820.jpg)](old-furniture-820.jpg) | [![furniture after](new-furniture-820.jpg)](new-furniture-820.jpg) |

### Desktop · 1440 × 960

| Before | After |
| --- | --- |
| [![welcome before](old-welcome-1440.jpg)](old-welcome-1440.jpg) | [![welcome after](new-welcome-1440.jpg)](new-welcome-1440.jpg) |
| [![collection before](old-collection-1440.jpg)](old-collection-1440.jpg) | [![collection after](new-collection-1440.jpg)](new-collection-1440.jpg) |
| [![furniture before](old-furniture-1440.jpg)](old-furniture-1440.jpg) | [![furniture after](new-furniture-1440.jpg)](new-furniture-1440.jpg) |

## Room gallery

![Room gallery](gallery.jpg)

## Review notes

- The campaign includes five room concepts, an alternate phone kitchen and 27 individual product concepts. Generated imagery is labelled and kept separate from editable models. Product proportions and finishes shown in marketing are illustrative. Uploaded product covers and configured hero photos take priority.
- The editor renders current geometry with WebGL. The shader uses sampled texture variation for roughness, a broad reflected light source when no environment map is available, revised daylight and contact shadows. The scene still uses approximate lighting. Rounded pulls and camera changes affect presentation only.
- The first homepage submission waits for the private server availability check. The model receives the selected component and active piece context. Availability and tool dispatch were tested with simulated responses. No model weights or credentials were configured for genuine inference.
- No horizontal document overflow across home, catalogue and furniture views at all three sizes and tablet landscape 1180 × 820. Phone design field bottom moved from 797 to 561 CSS pixels. Arabic navigation, product detail, unique image decoding and first-prompt routing were checked in tests/v12/visual.py.
- The baseline inventory check passed. All 144 same-cabinet prices matched. The Windows package passed 39 tests on Linux. Local relay unit tests, simulated rollback and saved-project tests, kitchen seating validation and the V12 journey passed. Previous release caveats in DELIVERY.md still apply.
- No production merge, paid service or billing activation. Additional software spend USD 0.
