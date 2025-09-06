# Ticket: Initialize Expo App with TypeScript

**ID:** 003  
**Phase:** 1 - Foundation  
**Priority:** Critical  
**Dependencies:** 001-init-monorepo, 002-project-structure  
**Estimated Effort:** 1 hour  

## Description
Initialize the Expo application with TypeScript support in the mobile workspace. Configure it for iOS-first development with the latest Expo SDK and ensure it integrates properly with the monorepo structure.

## Acceptance Criteria
- [ ] Expo app is initialized in apps/mobile directory
- [ ] TypeScript is configured and working
- [ ] App runs successfully on iOS simulator
- [ ] Expo Router is installed for navigation
- [ ] Basic app configuration is set (name, slug, version)
- [ ] Essential Expo packages are installed
- [ ] ESLint and Prettier are configured
- [ ] App can be started with `npm run dev` from root

## Technical Implementation

### Steps:
1. Initialize Expo app in the mobile directory
2. Add TypeScript configuration
3. Install Expo Router and dependencies
4. Configure app.json/app.config.ts
5. Update package.json scripts
6. Add TypeScript config
7. Setup ESLint and Prettier

### Commands:
```bash
# Navigate to mobile app directory
cd apps/mobile

# Initialize Expo with TypeScript template
npx create-expo-app . --template blank-typescript

# Install Expo Router and related packages
npx expo install expo-router expo-linking expo-constants expo-status-bar

# Install development dependencies
npm install -D @types/react @types/react-native eslint prettier

# Install UI/UX essentials
npx expo install expo-font expo-splash-screen react-native-safe-area-context react-native-screens
```

### File: apps/mobile/app.json
```json
{
  "expo": {
    "name": "Dcide",
    "slug": "dcide",
    "version": "1.0.0",
    "orientation": "portrait",
    "icon": "./assets/icon.png",
    "userInterfaceStyle": "automatic",
    "splash": {
      "image": "./assets/splash.png",
      "resizeMode": "contain",
      "backgroundColor": "#ffffff"
    },
    "assetBundlePatterns": [
      "**/*"
    ],
    "ios": {
      "supportsTablet": false,
      "bundleIdentifier": "com.dcide.app",
      "buildNumber": "1"
    },
    "android": {
      "adaptiveIcon": {
        "foregroundImage": "./assets/adaptive-icon.png",
        "backgroundColor": "#ffffff"
      },
      "package": "com.dcide.app",
      "versionCode": 1
    },
    "web": {
      "favicon": "./assets/favicon.png",
      "bundler": "metro"
    },
    "scheme": "dcide",
    "experiments": {
      "typedRoutes": true
    }
  }
}
```

### File: apps/mobile/tsconfig.json
```json
{
  "extends": "expo/tsconfig.base",
  "compilerOptions": {
    "strict": true,
    "baseUrl": ".",
    "paths": {
      "@/*": ["./*"],
      "@components/*": ["components/*"],
      "@hooks/*": ["hooks/*"],
      "@services/*": ["services/*"],
      "@store/*": ["store/*"],
      "@utils/*": ["utils/*"],
      "@dcide/shared": ["../../packages/shared"]
    }
  },
  "include": [
    "**/*.ts",
    "**/*.tsx",
    ".expo/types/**/*.ts",
    "expo-env.d.ts"
  ]
}
```

### File: apps/mobile/metro.config.js
```javascript
const { getDefaultConfig } = require('expo/metro-config');
const path = require('path');

const projectRoot = __dirname;
const workspaceRoot = path.resolve(projectRoot, '../..');

const config = getDefaultConfig(projectRoot);

config.watchFolders = [workspaceRoot];
config.resolver.nodeModulesPaths = [
  path.resolve(projectRoot, 'node_modules'),
  path.resolve(workspaceRoot, 'node_modules'),
];

module.exports = config;
```

### File: apps/mobile/babel.config.js
```javascript
module.exports = function (api) {
  api.cache(true);
  return {
    presets: ['babel-preset-expo'],
    plugins: [
      'expo-router/babel',
      [
        'module-resolver',
        {
          alias: {
            '@': '.',
            '@components': './components',
            '@hooks': './hooks',
            '@services': './services',
            '@store': './store',
            '@utils': './utils',
          },
        },
      ],
    ],
  };
};
```

### Updated File: apps/mobile/package.json
```json
{
  "name": "@dcide/mobile",
  "version": "1.0.0",
  "main": "expo-router/entry",
  "private": true,
  "scripts": {
    "start": "expo start",
    "dev": "expo start --ios",
    "ios": "expo start --ios",
    "android": "expo start --android",
    "web": "expo start --web",
    "build": "expo build",
    "lint": "eslint . --ext .ts,.tsx",
    "type-check": "tsc --noEmit"
  },
  "dependencies": {
    "expo": "~50.0.0",
    "expo-router": "~3.4.0",
    "expo-status-bar": "~1.11.1",
    "react": "18.2.0",
    "react-native": "0.73.0"
  },
  "devDependencies": {
    "@babel/core": "^7.20.0",
    "@types/react": "~18.2.45",
    "typescript": "^5.3.0"
  }
}
```

## Testing
- Run `npm run dev` from root - Expo should start
- iOS Simulator should launch when pressing 'i'
- TypeScript compilation should work without errors
- Navigate to http://localhost:8081 to see Expo Dev Tools
- Verify hot reload works by making a simple change

## Notes
- Using Expo SDK 50+ for latest features and stability
- TypeScript strict mode enabled for better type safety
- Path aliases configured for cleaner imports
- Expo Router provides file-based routing similar to Next.js
- Metro configured to work with monorepo structure