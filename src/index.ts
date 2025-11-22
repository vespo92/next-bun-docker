import * as fs from 'node:fs';
import * as path from 'node:path';
import type { NextConfig } from 'next';

// ============================================================================
// Types - Exported for testing and external use
// ============================================================================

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
   * Auto-load path aliases from tsconfig.json
   * @default true
   */
  loadTsConfig?: boolean;

  /**
   * Path to tsconfig.json (relative to project root)
   * @default 'tsconfig.json'
   */
  tsConfigPath?: string;
}

/**
 * Webpack context passed by Next.js - exported for type-safe testing
 */
export interface WebpackConfigContext {
  dir: string;
  isServer: boolean;
  dev?: boolean;
  buildId?: string;
  config?: NextConfig;
  defaultLoaders?: Record<string, unknown>;
  totalPages?: number;
  webpack?: unknown;
}

/**
 * Minimal webpack resolve configuration
 */
export interface WebpackResolveConfig {
  symlinks?: boolean;
  alias?: Record<string, string | string[]>;
  extensions?: string[];
  fallback?: Record<string, boolean | string>;
}

export interface WebpackConfig {
  resolve?: WebpackResolveConfig;
  [key: string]: unknown;
}

// ============================================================================
// Environment Detection
// ============================================================================

interface DetectionResult {
  isBun: boolean;
  reason: string;
}

/**
 * Detects if running in a Bun environment with reason
 */
function detectBunEnvironment(): DetectionResult {
  if (process.env.DOCKER_BUILD === 'true') {
    return { isBun: true, reason: 'DOCKER_BUILD=true' };
  }
  if (process.env.BUN_RUNTIME === 'true') {
    return { isBun: true, reason: 'BUN_RUNTIME=true' };
  }
  if (process.argv[0]?.includes('bun')) {
    return { isBun: true, reason: `process.argv[0]=${process.argv[0]}` };
  }
  if (process.versions?.bun) {
    return { isBun: true, reason: `process.versions.bun=${process.versions.bun}` };
  }
  return { isBun: false, reason: 'No Bun indicators found' };
}

/**
 * Simple boolean check for backwards compatibility
 */
export function isBunEnvironment(): boolean {
  return detectBunEnvironment().isBun;
}

// ============================================================================
// TSConfig Path Loading
// ============================================================================

interface TsConfigPaths {
  aliases: Record<string, string>;
  baseUrl?: string;
  source: string;
}

/**
 * Load path aliases from tsconfig.json
 * Returns empty aliases if file doesn't exist or can't be parsed
 */
function loadTsConfigPaths(
  projectDir: string,
  tsConfigPath: string,
  debug: boolean
): TsConfigPaths {
  const fullPath = path.resolve(projectDir, tsConfigPath);

  if (!fs.existsSync(fullPath)) {
    if (debug) {
      console.log(`   ℹ️  No tsconfig found at ${tsConfigPath}`);
    }
    return { aliases: {}, source: 'none' };
  }

  try {
    const content = fs.readFileSync(fullPath, 'utf-8');
    // Remove comments (simple approach - handles // and /* */ style)
    const jsonContent = content.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*/g, '');

    const tsConfig = JSON.parse(jsonContent);
    const compilerOptions = tsConfig.compilerOptions || {};
    const paths = compilerOptions.paths || {};
    const baseUrl = compilerOptions.baseUrl || '.';

    const aliases: Record<string, string> = {};
    const baseDir = path.resolve(projectDir, baseUrl);

    for (const [alias, targets] of Object.entries(paths)) {
      if (Array.isArray(targets) && targets.length > 0) {
        // Convert "@/*" to "@" format and resolve the path
        const cleanAlias = alias.replace(/\/\*$/, '');
        const targetPath = (targets[0] as string).replace(/\/\*$/, '');
        aliases[cleanAlias] = path.resolve(baseDir, targetPath);
      }
    }

    if (debug && Object.keys(aliases).length > 0) {
      console.log(`   📖 Loaded ${Object.keys(aliases).length} aliases from ${tsConfigPath}`);
    }

    return { aliases, baseUrl, source: tsConfigPath };
  } catch (error) {
    if (debug) {
      console.log(`   ⚠️  Could not parse ${tsConfigPath}: ${(error as Error).message}`);
    }
    return { aliases: {}, source: 'error' };
  }
}

// ============================================================================
// Default Aliases
// ============================================================================

function getDefaultAliases(dir: string): Record<string, string> {
  return {
    '@': path.resolve(dir, 'src'),
    '@/components': path.resolve(dir, 'src/components'),
    '@/lib': path.resolve(dir, 'src/lib'),
    '@/utils': path.resolve(dir, 'src/utils'),
    '@/styles': path.resolve(dir, 'src/styles'),
    '@/types': path.resolve(dir, 'src/types'),
    '@/hooks': path.resolve(dir, 'src/hooks'),
    '@/app': path.resolve(dir, 'src/app'),
    '@/pages': path.resolve(dir, 'src/pages'),
  };
}

// ============================================================================
// Validation & Warnings
// ============================================================================

interface ValidationResult {
  warnings: string[];
  errors: string[];
}

