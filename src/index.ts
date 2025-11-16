import type { NextConfig } from 'next';
import * as path from 'path';
import * as fs from 'fs';

export interface NextBunDockerOptions {
  /**
   * Additional path aliases to add to webpack config
   * @default {}
   */
  aliases?: Record<string, string>;

  /**
   * Enable debug logging
   * @default false
   */
  debug?: boolean;

  /**
   * Custom detection logic for Bun environment
   * @default auto-detect based on runtime and env vars
   */
  detectBun?: () => boolean;

  /**
   * Custom detection logic for Docker environment
   * @default auto-detect based on env vars and filesystem markers
   */
  detectDocker?: () => boolean;

  /**
   * Auto-detect path aliases from tsconfig.json
   * @default true
   */
  autoDetectAliases?: boolean;

  /**
   * Force apply fixes even if environment detection fails
   * @default false
   */
  force?: boolean;

  /**
   * Selectively apply specific fixes
   * @default { symlinks: true, aliases: true, fallbacks: true }
   */
  applyFixes?: {
    /** Disable symlinks for Docker compatibility */
    symlinks?: boolean;
    /** Configure path aliases */
    aliases?: boolean;
    /** Add Node.js fallbacks for client bundles */
    fallbacks?: boolean;
  };
}

/**
 * Detects if running in a Docker container
 */
function isDockerEnvironment(): boolean {
  // Check explicit env var
  if (process.env.DOCKER_BUILD === 'true' || process.env.DOCKERIZED === 'true') {
    return true;
  }

  // Check for .dockerenv file (common Docker marker)
  try {
    if (fs.existsSync('/.dockerenv')) {
      return true;
    }
  } catch {}

  // Check cgroup for docker indicator (Linux containers)
  try {
    const cgroupContent = fs.readFileSync('/proc/self/cgroup', 'utf8');
    if (cgroupContent.includes('docker') || cgroupContent.includes('containerd')) {
      return true;
    }
  } catch {}

  return false;
}

/**
 * Detects if running with Bun runtime
 */
function isBunRuntime(): boolean {
  return (
    process.env.BUN_RUNTIME === 'true' ||
    process.argv[0]?.includes('bun') ||
    !!process.versions?.bun ||
    typeof (globalThis as any).Bun !== 'undefined'
  );
}

/**
 * Legacy detection for backwards compatibility
 */
function isBunEnvironment(): boolean {
  return isDockerEnvironment() || isBunRuntime();
}

/**
 * Reads tsconfig.json and extracts path aliases
 */
