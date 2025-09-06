# Dcide

A decision-making app that helps indecisive people make choices by crowdsourcing opinions from other users through a swipe-based voting interface.

## Project Structure

This is a monorepo managed with Turborepo containing:

- **apps/mobile** - React Native mobile app (Expo)
- **apps/backend** - Node.js API server (Vercel)
- **packages/shared** - Shared TypeScript types and utilities

## Getting Started

### Prerequisites

- Node.js v20+
- npm
- Expo CLI
- iOS Simulator (for Mac) or Android Emulator

### Installation

```bash
# Install dependencies
npm install

# Start development servers
npm run dev
```

### Available Scripts

- `npm run dev` - Start all development servers
- `npm run build` - Build all packages
- `npm run lint` - Lint all packages
- `npm run type-check` - Type check all packages

## Tech Stack

- **Frontend**: React Native (Expo), TypeScript, Expo Router
- **Backend**: Node.js, Express, Vercel serverless functions
- **Database**: Supabase (PostgreSQL)
- **Auth**: Supabase Auth (email/password, Google, Apple)
- **State Management**: Zustand
- **Monorepo**: Turborepo

## Development Workflow

1. Each workspace (app/package) has its own `package.json`
2. Use `npm run dev` from root to start all services
3. Shared types and utilities are in `packages/shared`
4. Follow the phase-based implementation tickets in `tasks/`

## Project Status

Currently in **Phase 1: Foundation** - setting up the basic infrastructure and authentication.

See the [Technical Implementation Plan](./technical_implementation_plan.md) for detailed architecture and roadmap.