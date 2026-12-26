# Third-party engine distribution

- Library: Three.js, version 0.160.0 (unchanged from FRF's previous CDN import).
- Source: https://registry.npmjs.org/three/-/three-0.160.0.tgz
- License: MIT; see THREE-LICENSE.txt (from the published package).
- Included file: package/build/three.module.min.js, unmodified.
- Registry SHA-512 integrity: sha512-DLU8lc0zNIPkM7rH5/e1Ks1Z8tWCGRq6g8mPowdDJpw1CFBJMU7UoJjC6PefXW7z//SSl0b2+GCw14LB+uDhng==
- SHA-256 of included module: 3e690ac7d180b0aadf0891bea39eec643e29e2d3e75c99b18689518665f69ba6
- SHA-256 of included license: 852e0e8699169bf9f6fdc6bda3e682d078dcbc738b5d33e74df594721bff271d

The library is packaged with the web/app distribution, not fetched during play. No new engine version, service, account or paid dependency was added. To update, verify the official package integrity, preserve the license, update the import/manifest if needed, bump the service-worker cache version, update hashes and run all client/browser tests.
