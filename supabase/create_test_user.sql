-- Create test user for manual testing
-- Email: test@test.co
-- Password: Testing123!

-- First, check if user already exists and delete if needed (for clean testing)
DO $$
DECLARE
    test_user_id UUID;
BEGIN
    -- Check if user exists
    SELECT id INTO test_user_id 
    FROM auth.users 
    WHERE email = 'test@test.co';
    
    IF test_user_id IS NOT NULL THEN
        -- Delete from profiles first (due to foreign key)
        DELETE FROM public.profiles WHERE id = test_user_id;
        
        -- Delete from auth.users
        DELETE FROM auth.users WHERE id = test_user_id;
        
        RAISE NOTICE 'Deleted existing test user';
    END IF;
END $$;

-- Create the test user using Supabase auth functions
-- Note: In local development, we need to create the user directly in auth.users
INSERT INTO auth.users (
    instance_id,
    id,
    aud,
    role,
    email,
    encrypted_password,
    email_confirmed_at,
    created_at,
    updated_at,
    raw_app_meta_data,
    raw_user_meta_data,
    is_super_admin,
    confirmation_token,
    email_change,
    email_change_token_new,
    recovery_token
) VALUES (
    '00000000-0000-0000-0000-000000000000',
    'f47ac10b-58cc-4372-a567-0e02b2c3d479', -- Fixed UUID for test user
    'authenticated',
    'authenticated',
    'test@test.co',
    crypt('Testing123!', gen_salt('bf')), -- Encrypt the password
    timezone('utc'::text, now()),
    timezone('utc'::text, now()),
    timezone('utc'::text, now()),
    '{"provider": "email", "providers": ["email"]}',
    '{"username": "test_user"}',
    false,
    '',
    '',
    '',
    ''
) ON CONFLICT (id) DO NOTHING;

-- Manually create the profile (the trigger should handle this, but let's be explicit)
INSERT INTO public.profiles (
    id,
    username,
    points,
    current_streak,
    longest_streak,
    is_premium,
    created_at,
    updated_at
) VALUES (
    'f47ac10b-58cc-4372-a567-0e02b2c3d479',
    'test_user',
    50,
    1,
    3,
    false,
    timezone('utc'::text, now()),
    timezone('utc'::text, now())
) ON CONFLICT (id) DO UPDATE SET
    username = EXCLUDED.username,
    updated_at = timezone('utc'::text, now());

-- Verify user creation
DO $$
DECLARE
    user_count INTEGER;
    profile_count INTEGER;
BEGIN
    SELECT COUNT(*) INTO user_count FROM auth.users WHERE email = 'test@test.co';
    SELECT COUNT(*) INTO profile_count FROM public.profiles WHERE id = 'f47ac10b-58cc-4372-a567-0e02b2c3d479';
    
    IF user_count = 1 AND profile_count = 1 THEN
        RAISE NOTICE 'SUCCESS: Test user created successfully!';
        RAISE NOTICE 'Email: test@test.co';
        RAISE NOTICE 'Password: Testing123!';
        RAISE NOTICE 'User ID: f47ac10b-58cc-4372-a567-0e02b2c3d479';
    ELSE
        RAISE EXCEPTION 'FAILED: User creation failed. Auth users: %, Profiles: %', user_count, profile_count;
    END IF;
END $$;