function getTsConfigAliases(projectDir: string, debug: boolean = false): Record<string, string> {
  const tsConfigPath = path.join(projectDir, 'tsconfig.json');
  const aliases: Record<string, string> = {};

  try {
    if (!fs.existsSync(tsConfigPath)) {
      if (debug) {
        console.log('   ℹ tsconfig.json not found, skipping auto-detection');
      }
      return aliases;
    }

    const tsConfigContent = fs.readFileSync(tsConfigPath, 'utf8');
    // Remove comments and parse JSON
    const cleanedContent = tsConfigContent.replace(/\/\*[\s\S]*?\*\/|\/\/.*/g, '');
    const tsConfig = JSON.parse(cleanedContent);

    const paths = tsConfig?.compilerOptions?.paths || {};
    const baseUrl = tsConfig?.compilerOptions?.baseUrl || '.';

    for (const [alias, targets] of Object.entries(paths)) {
      if (Array.isArray(targets) && targets.length > 0) {
        // Remove glob patterns (*, etc.) from alias and target
        const cleanAlias = alias.replace(/\/\*$/, '');
        const cleanTarget = (targets[0] as string).replace(/\/\*$/, '');

        // Resolve relative to baseUrl
        const absolutePath = path.resolve(projectDir, baseUrl, cleanTarget);
        aliases[cleanAlias] = absolutePath;

        if (debug) {
          console.log(`   ✓ Detected alias: ${cleanAlias} -> ${absolutePath}`);
        }
      }
    }
  } catch (error) {
    if (debug) {
      console.warn(`   ⚠ Failed to parse tsconfig.json: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  return aliases;
}

/**
 * Gets default fallback aliases for common Next.js patterns
 */
function getDefaultAliases(projectDir: string): Record<string, string> {
  const srcDir = path.resolve(projectDir, 'src');
  const hasSrcDir = fs.existsSync(srcDir);

  if (!hasSrcDir) {
    // Root-level structure
    return {
      '@': projectDir,
      '@/components': path.resolve(projectDir, 'components'),
      '@/lib': path.resolve(projectDir, 'lib'),
      '@/utils': path.resolve(projectDir, 'utils'),
      '@/styles': path.resolve(projectDir, 'styles'),
      '@/types': path.resolve(projectDir, 'types'),
      '@/hooks': path.resolve(projectDir, 'hooks'),
      '@/app': path.resolve(projectDir, 'app'),
      '@/pages': path.resolve(projectDir, 'pages'),
    };
  }

  // src/ structure
  return {
    '@': srcDir,
    '@/components': path.resolve(srcDir, 'components'),
    '@/lib': path.resolve(srcDir, 'lib'),
    '@/utils': path.resolve(srcDir, 'utils'),
    '@/styles': path.resolve(srcDir, 'styles'),
    '@/types': path.resolve(srcDir, 'types'),
    '@/hooks': path.resolve(srcDir, 'hooks'),
    '@/app': path.resolve(srcDir, 'app'),
    '@/pages': path.resolve(srcDir, 'pages'),
  };
}

/**
 * Next.js plugin to fix Bun + Docker build issues
 *
 * @example
 * ```js
 * // next.config.js
 * const { withBunDocker } = require('next-bun-docker');
 *
 * module.exports = withBunDocker({
 *   // your next config
 * });
 * ```
 *
 * @example
 * ```js
 * // With options - selective fixes
 * module.exports = withBunDocker(config, {
 *   debug: true,
 *   applyFixes: {
 *     symlinks: true,  // Only fix symlinks
 *     aliases: false,  // Don't touch aliases
 *     fallbacks: false // Don't add fallbacks
 *   }
 * });
 * ```
 */
export function withBunDocker(
  nextConfig: NextConfig = {},
  options: NextBunDockerOptions = {}
): NextConfig {
  const {
    aliases = {},
    debug = false,
    detectBun = isBunEnvironment,
    detectDocker = isDockerEnvironment,
    autoDetectAliases = true,
    force = false,
    applyFixes = {}
  } = options;

  // Default fixes configuration
  const fixes = {
    symlinks: applyFixes.symlinks ?? true,
    aliases: applyFixes.aliases ?? true,
    fallbacks: applyFixes.fallbacks ?? true,
  };

  return {
    ...nextConfig,
    webpack: (config, context) => {
      // Call the original webpack function if it exists
      if (typeof nextConfig.webpack === 'function') {
        config = nextConfig.webpack(config, context);
      }

      const inBunRuntime = detectBun();
      const inDocker = detectDocker();
      const shouldApplyFixes = force || (inBunRuntime && inDocker);

      if (debug) {
        console.log('🔧 next-bun-docker: Environment detection');
        console.log(`   - Bun runtime: ${inBunRuntime ? '✓' : '✗'}`);
        console.log(`   - Docker container: ${inDocker ? '✓' : '✗'}`);
        console.log(`   - Applying fixes: ${shouldApplyFixes ? '✓' : '✗'}`);
      }

      // Only apply fixes when needed
      if (shouldApplyFixes) {
        if (debug) {
          console.log('🔧 next-bun-docker: Applying webpack fixes');
        }

        config.resolve = config.resolve || {};
        const { dir, isServer } = context;

        // Fix 1: Disable symlinks resolution for Docker compatibility
        if (fixes.symlinks) {
          config.resolve.symlinks = false;
          if (debug) {
            console.log('   ✓ Symlinks disabled (Docker compatibility)');
          }
        }

        // Fix 2: Configure TypeScript path aliases
        if (fixes.aliases) {
          // Build alias priority: user config > tsconfig.json > defaults
          let resolvedAliases: Record<string, string> = {};

          // 1. Start with defaults based on project structure
          const defaultAliases = getDefaultAliases(dir);
          resolvedAliases = { ...defaultAliases };

          // 2. Auto-detect from tsconfig.json if enabled
          if (autoDetectAliases) {
            const tsConfigAliases = getTsConfigAliases(dir, debug);
            resolvedAliases = { ...resolvedAliases, ...tsConfigAliases };
          }

          // 3. Apply user-provided aliases (highest priority)
          resolvedAliases = { ...resolvedAliases, ...aliases };

          // Merge with existing webpack aliases
          config.resolve.alias = {
            ...config.resolve.alias,
            ...resolvedAliases,
          };

          if (debug) {
            console.log(`   ✓ Path aliases configured (${Object.keys(resolvedAliases).length} aliases)`);
          }
        }

        // Ensure proper module resolution
        config.resolve.extensions = config.resolve.extensions || [
          '.ts',
          '.tsx',
          '.js',
          '.jsx',
          '.json',
        ];

        // Fix 3: Add fallback for Node.js built-ins in client bundles
        if (fixes.fallbacks && !isServer) {
          config.resolve.fallback = {
            ...config.resolve.fallback,
            fs: false,
            path: false,
            crypto: false,
          };

          if (debug) {
            console.log('   ✓ Node.js fallbacks configured (client bundle)');
          }
        }

        if (debug) {
          console.log('🔧 next-bun-docker: Webpack config updated successfully');
        }
      } else if (debug) {
        console.log('ℹ next-bun-docker: Skipping fixes (environment not detected)');
      }

      return config;
    },
  };
}

// Default export for convenience
export default withBunDocker;