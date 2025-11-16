# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [2.0.0] - 2025-11-16

### Added
- **Automatic tsconfig.json path alias detection** - Plugin now auto-reads and applies path aliases from your tsconfig.json
- **Separate Docker and Bun runtime detection** - More precise environment detection with dedicated functions
- **Selective fix application** - New `applyFixes` option to enable/disable specific fixes (symlinks, aliases, fallbacks)
- **Force mode** - New `force` option to apply fixes even without environment detection
- **Auto-detect aliases toggle** - New `autoDetectAliases` option to control tsconfig.json reading
- **Custom Docker detection** - New `detectDocker` option for custom Docker environment detection
- **Enhanced Docker detection** - Checks `/.dockerenv` file and `/proc/self/cgroup` in addition to env vars
- **Enhanced Bun detection** - Checks `globalThis.Bun` availability for better runtime detection
- **Project structure awareness** - Automatically detects and supports both `src/` and root-level project structures

### Changed
- **BREAKING:** Default behavior now requires BOTH Bun AND Docker detection (use `force: true` to override)
- **BREAKING:** Path aliases now prioritize tsconfig.json over hardcoded defaults
- **Improved:** Path alias resolution now has clear priority: user config > tsconfig.json > defaults
- **Improved:** Environment detection is now more robust and separated by concern
- **Improved:** Debug output now shows detailed environment detection results
- **Improved:** Better support for on-premise deployments without Docker

### Fixed
- Fixed hardcoded `src/` directory assumption - now detects actual project structure
- Fixed overly broad environment detection that applied fixes unnecessarily
- Fixed path aliases not respecting user's tsconfig.json configuration

### Documentation
- Added comprehensive on-premise deployment scenarios
- Added troubleshooting section for bare metal deployments
- Added examples for selective fix application
- Added "When Do You Need This?" decision guide
- Clarified environment detection mechanisms
- Updated configuration options table with all new options

## [1.0.0] - 2025-08-09

### Added
- Initial release of next-bun-docker
- Automatic detection of Bun + Docker environment
- Webpack symlinks resolution fix for Docker containers
- TypeScript path alias resolution at webpack level
- Default path aliases for common Next.js patterns
- Debug mode for troubleshooting
- Custom detection function support
- Built with Bun for optimal performance

### Features
- Zero-config solution for Bun + Next.js + Docker builds
- Automatic environment detection (DOCKER_BUILD, BUN_RUNTIME, process.versions.bun)
- Configurable path aliases with sensible defaults
- TypeScript support with full type definitions
- CommonJS output for maximum compatibility

[1.0.0]: https://github.com/vespo92/next-bun-docker/releases/tag/v1.0.0