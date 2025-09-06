# Test Environment Setup for Dcide

This directory contains scripts to quickly set up a test environment with a test user and sample decisions for manual testing.

## Quick Start

Run the complete setup script:

```bash
./setup_test_environment.sh
```

This will:
- Reset the database with all migrations
- Create a test user you can log in with
- Seed 10 diverse test decisions with different time limits
- Create additional voter accounts for realistic vote data

## Test User Credentials

- **Email:** `test@test.co`
- **Password:** `Testing123!`
- **User ID:** `f47ac10b-58cc-4372-a567-0e02b2c3d479`

## Individual Scripts

If you need more control, you can run the scripts individually:

### 1. Create Test User Only

```bash
docker exec -i supabase_db_dcide psql -U postgres postgres < supabase/create_test_user.sql
```

Creates the test user with proper auth and profile records.

### 2. Seed Test Decisions Only

```bash  
docker exec -i supabase_db_dcide psql -U postgres postgres < supabase/seed_test_decisions.sql
```

Adds 10 test decisions with:
- **Quick decisions** (30min-2h): lunch, coffee, evening activity
- **Medium decisions** (6h-1day): hiking, movies, programming
- **Longer decisions** (2-4days): vacation, plants, projects, books

## Test Data Overview

### Decisions Created:
- 10 total decisions owned by test user
- 3 decisions expiring soon (< 2 hours) for urgent testing
- 3 decisions already have some votes for variety
- Mix of 2-5 options per decision
- Realistic, engaging content

### Additional Test Users:
- 3 voter accounts created for adding votes
- Usernames: `voter1`, `voter2`, `voter3`
- Can be used to simulate voting activity

## Development Workflow

1. **Initial setup:**
   ```bash
   ./setup_test_environment.sh
   ```

2. **Reset for clean testing:**
   ```bash
   npx supabase db reset --no-seed
   ./setup_test_environment.sh
   ```

3. **Add more test data:**
   ```bash
   # Edit seed_test_decisions.sql and re-run
   docker exec -i supabase_db_dcide psql -U postgres postgres < supabase/seed_test_decisions.sql
   ```

## Supabase Services

After running the setup:

- **Studio UI:** http://127.0.0.1:54323
- **API URL:** http://127.0.0.1:54321  
- **Database:** postgresql://postgres:postgres@127.0.0.1:54322/postgres

## Notes

- Scripts are idempotent - safe to run multiple times
- Test user and data will be recreated on each run
- All decisions owned by the test user for easy testing
- Vote counts are realistic but not overwhelming
- Different expiry times test various UI states

## Troubleshooting

**Database connection issues:**
```bash
npx supabase start
```

**Permission errors:**
```bash
chmod +x setup_test_environment.sh
```

**Script not found:**
```bash
# Make sure you're in the project root directory
cd /path/to/dcide
./setup_test_environment.sh
```