import { describe, it, expect, beforeEach, mock } from 'bun:test';
import { withBunDocker } from '../src/index';
import type { NextConfig } from 'next';

describe('withBunDocker', () => {
  let originalEnv: NodeJS.ProcessEnv;
  let originalArgv: string[];

  beforeEach(() => {
    originalEnv = { ...process.env };
    originalArgv = [...process.argv];
  });

  afterEach(() => {
    process.env = originalEnv;
    process.argv = originalArgv;
  });

  describe('Environment Detection', () => {
    it('should detect DOCKER_BUILD environment variable', () => {
      process.env.DOCKER_BUILD = 'true';
      
      const config = withBunDocker({});
      const webpackConfig = { resolve: {} };
      
      // @ts-ignore - accessing webpack function
      const result = config.webpack(webpackConfig, { dir: '/app', isServer: false });
      
      expect(result.resolve.symlinks).toBe(false);
    });

    it('should detect BUN_RUNTIME environment variable', () => {
      process.env.BUN_RUNTIME = 'true';
      
      const config = withBunDocker({});
      const webpackConfig = { resolve: {} };
      
      // @ts-ignore
      const result = config.webpack(webpackConfig, { dir: '/app', isServer: false });
      
      expect(result.resolve.symlinks).toBe(false);
    });

    it('should detect bun in process.argv', () => {
      process.argv[0] = '/usr/local/bin/bun';
      
      const config = withBunDocker({});
      const webpackConfig = { resolve: {} };
      
      // @ts-ignore
      const result = config.webpack(webpackConfig, { dir: '/app', isServer: false });
      
      expect(result.resolve.symlinks).toBe(false);
    });

    it('should not apply fixes when not in Bun environment', () => {
      delete process.env.DOCKER_BUILD;
      delete process.env.BUN_RUNTIME;
      process.argv[0] = '/usr/local/bin/node';
      
      const config = withBunDocker({});
      const webpackConfig = { resolve: {} };
      
      // @ts-ignore
      const result = config.webpack(webpackConfig, { dir: '/app', isServer: false });
      
      expect(result.resolve.symlinks).toBeUndefined();
    });
  });

  describe('Webpack Configuration', () => {
    beforeEach(() => {
      process.env.DOCKER_BUILD = 'true';
    });

    it('should disable symlinks', () => {
      const config = withBunDocker({});
      const webpackConfig = { resolve: {} };
      
      // @ts-ignore
      const result = config.webpack(webpackConfig, { dir: '/app', isServer: false });
      
      expect(result.resolve.symlinks).toBe(false);
    });

    it('should add default path aliases', () => {
      const config = withBunDocker({});
      const webpackConfig = { resolve: {} };
      
      // @ts-ignore
      const result = config.webpack(webpackConfig, { dir: '/app', isServer: false });
      
      expect(result.resolve.alias['@']).toContain('/app/src');
      expect(result.resolve.alias['@/components']).toContain('/app/src/components');
      expect(result.resolve.alias['@/lib']).toContain('/app/src/lib');
    });

    it('should merge custom aliases', () => {
      const config = withBunDocker({}, {
        aliases: {
          '@custom': '/app/custom'
        }
      });
      const webpackConfig = { resolve: {} };
      
      // @ts-ignore
      const result = config.webpack(webpackConfig, { dir: '/app', isServer: false });
      
      expect(result.resolve.alias['@custom']).toBe('/app/custom');
      expect(result.resolve.alias['@']).toContain('/app/src');
    });

    it('should preserve existing webpack config', () => {
      const existingWebpack = mock((config: any) => {
        config.customField = 'preserved';
        return config;
      });

      const config = withBunDocker({
        webpack: existingWebpack
      });
      
      const webpackConfig = { resolve: {} };
      
      // @ts-ignore
      const result = config.webpack(webpackConfig, { dir: '/app', isServer: false });
      
      expect(existingWebpack).toHaveBeenCalled();
      expect(result.customField).toBe('preserved');
      expect(result.resolve.symlinks).toBe(false);
    });
  });

  describe('Options', () => {
    it('should use custom detection function', () => {
      const customDetect = mock(() => true);
      
      const config = withBunDocker({}, {
        detectBun: customDetect
      });
      
      const webpackConfig = { resolve: {} };
      
      // @ts-ignore
      const result = config.webpack(webpackConfig, { dir: '/app', isServer: false });
      
      expect(customDetect).toHaveBeenCalled();
      expect(result.resolve.symlinks).toBe(false);
    });

    it('should log debug messages when debug is true', () => {
      process.env.DOCKER_BUILD = 'true';
      const originalLog = console.log;
      const logMock = mock();
      console.log = logMock;
      
      const config = withBunDocker({}, { debug: true });
      const webpackConfig = { resolve: {} };
      
      // @ts-ignore
      config.webpack(webpackConfig, { dir: '/app', isServer: false });
      
      expect(logMock).toHaveBeenCalledWith(
        expect.stringContaining('Applying Bun+Docker fixes')
      );
      
      console.log = originalLog;
    });
  });

  describe('Server vs Client', () => {
    beforeEach(() => {
      process.env.DOCKER_BUILD = 'true';
    });

    it('should not add fallbacks for server builds', () => {
      const config = withBunDocker({});
      const webpackConfig = { resolve: {} };
      
      // @ts-ignore
      const result = config.webpack(webpackConfig, { dir: '/app', isServer: true });
      
      expect(result.resolve.fallback).toBeUndefined();
    });

    it('should add fallbacks for client builds', () => {
      const config = withBunDocker({});
      const webpackConfig = { resolve: {} };
      
      // @ts-ignore
      const result = config.webpack(webpackConfig, { dir: '/app', isServer: false });
      
      expect(result.resolve.fallback?.fs).toBe(false);
      expect(result.resolve.fallback?.path).toBe(false);
      expect(result.resolve.fallback?.crypto).toBe(false);
    });
  });
});