# Contributing to next-bun-docker

First off, thank you for considering contributing to next-bun-docker! 🎉

## Code of Conduct

By participating in this project, you agree to abide by our Code of Conduct: be respectful, inclusive, and constructive.

## How Can I Contribute?

### Reporting Bugs

Before creating bug reports, please check existing issues to avoid duplicates. When creating a bug report, include:

- A clear and descriptive title
- Steps to reproduce the issue
- Expected vs actual behavior
- Your environment details (OS, Node/Bun versions, etc.)
- Relevant code snippets and error messages

### Suggesting Enhancements

Enhancement suggestions are tracked as GitHub issues. When creating an enhancement suggestion, include:

- A clear and descriptive title
- Detailed description of the proposed feature
- Use cases and examples
- Possible implementation approach

### Pull Requests

1. Fork the repo and create your branch from `main`
2. If you've added code, add tests
3. Ensure the test suite passes
4. Make sure your code follows the existing style
5. Issue that pull request!

## Development Setup

```bash
# Clone your fork
git clone https://github.com/your-username/next-bun-docker.git
cd next-bun-docker

# Install dependencies with Bun
bun install

# Build the package
bun run build:all

# Run tests
bun test

# Test in a real Next.js project
cd example
bun install
bun run build
```

## Project Structure

```
next-bun-docker/
├── src/
│   └── index.ts          # Main plugin code
├── dist/                 # Built output (gitignored)
├── example/              # Example Next.js app
├── tests/                # Test files
├── .github/              # GitHub Actions and templates
└── docs/                 # Additional documentation
```

## Testing

We use Bun's built-in test runner:

```bash
# Run all tests
bun test

# Run tests in watch mode
bun test --watch

# Run specific test file
bun test tests/webpack.test.ts
```

### Writing Tests

Place test files in the `tests/` directory with `.test.ts` extension:

```ts
import { describe, it, expect } from 'bun:test'
import { withBunDocker } from '../src'

describe('withBunDocker', () => {
  it('should detect Bun environment', () => {
    // your test
  })
})
```

## Commit Guidelines

We use conventional commits:

- `feat:` New feature
- `fix:` Bug fix
- `docs:` Documentation changes
- `test:` Test additions or changes
- `chore:` Maintenance tasks
- `refactor:` Code refactoring

Examples:
- `feat: add support for custom webpack plugins`
- `fix: resolve symlink issues in nested directories`
- `docs: update Docker configuration examples`

## Release Process

1. Update version in `package.json`
2. Update `CHANGELOG.md`
3. Commit changes: `git commit -m "chore: release v1.x.x"`
4. Create tag: `git tag v1.x.x`
5. Push: `git push origin main --tags`
6. GitHub Actions will automatically publish to npm

## Philosophy

- **Built with Bun**: We dogfood our own solution
- **Zero-config first**: Default behavior should "just work"
- **Escape hatches**: Allow customization when needed
- **Performance**: Keep the plugin lightweight and fast
- **Compatibility**: Support Next.js 12+ and latest Bun versions

## Questions?

Feel free to:
- Open an issue for questions
- Start a discussion for broader topics
- Reach out on Twitter: @vespo92

## Recognition

Contributors will be recognized in:
- The README contributors section
- GitHub releases
- The package's Contributors field

Thank you for making next-bun-docker better! 🚀