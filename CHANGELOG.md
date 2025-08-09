# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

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