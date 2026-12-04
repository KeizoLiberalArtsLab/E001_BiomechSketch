# heic-to local decoder

Unmodified heic-to 1.6.7 CSP ES module, downloaded from the official npm package.
Source/package: https://registry.npmjs.org/heic-to/-/heic-to-1.6.7.tgz
Upstream: https://github.com/hoppergee/heic-to/tree/78345a3fcdb4a1d70d513fce2646aeff0127f7ba
Module SHA256: e0a515585872c319c601c33551925c9d5fee31746caf0311291ed7e6364c592c
npm archive integrity is verified against the registry SHA-512 metadata.

heic-to wraps libheif 1.23.7 and libde265 1.0.16, compiled to JavaScript with CSP-safe worker support.
Corresponding source and build instructions:
- https://github.com/hoppergee/heic-to (README-upstream.md contains CSP/libheif build steps)
- https://github.com/strukturag/libheif/tree/v1.23.7
- https://github.com/strukturag/libde265/tree/v1.0.16

LGPL-3.0-or-later; see LICENSE and the bundled library COPYING texts.
The web edition loads this replaceable decoder as a separate module. The standalone HTML embeds the unmodified module and loads it through a Blob URL; rebuild with scripts/build_standalone.py to replace it. Corresponding source and license notices accompany both editions.
No photos are transmitted to these upstream sites at runtime. Only this local asset is loaded when HEIC decoding is needed.