function validateOptions(options: NextBunDockerOptions): ValidationResult {
  const warnings: string[] = [];
  const errors: string[] = [];

  // Validate aliases are proper paths
  if (options.aliases) {
    for (const [alias, target] of Object.entries(options.aliases)) {
      if (typeof target !== 'string') {
        errors.push(`Alias "${alias}" must be a string path, got ${typeof target}`);
      }
    }
  }

  // Validate detectBun is a function
  if (options.detectBun !== undefined && typeof options.detectBun !== 'function') {
    errors.push(`detectBun must be a function, got ${typeof options.detectBun}`);
  }

  return { warnings, errors };
}

function checkDirectoryExists(aliasPath: string, aliasName: string, debug: boolean): boolean {
  if (!fs.existsSync(aliasPath)) {
    if (debug) {
      console.log(`   ⚠️  Alias "${aliasName}" points to non-existent: ${aliasPath}`);
    }
    return false;
  }
  return true;
}

// ============================================================================
// Main Plugin
// ============================================================================

/**
 * Next.js plugin to fix Bun + Docker build issues
 *
 * @example Basic usage
 * ```js
 * // next.config.js
 * const { withBunDocker } = require('next-bun-docker');
 *
 * module.exports = withBunDocker({
 *   // your next config
 * });
 * ```
 *
 * @example With tsconfig.json auto-loading (default)
 * ```js
 * // Automatically reads paths from tsconfig.json
 * module.exports = withBunDocker({});
 * ```
 *
 * @example With debug mode for troubleshooting
 * ```js
 * module.exports = withBunDocker({}, { debug: true });
 * ```
 *
 * @example With custom aliases
 * ```js
 * module.exports = withBunDocker({}, {
 *   aliases: {
 *     '@custom': './src/custom',
 *   },
 *   debug: true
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
    detectBun,
    loadTsConfig = true,
    tsConfigPath = 'tsconfig.json',
  } = options;

  // Validate options early (before webpack runs)
  const validation = validateOptions(options);
  if (validation.errors.length > 0) {
    throw new Error(`next-bun-docker configuration error:\n  ${validation.errors.join('\n  ')}`);
  }

  return {
    ...nextConfig,
    webpack: (initialConfig, context) => {
      // Call the original webpack function if it exists
      let config = initialConfig;
      if (typeof nextConfig.webpack === 'function') {
        config = nextConfig.webpack(config, context);
      }

      // Detect Bun environment
      const detection = detectBun
        ? { isBun: detectBun(), reason: 'custom detectBun()' }
        : detectBunEnvironment();

      // Only apply fixes in Bun environment
      if (detection.isBun) {
        if (debug) {
          console.log('');
          console.log('🔧 next-bun-docker: Detected Bun environment');
          console.log(`   Reason: ${detection.reason}`);
          console.log(`   Build type: ${context.isServer ? 'server' : 'client'}`);
        }

        // Disable symlinks resolution for Docker compatibility
        config.resolve = config.resolve || {};
        config.resolve.symlinks = false;

        const { dir, isServer } = context;

        // Load aliases from tsconfig.json if enabled
        let tsConfigAliases: Record<string, string> = {};
        if (loadTsConfig) {
          const loaded = loadTsConfigPaths(dir, tsConfigPath, debug);
          tsConfigAliases = loaded.aliases;
        }

        // Get default aliases as fallback
        const defaultAliases = getDefaultAliases(dir);

        // Merge aliases: defaults < tsconfig < user-provided
        // This allows tsconfig to override defaults, and user options to override everything
        const mergedAliases = {
          ...defaultAliases,
          ...tsConfigAliases,
          ...aliases,
        };

        // Validate alias paths exist (in debug mode)
        if (debug) {
          let validCount = 0;
          for (const [name, aliasPath] of Object.entries(mergedAliases)) {
            if (checkDirectoryExists(aliasPath, name, false)) {
              validCount++;
            }
          }
          console.log(`   📁 ${validCount}/${Object.keys(mergedAliases).length} alias paths exist`);
        }

        // Merge with existing webpack aliases
        config.resolve.alias = {
          ...((config.resolve.alias as Record<string, string>) || {}),
          ...mergedAliases,
        };

        // Ensure proper module resolution
        config.resolve.extensions = config.resolve.extensions || [
          '.ts',
          '.tsx',
          '.js',
          '.jsx',
          '.json',
        ];

        // Add fallback for Node.js built-ins if needed (client-side only)
        if (!isServer) {
          config.resolve.fallback = {
            ...config.resolve.fallback,
            fs: false,
            path: false,
            crypto: false,
          };
        }

        if (debug) {
          console.log('');
          console.log('✅ next-bun-docker: Configuration applied');
          console.log('   • Symlinks: disabled');
          console.log(`   • Aliases: ${Object.keys(mergedAliases).length} configured`);
          console.log(`   • Extensions: ${config.resolve.extensions.join(', ')}`);
          if (!isServer) {
            console.log('   • Node.js fallbacks: fs, path, crypto disabled');
          }
          console.log('');
        }
      } else if (debug) {
        console.log('');
        console.log('ℹ️  next-bun-docker: Skipped (not in Bun environment)');
        console.log(`   Reason: ${detection.reason}`);
        console.log('   Set DOCKER_BUILD=true or BUN_RUNTIME=true to enable');
        console.log('');
      }

      return config;
    },
  };
}

// Default export for convenience
export default withBunDocker;
