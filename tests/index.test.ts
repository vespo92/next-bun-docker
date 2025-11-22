import { afterEach, beforeEach, describe, expect, it, mock } from 'bun:test';
import * as fs from 'node:fs';
import * as path from 'node:path';
import type { NextConfig } from 'next';
import {
  type NextBunDockerOptions,
  type WebpackConfig,
  type WebpackConfigContext,
  isBunEnvironment,
  withBunDocker,
} from '../src/index';

// ============================================================================
// Test Helpers
// ============================================================================

function createWebpackConfig(overrides: Partial<WebpackConfig> = {}): WebpackConfig {
  return {
    resolve: {},
    ...overrides,
  };
}

function createContext(overrides: Partial<WebpackConfigContext> = {}): WebpackConfigContext {
  return {
    dir: '/app',
    isServer: false,
    ...overrides,
  };
}

function getWebpackResult(
  nextConfig: NextConfig,
  webpackConfig: WebpackConfig = createWebpackConfig(),
  context: WebpackConfigContext = createContext()
): WebpackConfig {
  const config = withBunDocker(nextConfig);
  if (typeof config.webpack !== 'function') {
    throw new Error('webpack is not a function');
  }
  return config.webpack(webpackConfig, context) as WebpackConfig;
}

function getWebpackResultWithOptions(
  nextConfig: NextConfig,
  options: NextBunDockerOptions,
  webpackConfig: WebpackConfig = createWebpackConfig(),
  context: WebpackConfigContext = createContext()
): WebpackConfig {
  const config = withBunDocker(nextConfig, options);
  if (typeof config.webpack !== 'function') {
    throw new Error('webpack is not a function');
  }
  return config.webpack(webpackConfig, context) as WebpackConfig;
}

// ============================================================================
// Tests
// ============================================================================

