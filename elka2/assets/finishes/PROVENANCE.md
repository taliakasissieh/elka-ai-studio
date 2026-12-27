# ELKA existing material-image adaptations

Source: pre-existing tex/ JPEG assets from the same ELKA repository (V15 workflow). No downloaded or third-party runtime assets. These copies are illustrative grayscale luminance maps only; tint comes from the actual model finish. Physical dye lot, material brand, scale, gloss and installation are NOT verified.

Transform: convert RGB to luminance, resize square using Lanczos to listed pixel dimensions, then map 5th–95th percentiles of resized luminance to the listed grayscale target interval, clipped 0–255, JPEG quality 89. No colour or material specification changed in the model; the map is an appearance layer.

|Map|Source file (SHA256)|Pixels|Luma targets|
|---|---|---:|---:|
|walnut|tex/walnut.jpg — ee48cabc377c36ad7b3037780140de80192530a5af7cb8b42393626852dd4692|512×512|212–250|
|oak|tex/oak.jpg — 0564f2674d5b9fe194aa2a4ecd0773b7174ab476e56173b0a7acf9f5df9bea8e|512×512|217–251|
|floor|tex/floor.jpg — 80c9d099756d0247a81a4e35fa03d662243a2abc12e6ce1f71087804b759630d|512×512|210–251|
|plaster|tex/plaster.jpg — 406ac743f0ffabeffa0a9b1090eaf2c8a5d35c248902706b797a7fd30d65f22c|256×256|242–252|
|linen|tex/linen.jpg — 667162d38519a25e45cf293e7d5fe7271192e8c90c75484895fbadf2eadf41c3|512×512|218–252|
|boucle|tex/boucle.jpg — ca35e402fab322697e27b69aa53c576810e5e26f50855fc0da4f4636596e6a9c|512×512|216–252|
|quartz|tex/quartz.jpg — d553cd4c01d35d937eddc7d39948797c956c5dc4d7ba220abbc5e167b85c0e09|512×512|224–252|
|granite|tex/granite.jpg — 0f0f1dc124e409ea048a5586de1b6a928d8ed6e5397a66e12e854c2662926249|512×512|204–250|
