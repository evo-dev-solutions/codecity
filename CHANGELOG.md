# Changelog

All notable changes to this project are documented here. Format: [Keep a Changelog](https://keepachangelog.com), versioning: SemVer.

## [1.1.0] - 2026-12-05

### Added

- English interface by default with a one-click switch to French (`?lang=fr`, remembered per browser); all dynamic text, number and date formats follow the language.
- `scripts/screenshots.ts` to regenerate the README screenshots reproducibly.

### Changed

- The live demo now lives on the Evo Dev Solutions portal: https://evo-dev-solutions.netlify.app/codecity/
- README screenshots retaken in English.

## [1.0.0] - 2026-12-05

### Added

- Repository analysis through the GitHub REST API (metadata, recursive tree, languages) with one-hour local cache.
- WebGL2 instanced city renderer with procedural windows, district plates, dusk sky and fog.
- Nested squarified treemap layout; size and flat height modes; language, role and depth colour modes.
- File inspector with code preview and local import resolution drawn as animated light arcs.
- Search with keyboard navigation, language filtering, repository statistics, famous repository gallery.
- Shareable URLs, captioned PNG export, keyboard shortcuts, touch controls, responsive layout.
- Built-in snapshot of CodeCity's own source as an offline fallback.
- Unit, integration and Playwright end-to-end test suites; GitHub Actions CI.
