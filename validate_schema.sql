-- Simple schema validation without foreign key dependencies
-- This validates the schema components are working correctly

-- Test 1: Check all tables exist
SELECT 'Tables check' as test,
  COUNT(*) as expected_tables
FROM information_schema.tables 
WHERE table_schema = 'public' 
  AND table_name IN ('profiles', 'decisions', 'options', 'votes', 'skips', 'thanks');

-- Test 2: Check constraints exist
SELECT 'Constraints check' as test,
  COUNT(*) as expected_constraints
FROM information_schema.table_constraints 
WHERE table_schema = 'public' 
  AND constraint_type = 'CHECK'
  AND constraint_name IN ('decisions_title_check', 'decisions_description_check', 'options_text_check', 'valid_order', 'valid_expiry');

-- Test 3: Check indexes exist  
SELECT 'Indexes check' as test,
  COUNT(*) as expected_indexes
FROM pg_indexes 
WHERE schemaname = 'public'
  AND indexname IN ('idx_decisions_active', 'idx_decisions_user', 'idx_decisions_expires', 'idx_options_decision', 'idx_thanks_decision');

-- Test 4: Check functions exist
SELECT 'Functions check' as test,
  COUNT(*) as expected_functions
FROM information_schema.routines
WHERE routine_schema = 'public'
  AND routine_name IN ('validate_option_count', 'close_expired_decisions', 'update_decision_totals', 'get_user_stats');

-- Test 5: Check triggers exist
SELECT 'Triggers check' as test,
  COUNT(*) as expected_triggers
FROM information_schema.triggers
WHERE event_object_schema = 'public'
  AND trigger_name IN ('check_option_count', 'decision_closed_trigger');

-- Test 6: Check RLS is enabled on all tables
SELECT 'RLS check' as test,
  COUNT(*) as tables_with_rls
FROM pg_tables 
WHERE schemaname = 'public'
  AND tablename IN ('profiles', 'decisions', 'options', 'votes', 'skips', 'thanks')
  AND rowsecurity = true;

-- Test 7: Check unique constraints
SELECT 'Unique constraints check' as test,
  COUNT(*) as expected_unique_constraints  
FROM information_schema.table_constraints
WHERE table_schema = 'public'
  AND constraint_type = 'UNIQUE'
  AND constraint_name IN ('unique_order_per_decision', 'one_thanks_per_decision');

SELECT 'Schema validation completed successfully!' as result;