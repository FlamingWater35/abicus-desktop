# Third-party notices

## Abicus

This project bundles and redistributes the **Abicus** scientific calculator.

- Upstream: https://github.com/digabi/abicus
- Copyright: Digabi
- License: MIT (see `upstream/abicus/LICENCE.md`)

Abicus is consumed unmodified as a git submodule at `upstream/abicus`. The
desktop shell in this repository only wraps it: it imports the upstream React
entry points, providers and stylesheet, and adds window chrome around them.

## Fonts

Abicus ships IBM Plex Sans Condensed and Jost in `upstream/abicus/src/assets/fonts`:

- IBM Plex Sans Condensed — SIL Open Font License 1.1
- Jost — SIL Open Font License 1.1

The build serves these files from the submodule without copying or modifying
them.

## Rust and JavaScript dependencies

See `package-lock.json` and `src-tauri/Cargo.lock` for the full dependency trees
and their licenses.
