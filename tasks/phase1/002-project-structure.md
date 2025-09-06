# Ticket: Create Project Folder Structure

**ID:** 002  
**Phase:** 1 - Foundation  
**Priority:** Critical  
**Dependencies:** 001-init-monorepo  
**Estimated Effort:** 30 minutes  

## Description
Create the complete folder structure for the monorepo including all app directories, package directories, and supporting folders. This provides the skeleton for all future development.

## Acceptance Criteria
- [ ] Mobile app folder structure is created
- [ ] Backend folder structure is created
- [ ] Shared packages folder structure is created
- [ ] Supabase folder for migrations is created
- [ ] Documentation folder is created
- [ ] Each workspace has its own package.json
- [ ] TypeScript configuration files are placed appropriately

## Technical Implementation

### Folder Structure to Create:
```
dcide/
├── apps/
│   ├── mobile/
│   │   ├── app/               # Expo Router pages
│   │   ├── components/        # Reusable UI components
│   │   ├── hooks/            # Custom React hooks
│   │   ├── services/         # API & external services
│   │   ├── store/            # State management
│   │   ├── utils/            # Helper functions
│   │   ├── assets/           # Images, fonts, etc.
│   │   └── package.json
│   │
│   └── backend/
│       ├── api/              # Vercel serverless functions
│       ├── lib/              # Shared backend logic
│       ├── middleware/       # Express middleware
│       ├── utils/            # Backend utilities
│       └── package.json
│
├── packages/
│   └── shared/
│       ├── types/           # TypeScript types
│       ├── constants/       # Shared constants
│       ├── utils/          # Shared utilities
│       └── package.json
│
├── supabase/
│   ├── migrations/          # Database migrations
│   └── seed.sql            # Seed data (placeholder)
│
└── docs/                    # Documentation
```

### Commands:
```bash
# Create mobile app structure
mkdir -p apps/mobile/{app,components,hooks,services,store,utils,assets}

# Create backend structure
mkdir -p apps/backend/{api,lib,middleware,utils}

# Create shared package structure
mkdir -p packages/shared/{types,constants,utils}

# Create supporting directories
mkdir -p supabase/migrations
mkdir -p docs
```

### File: apps/mobile/package.json
```json
{
  "name": "@dcide/mobile",
  "version": "1.0.0",
  "private": true,
  "main": "index.js",
  "scripts": {
    "dev": "expo start",
    "build": "expo build",
    "lint": "eslint .",
    "type-check": "tsc --noEmit"
  }
}
```

### File: apps/backend/package.json
```json
{
  "name": "@dcide/backend",
  "version": "1.0.0",
  "private": true,
  "scripts": {
    "dev": "vercel dev",
    "build": "tsc",
    "lint": "eslint .",
    "type-check": "tsc --noEmit"
  }
}
```

### File: packages/shared/package.json
```json
{
  "name": "@dcide/shared",
  "version": "1.0.0",
  "main": "dist/index.js",
  "types": "dist/index.d.ts",
  "scripts": {
    "build": "tsc",
    "dev": "tsc --watch",
    "lint": "eslint .",
    "type-check": "tsc --noEmit"
  }
}
```

## Testing
- Verify all directories exist with `ls -la apps/mobile`
- Verify all package.json files are valid JSON
- Run `npm install` at root to verify workspace detection
- Check that workspaces are recognized: `npm ls --depth=0`

## Notes
- Each workspace has its own package.json for independent dependency management
- The @dcide namespace will be used for internal packages
- Structure follows common React Native and Node.js conventions
- Empty directories may need .gitkeep files to persist in git