describe('withBunDocker', () => {
  let originalEnv: NodeJS.ProcessEnv;
  let originalArgv: string[];
  let originalVersions: typeof process.versions;

  beforeEach(() => {
    originalEnv = { ...process.env };
    originalArgv = [...process.argv];
    originalVersions = process.versions;
    // Clear Bun indicators by default
    process.env.DOCKER_BUILD = undefined;
    process.env.BUN_RUNTIME = undefined;
  });

  afterEach(() => {
    process.env = originalEnv;
    process.argv = originalArgv;
    // Restore process.versions
    Object.defineProperty(process, 'versions', {
      value: originalVersions,
      writable: true,
      configurable: true,
    });
  });

  // Helper to simulate non-Bun environment
  function simulateNonBunEnvironment() {
    process.env.DOCKER_BUILD = undefined;
    process.env.BUN_RUNTIME = undefined;
    process.argv[0] = '/usr/local/bin/node';
    // Override process.versions to remove bun
    Object.defineProperty(process, 'versions', {
      value: { ...originalVersions, bun: undefined },
      writable: true,
      configurable: true,
    });
  }

  // --------------------------------------------------------------------------
  // Environment Detection
  // --------------------------------------------------------------------------

  describe('Environment Detection', () => {
    it('should detect DOCKER_BUILD environment variable', () => {
      process.env.DOCKER_BUILD = 'true';

      const result = getWebpackResult({});

      expect(result.resolve?.symlinks).toBe(false);
    });

    it('should detect BUN_RUNTIME environment variable', () => {
      process.env.BUN_RUNTIME = 'true';

      const result = getWebpackResult({});

      expect(result.resolve?.symlinks).toBe(false);
    });

    it('should detect bun in process.argv', () => {
      process.argv[0] = '/usr/local/bin/bun';

      const result = getWebpackResult({});

      expect(result.resolve?.symlinks).toBe(false);
    });

    it('should not apply fixes when not in Bun environment', () => {
      simulateNonBunEnvironment();

      const result = getWebpackResult({});

      expect(result.resolve?.symlinks).toBeUndefined();
    });

    it('should export isBunEnvironment helper', () => {
      expect(typeof isBunEnvironment).toBe('function');

      process.env.DOCKER_BUILD = 'true';
      expect(isBunEnvironment()).toBe(true);

      simulateNonBunEnvironment();
      expect(isBunEnvironment()).toBe(false);
    });
  });

  // --------------------------------------------------------------------------
  // Webpack Configuration
  // --------------------------------------------------------------------------

  describe('Webpack Configuration', () => {
    beforeEach(() => {
      process.env.DOCKER_BUILD = 'true';
    });

    it('should disable symlinks', () => {
      const result = getWebpackResult({});

      expect(result.resolve?.symlinks).toBe(false);
    });

    it('should add default path aliases', () => {
      const result = getWebpackResult({});

      expect(result.resolve?.alias?.['@']).toContain('/app/src');
      expect(result.resolve?.alias?.['@/components']).toContain('/app/src/components');
      expect(result.resolve?.alias?.['@/lib']).toContain('/app/src/lib');
    });

    it('should merge custom aliases', () => {
      const result = getWebpackResultWithOptions({}, { aliases: { '@custom': '/app/custom' } });

      expect(result.resolve?.alias?.['@custom']).toBe('/app/custom');
      expect(result.resolve?.alias?.['@']).toContain('/app/src');
    });

    it('should preserve existing webpack config', () => {
      const existingWebpack = mock((config: WebpackConfig) => {
        config.customField = 'preserved';
        return config;
      });

      const config = withBunDocker({ webpack: existingWebpack });

      if (typeof config.webpack !== 'function') {
        throw new Error('webpack is not a function');
      }

      const result = config.webpack(createWebpackConfig(), createContext()) as WebpackConfig;

      expect(existingWebpack).toHaveBeenCalled();
      expect(result.customField).toBe('preserved');
      expect(result.resolve?.symlinks).toBe(false);
    });

    it('should set default extensions', () => {
      const result = getWebpackResult({});

      expect(result.resolve?.extensions).toContain('.ts');
      expect(result.resolve?.extensions).toContain('.tsx');
      expect(result.resolve?.extensions).toContain('.js');
    });
  });

  // --------------------------------------------------------------------------
  // Options
  // --------------------------------------------------------------------------

  describe('Options', () => {
    it('should use custom detection function', () => {
      const customDetect = mock(() => true);

      const result = getWebpackResultWithOptions({}, { detectBun: customDetect });

      expect(customDetect).toHaveBeenCalled();
      expect(result.resolve?.symlinks).toBe(false);
    });

    it('should skip fixes when custom detection returns false', () => {
      const customDetect = mock(() => false);

      const result = getWebpackResultWithOptions({}, { detectBun: customDetect });

      expect(customDetect).toHaveBeenCalled();
      expect(result.resolve?.symlinks).toBeUndefined();
    });

    it('should log debug messages when debug is true', () => {
      process.env.DOCKER_BUILD = 'true';
      const originalLog = console.log;
      const logMock = mock();
      console.log = logMock;

      try {
        getWebpackResultWithOptions({}, { debug: true });

        expect(logMock).toHaveBeenCalledWith(expect.stringContaining('Detected Bun environment'));
      } finally {
        console.log = originalLog;
      }
    });

    it('should log skip message in debug mode when not in Bun', () => {
      simulateNonBunEnvironment();
      const originalLog = console.log;
      const logMock = mock();
      console.log = logMock;

      try {
        getWebpackResultWithOptions({}, { debug: true });

        expect(logMock).toHaveBeenCalledWith(expect.stringContaining('Skipped'));
      } finally {
        console.log = originalLog;
      }
    });
  });

  // --------------------------------------------------------------------------
  // Server vs Client
  // --------------------------------------------------------------------------

  describe('Server vs Client', () => {
    beforeEach(() => {
      process.env.DOCKER_BUILD = 'true';
    });

    it('should not add fallbacks for server builds', () => {
      const result = getWebpackResult({}, createWebpackConfig(), createContext({ isServer: true }));

      expect(result.resolve?.fallback).toBeUndefined();
    });

    it('should add fallbacks for client builds', () => {
      const result = getWebpackResult(
        {},
        createWebpackConfig(),
        createContext({ isServer: false })
      );

      expect(result.resolve?.fallback?.fs).toBe(false);
      expect(result.resolve?.fallback?.path).toBe(false);
      expect(result.resolve?.fallback?.crypto).toBe(false);
    });
  });

  // --------------------------------------------------------------------------
  // Validation
  // --------------------------------------------------------------------------

  describe('Validation', () => {
    it('should throw error for invalid alias type', () => {
      expect(() => {
        withBunDocker(
          {},
          {
            aliases: { '@invalid': 123 as unknown as string },
          }
        );
      }).toThrow('must be a string path');
    });

    it('should throw error for invalid detectBun type', () => {
      expect(() => {
        withBunDocker(
          {},
          {
            detectBun: 'not-a-function' as unknown as () => boolean,
          }
        );
      }).toThrow('must be a function');
    });

    it('should accept valid options without throwing', () => {
      expect(() => {
        withBunDocker(
          {},
          {
            aliases: { '@valid': '/path/to/valid' },
            debug: true,
            detectBun: () => true,
          }
        );
      }).not.toThrow();
    });
  });

  // --------------------------------------------------------------------------
  // TSConfig Loading
  // --------------------------------------------------------------------------

  describe('TSConfig Loading', () => {
    const testDir = '/tmp/next-bun-docker-test';
    const tsConfigPath = path.join(testDir, 'tsconfig.json');

    beforeEach(() => {
      process.env.DOCKER_BUILD = 'true';
      // Create test directory
      if (!fs.existsSync(testDir)) {
        fs.mkdirSync(testDir, { recursive: true });
      }
    });

    afterEach(() => {
      // Cleanup test files
      if (fs.existsSync(tsConfigPath)) {
        fs.unlinkSync(tsConfigPath);
      }
    });

    it('should load aliases from tsconfig.json', () => {
      const tsConfig = {
        compilerOptions: {
          baseUrl: '.',
          paths: {
            '@/*': ['./src/*'],
            '@components/*': ['./src/components/*'],
          },
        },
      };
      fs.writeFileSync(tsConfigPath, JSON.stringify(tsConfig));

      const result = getWebpackResult({}, createWebpackConfig(), createContext({ dir: testDir }));

      // tsconfig aliases should override defaults
      expect(result.resolve?.alias?.['@']).toBe(path.join(testDir, 'src'));
      expect(result.resolve?.alias?.['@components']).toBe(path.join(testDir, 'src/components'));
    });

    it('should use defaults when loadTsConfig is false', () => {
      const tsConfig = {
        compilerOptions: {
          paths: {
            '@custom/*': ['./custom/*'],
          },
        },
      };
      fs.writeFileSync(tsConfigPath, JSON.stringify(tsConfig));

      const result = getWebpackResultWithOptions(
        {},
        { loadTsConfig: false },
        createWebpackConfig(),
        createContext({ dir: testDir })
      );

      // Should have default @ alias, not @custom from tsconfig
      expect(result.resolve?.alias?.['@']).toContain('/src');
      expect(result.resolve?.alias?.['@custom']).toBeUndefined();
    });

    it('should handle missing tsconfig gracefully', () => {
      // No tsconfig.json in test dir
      if (fs.existsSync(tsConfigPath)) {
        fs.unlinkSync(tsConfigPath);
      }

      // Should not throw
      expect(() => {
        getWebpackResult({}, createWebpackConfig(), createContext({ dir: testDir }));
      }).not.toThrow();
    });

    it('should handle invalid JSON gracefully in debug mode', () => {
      fs.writeFileSync(tsConfigPath, '{ invalid json }');
      const originalLog = console.log;
      const logMock = mock();
      console.log = logMock;

      try {
        // Should not throw
        expect(() => {
          getWebpackResultWithOptions(
            {},
            { debug: true },
            createWebpackConfig(),
            createContext({ dir: testDir })
          );
        }).not.toThrow();
      } finally {
        console.log = originalLog;
      }
    });

    it('should handle tsconfig with comments', () => {
      const tsConfigWithComments = `{
        // This is a comment
        "compilerOptions": {
          "baseUrl": ".",
          /* Multi-line
             comment */
          "paths": {
            "@/*": ["./src/*"]
          }
        }
      }`;
      fs.writeFileSync(tsConfigPath, tsConfigWithComments);

      // Should not throw and should parse correctly
      expect(() => {
        getWebpackResult({}, createWebpackConfig(), createContext({ dir: testDir }));
      }).not.toThrow();
    });

    it('should allow custom tsconfig path', () => {
      const customPath = path.join(testDir, 'tsconfig.app.json');
      const tsConfig = {
        compilerOptions: {
          baseUrl: '.',
          paths: {
            '@app/*': ['./app/*'],
          },
        },
      };
      fs.writeFileSync(customPath, JSON.stringify(tsConfig));

      const result = getWebpackResultWithOptions(
        {},
        { tsConfigPath: 'tsconfig.app.json' },
        createWebpackConfig(),
        createContext({ dir: testDir })
      );

      expect(result.resolve?.alias?.['@app']).toBe(path.join(testDir, 'app'));

      // Cleanup
      fs.unlinkSync(customPath);
    });
  });

  // --------------------------------------------------------------------------
  // Alias Priority
  // --------------------------------------------------------------------------

  describe('Alias Priority', () => {
    const testDir = '/tmp/next-bun-docker-test';
    const tsConfigPath = path.join(testDir, 'tsconfig.json');

    beforeEach(() => {
      process.env.DOCKER_BUILD = 'true';
      if (!fs.existsSync(testDir)) {
        fs.mkdirSync(testDir, { recursive: true });
      }
    });

    afterEach(() => {
      if (fs.existsSync(tsConfigPath)) {
        fs.unlinkSync(tsConfigPath);
      }
    });

    it('should prioritize user aliases over tsconfig', () => {
      const tsConfig = {
        compilerOptions: {
          baseUrl: '.',
          paths: {
            '@/*': ['./src/*'],
          },
        },
      };
      fs.writeFileSync(tsConfigPath, JSON.stringify(tsConfig));

      const result = getWebpackResultWithOptions(
        {},
        { aliases: { '@': '/custom/override' } },
        createWebpackConfig(),
        createContext({ dir: testDir })
      );

      // User alias should override tsconfig
      expect(result.resolve?.alias?.['@']).toBe('/custom/override');
    });

    it('should prioritize tsconfig over defaults', () => {
      const tsConfig = {
        compilerOptions: {
          baseUrl: '.',
          paths: {
            '@/*': ['./custom-src/*'],
          },
        },
      };
      fs.writeFileSync(tsConfigPath, JSON.stringify(tsConfig));

      const result = getWebpackResult({}, createWebpackConfig(), createContext({ dir: testDir }));

      // tsconfig should override default (which would be testDir/src)
      expect(result.resolve?.alias?.['@']).toBe(path.join(testDir, 'custom-src'));
    });
  });
});
