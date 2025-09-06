#!/bin/bash

# Setup Test Environment for Dcide
# This script creates a fresh test environment with a test user and sample decisions

set -e  # Exit on any error

echo "🔧 Setting up Dcide test environment..."

# Colors for output
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m' # No Color

# Check if we're in the right directory
if [ ! -f "supabase/config.toml" ]; then
    echo -e "${RED}❌ Error: Please run this script from the Dcide project root directory${NC}"
    exit 1
fi

# Start Supabase if not already running
echo -e "${YELLOW}📦 Ensuring Supabase is running...${NC}"
if ! docker ps | grep -q supabase_db_dcide; then
    echo "Starting Supabase..."
    npx supabase start
else
    echo "Supabase is already running ✓"
fi

# Reset database with migrations (without seed)
echo -e "${YELLOW}🗄️  Resetting database with migrations...${NC}"
npx supabase db reset --no-seed

# Create test user
echo -e "${YELLOW}👤 Creating test user...${NC}"
if docker exec -i supabase_db_dcide psql -U postgres postgres < supabase/create_test_user.sql; then
    echo -e "${GREEN}✅ Test user created successfully!${NC}"
else
    echo -e "${RED}❌ Failed to create test user${NC}"
    exit 1
fi

# Seed test decisions
echo -e "${YELLOW}📝 Seeding test decisions...${NC}"
if docker exec -i supabase_db_dcide psql -U postgres postgres < supabase/seed_test_decisions.sql; then
    echo -e "${GREEN}✅ Test decisions seeded successfully!${NC}"
else
    echo -e "${RED}❌ Failed to seed test decisions${NC}"
    exit 1
fi

echo ""
echo "🎉 Test environment setup complete!"
echo ""
echo -e "${GREEN}📧 Test User Credentials:${NC}"
echo "   Email:    test@test.co"
echo "   Password: Testing123!"
echo ""
echo -e "${GREEN}🌐 Supabase Services:${NC}"
echo "   Studio:   http://127.0.0.1:54323"
echo "   API URL:  http://127.0.0.1:54321"
echo "   DB URL:   postgresql://postgres:postgres@127.0.0.1:54322/postgres"
echo ""
echo -e "${GREEN}📱 Ready for Testing:${NC}"
echo "   • 10 diverse decisions with different time limits"
echo "   • Some decisions already have votes for variety"
echo "   • All decisions owned by test user"
echo "   • 3 additional voter accounts created"
echo ""
echo -e "${YELLOW}🚀 Next Steps:${NC}"
echo "   1. Open your mobile app"
echo "   2. Log in with the credentials above"
echo "   3. Test decision creation, voting, and other features"
echo ""

# Optional: Show quick stats
echo -e "${YELLOW}📊 Test Data Summary:${NC}"
docker exec supabase_db_dcide psql -U postgres postgres -c "
SELECT 
    'Decisions: ' || COUNT(*) as stat
FROM public.decisions 
WHERE user_id = 'f47ac10b-58cc-4372-a567-0e02b2c3d479'
UNION ALL
SELECT 
    'Options: ' || COUNT(*) as stat  
FROM public.options o
JOIN public.decisions d ON o.decision_id = d.id
WHERE d.user_id = 'f47ac10b-58cc-4372-a567-0e02b2c3d479'
UNION ALL
SELECT 
    'Votes cast: ' || COUNT(*) as stat
FROM public.votes v
JOIN public.decisions d ON v.decision_id = d.id
WHERE d.user_id = 'f47ac10b-58cc-4372-a567-0e02b2c3d479';
" -t -A

echo ""
echo "Happy testing! 🧪"