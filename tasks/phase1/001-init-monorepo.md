# Ticket: Initialize Monorepo with Turborepo

**ID:** 001  
**Phase:** 1 - Foundation  
**Priority:** Critical  
**Dependencies:** None  
**Estimated Effort:** 1-2 hours  

## Description
Set up the initial monorepo structure using Turborepo to manage the mobile app, backend, and shared packages efficiently. This will provide the foundation for all subsequent development.

## Acceptance Criteria
- [ ] Turborepo is installed and configured at the root level
- [ ] Package.json is set up with workspaces configuration
- [ ] Basic Turborepo pipeline is defined for build, dev, and lint commands
- [ ] Root-level scripts can orchestrate commands across all packages
- [ ] .gitignore is properly configured for monorepo structure
- [ ] README.md is created with basic project information

## Technical Implementation

### Steps:
1. Initialize npm project at root level
2. Install Turborepo as dev dependency
3. Create turbo.json with basic pipeline configuration
4. Set up workspaces in package.json
5. Create base folder structure (apps/, packages/)
6. Configure root scripts for common commands

### Commands:
```bash
# Initialize project
npm init -y

# Install Turborepo
npm install -D turbo

# Create initial structure
mkdir -p apps packages
```

### File: turbo.json
```json
{
  "$schema": "https://turbo.build/schema.json",
  "pipeline": {
    "build": {
      "dependsOn": ["^build"],
      "outputs": ["dist/**", ".next/**", "build/**"]
    },
    "dev": {
      "cache": false,
      "persistent": true
    },
    "lint": {},
    "type-check": {}
  }
}
```

### File: package.json (root)
```json
{
  "name": "dcide",
  "private": true,
  "workspaces": [
    "apps/*",
    "packages/*"
  ],
  "scripts": {
    "dev": "turbo run dev",
    "build": "turbo run build",
    "lint": "turbo run lint",
    "type-check": "turbo run type-check"
  },
  "devDependencies": {
    "turbo": "latest"
  }
}
```

## Testing
- Run `npm run dev` - should not error (will have no effect yet)
- Verify turbo.json is valid JSON
- Ensure workspace folders exist

## Notes
- Using Turborepo for its caching capabilities and parallel execution
- Workspaces will allow shared dependencies and code reuse
- This setup supports both npm and yarn, but we'll use npm for consistency