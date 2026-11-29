# Graph AVIF encoder

Single-thread Emscripten module and WASM from [@jsquash/avif 2.1.1](https://www.npmjs.com/package/@jsquash/avif/v/2.1.1). The application calls the encoder in a worker on demand. Files have an ES module extension and a SHA-256 prefix in the binary filename.

- Archive integrity: sha512-LMRxd0fMgfCLtobDh0/sFYJMMiRJTNYSEEWvRDKXlAeZ08t3gI5V+1thIT0XjXJ+SVG7Zug9B0XPyx0Ti5VRNA==
- [Build recipe](https://github.com/jamsinclair/jSquash/blob/main/packages/avif/codec/Makefile)
- License and patent notices are adjacent to the distributed files.
