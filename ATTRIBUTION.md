# Attribution

Political globe rendering uses [D3](https://github.com/d3/d3) 7.9.0 (ISC License), [TopoJSON Client](https://github.com/topojson/topojson-client) 3.1.0 (ISC License), and [Versor](https://github.com/Fil/versor) 0.2.0 (ISC License).

Country and coastline boundaries use [World Atlas](https://github.com/topojson/world-atlas) 2.0.2, derived from the public-domain [Natural Earth](https://www.naturalearthdata.com/) Admin 0 dataset. Swedish label lookup uses ISO country codes from [i18n-iso-countries](https://github.com/michaelwittig/node-i18n-iso-countries) 7.14.0 (MIT License) together with the browser's `Intl.DisplayNames` implementation.

The sunrise/sunset calculation follows the standard NOAA-style approximation using an apparent solar zenith of 90.833 degrees.

Solar eclipse predictions are by Fred Espenak, NASA's GSFC. The packaged set contains the 50 catalog events from 2026-08-12 through 2048-06-11 and uses NASA's Five Millennium Canon, JSEX Besselian elements, and the official two-minute WGS 84 central-path tables where available. Time-dependent and local-maximum eclipse obscuration use the published Besselian local-circumstances method. Percentage contours and the animated maximum-obscuration track are visually interpolated from a four-degree calculation grid; they are derived visualization data, not additional NASA path coordinates.
