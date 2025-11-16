# next-bun-docker

[![npm version](https://badge.fury.io/js/next-bun-docker.svg)](https://www.npmjs.com/package/next-bun-docker)
[![CI](https://github.com/vespo92/next-bun-docker/actions/workflows/ci.yml/badge.svg)](https://github.com/vespo92/next-bun-docker/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![npm downloads](https://img.shields.io/npm/dm/next-bun-docker.svg)](https://www.npmjs.com/package/next-bun-docker)
[![GitHub issues](https://img.shields.io/github/issues/vespo92/next-bun-docker)](https://github.com/vespo92/next-bun-docker/issues)

Fix Next.js build issues when using Bun in Docker containers. This plugin resolves webpack configuration problems that occur when Bun spawns Node.js for webpack compilation in containerized environments.

## The Problem

When building Next.js applications with Bun inside Docker containers, you may encounter:
- `Module not found: Can't resolve '@/components/...'` errors
- TypeScript path alias resolution failures
- Symlink-related issues in Docker's filesystem layer
- Build failures despite working locally

## The Solution

This plugin intelligently detects Bun+Docker environments and applies targeted webpack fixes to ensure successful builds. It now features:
- ✅ Automatic tsconfig.json path alias detection
- ✅ Support for both `src/` and root-level project structures
- ✅ Selective fix application for fine-grained control
- ✅ Separate Bun and Docker environment detection
- ✅ On-premise deployment optimizations

## Installation

```bash
npm install next-bun-docker
# or
yarn add next-bun-docker
# or
pnpm add next-bun-docker
# or
bun add next-bun-docker
```

## Usage

### Basic Setup

```js
// next.config.js
const { withBunDocker } = require('next-bun-docker');

module.exports = withBunDocker({
  // your existing Next.js config
});
```

### With Options

```js
// next.config.js
const { withBunDocker } = require('next-bun-docker');

module.exports = withBunDocker(
  {
    // your existing Next.js config
  },
  {
    // Enable debug logging to see what's happening
    debug: true,

    // Auto-detect aliases from tsconfig.json (default: true)
    autoDetectAliases: true,

    // Add custom path aliases (highest priority)
    aliases: {
      '@custom': './src/custom',
    },

    // Selectively apply fixes
    applyFixes: {
      symlinks: true,   // Disable symlinks (Docker-specific)
      aliases: true,    // Configure path aliases
      fallbacks: true,  // Add Node.js fallbacks
    },
  }
);
```

### On-Premise Deployments

For on-premise deployments without Docker:

```js
// next.config.js
const { withBunDocker } = require('next-bun-docker');

module.exports = withBunDocker(
  {
    // your config
  },
  {
    // Only apply alias fixes, skip Docker-specific symlink fixes
    applyFixes: {
      symlinks: false,
      aliases: true,
      fallbacks: true,
    },
    // Force apply even without Docker detection
    force: true,
  }
);
```

### TypeScript/ES Modules

```ts
// next.config.mjs
import { withBunDocker } from 'next-bun-docker';

export default withBunDocker({
  // your existing Next.js config
});
```

### Docker Build

In your Dockerfile, ensure you set the environment variable:

```dockerfile
FROM oven/bun:latest

WORKDIR /app
COPY . .

RUN bun install

# This helps the plugin detect the Docker environment
ENV DOCKER_BUILD=true

RUN bun run build

CMD ["bun", "run", "start"]
```

## How It Works

The plugin intelligently:
1. **Detects environment** - Separately checks for Bun runtime AND Docker container
2. **Auto-detects path aliases** - Reads your `tsconfig.json` to extract path mappings
3. **Adapts to project structure** - Works with both `src/` and root-level layouts
4. **Applies selective fixes**:
   - Disables webpack symlink resolution (Docker-specific)
   - Configures TypeScript path aliases (Bun+webpack issue)
   - Adds Node.js built-in fallbacks for client bundles
5. **Only activates when needed** - By default, requires both Bun AND Docker (override with `force`)

## Configuration Options

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `aliases` | `object` | `{}` | Additional path aliases (highest priority) |
| `debug` | `boolean` | `false` | Enable debug logging to see what's applied |
| `detectBun` | `function` | Auto-detect | Custom function for Bun runtime detection |
| `detectDocker` | `function` | Auto-detect | Custom function for Docker container detection |
| `autoDetectAliases` | `boolean` | `true` | Auto-read path aliases from tsconfig.json |
| `force` | `boolean` | `false` | Force apply fixes even without environment detection |
| `applyFixes` | `object` | All enabled | Selectively enable/disable specific fixes |
| `applyFixes.symlinks` | `boolean` | `true` | Disable symlink resolution |
| `applyFixes.aliases` | `boolean` | `true` | Configure path aliases |
| `applyFixes.fallbacks` | `boolean` | `true` | Add Node.js built-in fallbacks |

## Path Alias Resolution Priority

The plugin uses a smart priority system for path aliases:

1. **Your `tsconfig.json`** (auto-detected by default)
2. **Your custom aliases** (highest priority, overrides everything)
3. **Fallback defaults** (only if not in tsconfig.json)

### Fallback Aliases

If `tsconfig.json` is not found or doesn't define aliases, these defaults are used:

**For `src/` structure:**
- `@` → `src/`
- `@/components` → `src/components/`
- `@/lib`, `@/utils`, `@/styles`, `@/types`, `@/hooks`, `@/app`, `@/pages` (all under `src/`)

**For root-level structure:**
- `@` → `./`
- `@/components` → `./components/`
- `@/lib`, `@/utils`, etc. (all at root level)

The plugin automatically detects your project structure!

## Environment Detection

### Docker Detection
The plugin detects Docker containers by checking:
- `DOCKER_BUILD=true` or `DOCKERIZED=true` environment variables
- `/.dockerenv` file presence
- `/proc/self/cgroup` containing 'docker' or 'containerd'

### Bun Runtime Detection
The plugin detects Bun by checking:
- `BUN_RUNTIME=true` environment variable
- Process argv containing 'bun'
- `process.versions.bun` presence
- `globalThis.Bun` availability

**Note:** By default, fixes are only applied when BOTH Bun AND Docker are detected. Use `force: true` to override.

## Troubleshooting

### Build still failing?

1. **Enable debug mode** to see exactly what's happening:
   ```js
   withBunDocker(config, { debug: true })
   ```

2. **Check environment detection**:
   - For Docker: Set `DOCKER_BUILD=true` in your Dockerfile
   - For Bun: Ensure you're running with `bun run build`

3. **Verify tsconfig.json paths**:
   - The plugin auto-reads your tsconfig.json
   - Check that `compilerOptions.paths` is correctly configured
   - Enable debug to see detected aliases

4. **Try forcing fixes**:
   ```js
   withBunDocker(config, { force: true, debug: true })
   ```

### On-Premise Without Docker?

If you're running Bun on bare metal (no Docker):

```js
withBunDocker(config, {
  force: true,              // Force apply fixes
  applyFixes: {
    symlinks: false,        // Skip Docker-specific fix
    aliases: true,          // Keep alias resolution
    fallbacks: true,        // Keep fallbacks
  }
})
```

### Selective Fixes

Apply only specific fixes:

```js
// Only fix path aliases, nothing else
withBunDocker(config, {
  force: true,
  applyFixes: {
    symlinks: false,
    aliases: true,
    fallbacks: false,
  }
})
```

### Custom Detection

Override environment detection:

```js
withBunDocker(config, {
  detectDocker: () => process.env.MY_DOCKER_FLAG === 'true',
  detectBun: () => process.env.USE_BUN === 'true',
})
```

### tsconfig.json Not Detected?

If your tsconfig.json is in a non-standard location:

```js
withBunDocker(config, {
  autoDetectAliases: false,  // Disable auto-detection
  aliases: {
    // Manually specify your aliases
    '@': './src',
    '@/components': './src/components',
  }
})
```

## Why This Exists

Next.js's webpack configuration makes assumptions about module resolution that break when:
- Bun spawns Node.js for webpack compilation (path alias resolution)
- Docker's filesystem layer affects symlink resolution (symlink issues)
- TypeScript path aliases need explicit webpack configuration in hybrid environments

### When Do You Need This?

**YES, you need this if:**
- ✅ Running Bun + Next.js in Docker containers
- ✅ Deploying containerized apps on-premise
- ✅ Experiencing webpack path alias errors with Bun
- ✅ Getting "Module not found" errors in Docker builds

**NO, you probably don't need this if:**
- ❌ Using Next.js with Node.js (not Bun)
- ❌ Running Bun directly without Docker AND no path alias issues
- ❌ Using Next.js 13+ with Turbopack exclusively (bypasses webpack)

### On-Premise Deployment Scenarios

**Scenario 1: Containerized On-Premise**
```js
// Standard setup - auto-detects Docker + Bun
withBunDocker(config)
```

**Scenario 2: Bare Metal On-Premise**
```js
// Force apply only needed fixes
withBunDocker(config, {
  force: true,
  applyFixes: {
    symlinks: false,  // Not needed without Docker
    aliases: true,    // Needed for Bun + webpack
  }
})
```

**Scenario 3: Mixed Environment**
```js
// Custom detection for your infrastructure
withBunDocker(config, {
  detectDocker: () => process.env.DEPLOYMENT_TYPE === 'container',
  detectBun: () => true,
})
```

## Development

This package is built with Bun (because we believe in it!):

```bash
bun install        # Install dependencies
bun run build:all  # Build with Bun + generate types
bun run test       # Run tests (when added)
```

## Contributing

Issues and PRs welcome! If you encounter build issues with Bun+Docker+Next.js, please open an issue with:
- Your Next.js version
- Your Bun version
- Your Dockerfile
- The error message

## License

MIT

## Author

Created by vespo92 for the ESPO Engineering platform and the wider Next.js community.