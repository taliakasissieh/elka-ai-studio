# ELKA editable-model path-tracing feasibility (experimental, not deployed)

Verified December 25, 2026 against source `fa7b2aaef648571d2af5830575045e938bda371f`. This was a local rendering experiment, not an AI-generated photograph, production feature, or provider call. The private website remains on the tested PBR renderer.

## Setup and actual result

- Tested the existing canonical 17-piece luxury kitchen with original same-model camera and 5,878 triangles. Project JSON, estimate and preliminary BOM stayed exactly unchanged; no network requests during rendering, page errors or leftover canvases.
- Official npm packages pinned and archive checksums verified: [three-gpu-pathtracer 0.0.24](https://registry.npmjs.org/three-gpu-pathtracer/0.0.24) (MIT; peer Three >=0.180.0), [three-mesh-bvh 0.9.5](https://registry.npmjs.org/three-mesh-bvh/0.9.5) (MIT), [Three 0.180.0](https://registry.npmjs.org/three/0.180.0) (matches the existing Three r180 vendor build), optional [xatlas-web 0.1.0](https://registry.npmjs.org/xatlas-web/0.1.0) peer (not used by the basic runtime experiment). No package install scripts or extra dependencies in the website release.
- Local Chromium ANGLE/SwiftShader WebGL2, 320×213 target, four bounces, 256×256 texture size, goal eight samples within a 25-second loop limit. `KHR_parallel_shader_compile` unsupported. Setup 227.4 ms; first sample counter at 2.3925 s; synchronous first PNG readback returned at 83.104 s. Total 83.107 s for only one sample. Underlying deferred shader/GPU execution versus synchronously blocking readback has not been conclusively isolated.
- Actual ray-traced image was dark and heavily noisy, markedly worse than the existing raster render. A nominal JavaScript loop bound did not constrain real completion time. No living-room trace was attempted; stopped to protect release testing resources.

## Decision and next experiment

Do not ship path tracing in this release, especially not on touch devices by default. Keep the current accurate local renderer and clearly distinguish render illustrations from photographs. A future opt-in is contingent on real GPU-capable browser tests, asynchronous compile and final-pixel readback, strict external wall-time cancellation, improved physically plausible area lighting, convergence at small resolution, fallback, and repeated-capture cleanup. The path-tracer package's internal low-resolution path tracer also needs explicit disposal verification. Physical iPad/Safari performance remains unknown. Reuse the local experimental harness separately; do not add it or its dependency code to the static release allowlist.
