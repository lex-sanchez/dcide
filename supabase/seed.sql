-- Enhanced seed test decisions for comprehensive testing
-- Creates 5 diverse test users, each with realistic decisions in their domain
-- All UUIDs are proper UUID4 format to pass Zod validation
-- Enables full voting flow testing across multiple users

-- Define the main test user ID (existing user)
-- Using direct UUID: 3f8c9d2a-1b4e-4567-8901-234567890abc

-- Clean up any existing test data first
DELETE FROM public.votes WHERE decision_id IN (
  SELECT id FROM public.decisions WHERE user_id IN (
    '8b2e5f91-7a3c-4b6d-9e8f-1a2b3c4d5e6f',
    '7c4d8a12-9b6e-4f3a-8d7c-2e5f6a9b8c1d', 
    '9a6b2f84-5c1e-4d8a-7b3f-4c9d8e7f6a2b',
    '6f8d3b97-2a5c-4e7f-9b6d-8a1c4f7e9b3d',
    '4e7a9c26-8d3b-4f6a-9c5e-7b2d6f8a4c9e',
    '3f8c9d2a-1b4e-4567-8901-234567890abc'
  )
);

DELETE FROM public.options WHERE decision_id IN (
  SELECT id FROM public.decisions WHERE user_id IN (
    '8b2e5f91-7a3c-4b6d-9e8f-1a2b3c4d5e6f',
    '7c4d8a12-9b6e-4f3a-8d7c-2e5f6a9b8c1d',
    '9a6b2f84-5c1e-4d8a-7b3f-4c9d8e7f6a2b', 
    '6f8d3b97-2a5c-4e7f-9b6d-8a1c4f7e9b3d',
    '4e7a9c26-8d3b-4f6a-9c5e-7b2d6f8a4c9e',
    '3f8c9d2a-1b4e-4567-8901-234567890abc'
  )
);

DELETE FROM public.thanks WHERE decision_id IN (
  SELECT id FROM public.decisions WHERE user_id IN (
    '8b2e5f91-7a3c-4b6d-9e8f-1a2b3c4d5e6f',
    '7c4d8a12-9b6e-4f3a-8d7c-2e5f6a9b8c1d',
    '9a6b2f84-5c1e-4d8a-7b3f-4c9d8e7f6a2b',
    '6f8d3b97-2a5c-4e7f-9b6d-8a1c4f7e9b3d', 
    '4e7a9c26-8d3b-4f6a-9c5e-7b2d6f8a4c9e',
    '3f8c9d2a-1b4e-4567-8901-234567890abc'
  )
);

DELETE FROM public.decisions WHERE user_id IN (
  '8b2e5f91-7a3c-4b6d-9e8f-1a2b3c4d5e6f',
  '7c4d8a12-9b6e-4f3a-8d7c-2e5f6a9b8c1d',
  '9a6b2f84-5c1e-4d8a-7b3f-4c9d8e7f6a2b',
  '6f8d3b97-2a5c-4e7f-9b6d-8a1c4f7e9b3d',
  '4e7a9c26-8d3b-4f6a-9c5e-7b2d6f8a4c9e',
  '3f8c9d2a-1b4e-4567-8901-234567890abc'
);

-- Create diverse test users with proper UUID4 format and all required auth fields
INSERT INTO auth.users (
    instance_id, id, aud, role, email, encrypted_password, 
    email_confirmed_at, created_at, updated_at, raw_app_meta_data, raw_user_meta_data,
    is_super_admin, confirmation_token, recovery_token, email_change_token_new, 
    email_change, phone_confirmed_at, phone_change_token, phone_change
) VALUES 
    ('00000000-0000-0000-0000-000000000000', '3f8c9d2a-1b4e-4567-8901-234567890abc', 'authenticated', 'authenticated', 
     'main@test.co', crypt('password', gen_salt('bf')), now(), now(), now(), 
     '{"provider": "email", "providers": ["email"]}', '{"username": "main_test_user"}',
     false, '', '', '', '', null, '', ''),
    ('00000000-0000-0000-0000-000000000000', '8b2e5f91-7a3c-4b6d-9e8f-1a2b3c4d5e6f', 'authenticated', 'authenticated', 
     'foodie@test.co', crypt('password', gen_salt('bf')), now(), now(), now(), 
     '{"provider": "email", "providers": ["email"]}', '{"username": "foodie_explorer"}',
     false, '', '', '', '', null, '', ''),
    ('00000000-0000-0000-0000-000000000000', '7c4d8a12-9b6e-4f3a-8d7c-2e5f6a9b8c1d', 'authenticated', 'authenticated', 
     'techmentor@test.co', crypt('password', gen_salt('bf')), now(), now(), now(), 
     '{"provider": "email", "providers": ["email"]}', '{"username": "tech_mentor"}',
     false, '', '', '', '', null, '', ''),
    ('00000000-0000-0000-0000-000000000000', '9a6b2f84-5c1e-4d8a-7b3f-4c9d8e7f6a2b', 'authenticated', 'authenticated', 
     'adventure@test.co', crypt('password', gen_salt('bf')), now(), now(), now(), 
     '{"provider": "email", "providers": ["email"]}', '{"username": "adventure_seeker"}',
     false, '', '', '', '', null, '', ''),
    ('00000000-0000-0000-0000-000000000000', '6f8d3b97-2a5c-4e7f-9b6d-8a1c4f7e9b3d', 'authenticated', 'authenticated', 
     'creative@test.co', crypt('password', gen_salt('bf')), now(), now(), now(), 
     '{"provider": "email", "providers": ["email"]}', '{"username": "creative_mind"}',
     false, '', '', '', '', null, '', ''),
    ('00000000-0000-0000-0000-000000000000', '4e7a9c26-8d3b-4f6a-9c5e-7b2d6f8a4c9e', 'authenticated', 'authenticated', 
     'lifestyle@test.co', crypt('password', gen_salt('bf')), now(), now(), now(), 
     '{"provider": "email", "providers": ["email"]}', '{"username": "lifestyle_guru"}',
     false, '', '', '', '', null, '', '')
ON CONFLICT (id) DO NOTHING;

-- Create diverse profiles for all test users
INSERT INTO public.profiles (id, username, points, current_streak, longest_streak, is_premium) VALUES 
    ('3f8c9d2a-1b4e-4567-8901-234567890abc', 'main_test_user', 50, 1, 5, false),
    ('8b2e5f91-7a3c-4b6d-9e8f-1a2b3c4d5e6f', 'foodie_explorer', 145, 7, 12, false),
    ('7c4d8a12-9b6e-4f3a-8d7c-2e5f6a9b8c1d', 'tech_mentor', 320, 15, 18, true),
    ('9a6b2f84-5c1e-4d8a-7b3f-4c9d8e7f6a2b', 'adventure_seeker', 89, 3, 9, false),
    ('6f8d3b97-2a5c-4e7f-9b6d-8a1c4f7e9b3d', 'creative_mind', 210, 11, 14, true),
    ('4e7a9c26-8d3b-4f6a-9c5e-7b2d6f8a4c9e', 'lifestyle_guru', 67, 2, 6, false)
ON CONFLICT (id) DO NOTHING;

-- Insert diverse test decisions with proper UUID4 format
INSERT INTO public.decisions (id, user_id, title, description, expires_at, is_active, total_votes) VALUES 

-- User 1 (foodie_explorer) - Food & dining decisions
('a1b2c3d4-5e6f-4a7b-8c9d-0e1f2a3b4c5d', '8b2e5f91-7a3c-4b6d-9e8f-1a2b3c4d5e6f', 
 'Best cuisine for anniversary dinner?', 
 'Celebrating 5 years together! Want something special but not too fancy. Need ambiance and great food.',
 timezone('utc'::text, now()) + INTERVAL '2 hours', true, 0),

('b2c3d4e5-6f7a-4b8c-9d0e-1f2a3b4c5d6e', '8b2e5f91-7a3c-4b6d-9e8f-1a2b3c4d5e6f',
 'Coffee roast preference for home setup?',
 'Finally getting a proper espresso machine! Want to dial in the perfect daily coffee experience.',
 timezone('utc'::text, now()) + INTERVAL '6 hours', true, 0),

('c3d4e5f6-7a8b-4c9d-0e1f-2a3b4c5d6e7f', '8b2e5f91-7a3c-4b6d-9e8f-1a2b3c4d5e6f',
 'Weekend farmers market or grocery run?',
 'Need fresh ingredients for meal prep. Farmers market has better quality but grocery is more convenient.',
 timezone('utc'::text, now()) + INTERVAL '1 day', true, 0),

-- User 2 (tech_mentor) - Technology & career decisions
('d4e5f6a7-8b9c-4d0e-1f2a-3b4c5d6e7f8a', '7c4d8a12-9b6e-4f3a-8d7c-2e5f6a9b8c1d',
 'Best frontend framework for startup MVP?',
 'Leading a small team building a SaaS product. Need something with good DX, component library, and hiring pool.',
 timezone('utc'::text, now()) + INTERVAL '3 hours', true, 0),

('e5f6a7b8-9c0d-4e1f-2a3b-4c5d6e7f8a9b', '7c4d8a12-9b6e-4f3a-8d7c-2e5f6a9b8c1d',
 'Career path: Frontend or Backend focus?',
 'Senior dev with full-stack experience. Market is changing and I need to specialize. What offers better growth?',
 timezone('utc'::text, now()) + INTERVAL '2 days', true, 0),

('f6a7b8c9-0d1e-4f2a-3b4c-5d6e7f8a9b0c', '7c4d8a12-9b6e-4f3a-8d7c-2e5f6a9b8c1d',
 'Tech conference worth attending this year?',
 'Company will sponsor one conference. Want good networking, practical sessions, and industry insights.',
 timezone('utc'::text, now()) + INTERVAL '1 day', true, 0),

-- User 3 (adventure_seeker) - Travel & outdoor decisions  
('a7b8c9d0-1e2f-4a3b-4c5d-6e7f8a9b0c1d', '9a6b2f84-5c1e-4d8a-7b3f-4c9d8e7f6a2b',
 'Next hiking trail difficulty level?',
 'Been doing intermediate trails all summer. Ready for something harder or play it safe for perfect weather?',
 timezone('utc'::text, now()) + INTERVAL '4 hours', true, 0),

('b8c9d0e1-2f3a-4b4c-5d6e-7f8a9b0c1d2e', '9a6b2f84-5c1e-4d8a-7b3f-4c9d8e7f6a2b',
 'Weekend getaway destination?',
 'Three day weekend coming up! Want somewhere I can drive to in 3-4 hours with good outdoor activities.',
 timezone('utc'::text, now()) + INTERVAL '1 day', true, 0),

('c9d0e1f2-3a4b-4c5d-6e7f-8a9b0c1d2e3f', '9a6b2f84-5c1e-4d8a-7b3f-4c9d8e7f6a2b',
 'Summer activity: camping or cabin rental?',
 'Planning a week in the mountains. Love nature but also appreciate some comfort after long hiking days.',
 timezone('utc'::text, now()) + INTERVAL '3 days', true, 0),

-- User 4 (creative_mind) - Art & creative decisions
('d0e1f2a3-4b5c-4d6e-7f8a-9b0c1d2e3f4a', '6f8d3b97-2a5c-4e7f-9b6d-8a1c4f7e9b3d',
 'Art medium to explore next?',
 'Been focused on digital art for years. Want to try something physical and tactile for a change of pace.',
 timezone('utc'::text, now()) + INTERVAL '1 hour', true, 0),

('e1f2a3b4-5c6d-4e7f-8a9b-0c1d2e3f4a5b', '6f8d3b97-2a5c-4e7f-9b6d-8a1c4f7e9b3d',
 'Creative side project focus?',
 'Have some free time weekends. Want something that builds portfolio but is also personally fulfilling.',
 timezone('utc'::text, now()) + INTERVAL '12 hours', true, 0),

('f2a3b4c5-6d7e-4f8a-9b0c-1d2e3f4a5b6c', '6f8d3b97-2a5c-4e7f-9b6d-8a1c4f7e9b3d',
 'Studio organization approach?',
 'Home studio is chaos! Need a system that keeps supplies accessible but space feeling clean and inspiring.',
 timezone('utc'::text, now()) + INTERVAL '2 days', true, 0),

-- User 5 (lifestyle_guru) - Health & lifestyle decisions
('a3b4c5d6-7e8f-4a9b-0c1d-2e3f4a5b6c7d', '4e7a9c26-8d3b-4f6a-9c5e-7b2d6f8a4c9e',
 'Morning routine optimization?',
 'Current routine feels rushed. Want to start the day more intentionally but only have 45 minutes before work.',
 timezone('utc'::text, now()) + INTERVAL '30 minutes', true, 0),

('b4c5d6e7-8f9a-4b0c-1d2e-3f4a5b6c7d8e', '4e7a9c26-8d3b-4f6a-9c5e-7b2d6f8a4c9e',
 'Fitness goal for next month?',
 'Finally consistent with gym but want to add specific focus. Have about 4-5 hours per week to dedicate.',
 timezone('utc'::text, now()) + INTERVAL '8 hours', true, 0),

('c5d6e7f8-9a0b-4c1d-2e3f-4a5b6c7d8e9f', '4e7a9c26-8d3b-4f6a-9c5e-7b2d6f8a4c9e',
 'Home office plant for better air?',
 'Office feels stuffy and artificial. Want something that improves air quality but survives near a window.',
 timezone('utc'::text, now()) + INTERVAL '1 day', true, 0),

-- Original user decisions (keep one for compatibility)
('d6e7f8a9-0b1c-4d2e-3f4a-5b6c7d8e9f0a', '3f8c9d2a-1b4e-4567-8901-234567890abc',
 'What should I have for lunch today?',
 'Working from home and need to decide on lunch. Something quick and satisfying!',
 timezone('utc'::text, now()) + INTERVAL '30 minutes', true, 0);

-- Insert options for each decision with proper UUID4 format
INSERT INTO public.options (id, decision_id, text, display_order, vote_count) VALUES

-- User 1 Decision 1: Anniversary dinner options
('11a2b3c4-5d6e-4f7a-8b9c-0d1e2f3a4b5c', 'a1b2c3d4-5e6f-4a7b-8c9d-0e1f2a3b4c5d', 'Italian trattoria', 0, 0),
('12b3c4d5-6e7f-4a8b-9c0d-1e2f3a4b5c6d', 'a1b2c3d4-5e6f-4a7b-8c9d-0e1f2a3b4c5d', 'French bistro', 1, 0),
('13c4d5e6-7f8a-4b9c-0d1e-2f3a4b5c6d7e', 'a1b2c3d4-5e6f-4a7b-8c9d-0e1f2a3b4c5d', 'Modern sushi', 2, 0),
('14d5e6f7-8a9b-4c0d-1e2f-3a4b5c6d7e8f', 'a1b2c3d4-5e6f-4a7b-8c9d-0e1f2a3b4c5d', 'Steakhouse', 3, 0),

-- User 1 Decision 2: Coffee roast options
('21e6f7a8-9b0c-4d1e-2f3a-4b5c6d7e8f9a', 'b2c3d4e5-6f7a-4b8c-9d0e-1f2a3b4c5d6e', 'Light roast single origin', 0, 0),
('22f7a8b9-0c1d-4e2f-3a4b-5c6d7e8f9a0b', 'b2c3d4e5-6f7a-4b8c-9d0e-1f2a3b4c5d6e', 'Medium roast blend', 1, 0),
('23a8b9c0-1d2e-4f3a-4b5c-6d7e8f9a0b1c', 'b2c3d4e5-6f7a-4b8c-9d0e-1f2a3b4c5d6e', 'Dark roast espresso', 2, 0),

-- User 1 Decision 3: Shopping options
('31b9c0d1-2e3f-4a4b-5c6d-7e8f9a0b1c2d', 'c3d4e5f6-7a8b-4c9d-0e1f-2a3b4c5d6e7f', 'Saturday farmers market', 0, 0),
('32c0d1e2-3f4a-4b5c-6d7e-8f9a0b1c2d3e', 'c3d4e5f6-7a8b-4c9d-0e1f-2a3b4c5d6e7f', 'Sunday grocery store', 1, 0),

-- User 2 Decision 1: Frontend framework options
('41d1e2f3-4a5b-4c6d-7e8f-9a0b1c2d3e4f', 'd4e5f6a7-8b9c-4d0e-1f2a-3b4c5d6e7f8a', 'React with Next.js', 0, 0),
('42e2f3a4-5b6c-4d7e-8f9a-0b1c2d3e4f5a', 'd4e5f6a7-8b9c-4d0e-1f2a-3b4c5d6e7f8a', 'Vue with Nuxt', 1, 0),
('43f3a4b5-6c7d-4e8f-9a0b-1c2d3e4f5a6b', 'd4e5f6a7-8b9c-4d0e-1f2a-3b4c5d6e7f8a', 'Svelte with SvelteKit', 2, 0),

-- User 2 Decision 2: Career path options
('51a4b5c6-7d8e-4f9a-0b1c-2d3e4f5a6b7c', 'e5f6a7b8-9c0d-4e1f-2a3b-4c5d6e7f8a9b', 'Frontend specialist', 0, 0),
('52b5c6d7-8e9f-4a0b-1c2d-3e4f5a6b7c8d', 'e5f6a7b8-9c0d-4e1f-2a3b-4c5d6e7f8a9b', 'Backend specialist', 1, 0),
('53c6d7e8-9f0a-4b1c-2d3e-4f5a6b7c8d9e', 'e5f6a7b8-9c0d-4e1f-2a3b-4c5d6e7f8a9b', 'Full-stack architect', 2, 0),

-- User 2 Decision 3: Conference options
('61d7e8f9-0a1b-4c2d-3e4f-5a6b7c8d9e0f', 'f6a7b8c9-0d1e-4f2a-3b4c-5d6e7f8a9b0c', 'React Conf', 0, 0),
('62e8f9a0-1b2c-4d3e-4f5a-6b7c8d9e0f1a', 'f6a7b8c9-0d1e-4f2a-3b4c-5d6e7f8a9b0c', 'Web Summit', 1, 0),
('63f9a0b1-2c3d-4e4f-5a6b-7c8d9e0f1a2b', 'f6a7b8c9-0d1e-4f2a-3b4c-5d6e7f8a9b0c', 'Node.js Interactive', 2, 0),

-- User 3 Decision 1: Hiking difficulty options
('71a0b1c2-3d4e-4f5a-6b7c-8d9e0f1a2b3c', 'a7b8c9d0-1e2f-4a3b-4c5d-6e7f8a9b0c1d', 'Challenging peak hike', 0, 0),
('72b1c2d3-4e5f-4a6b-7c8d-9e0f1a2b3c4d', 'a7b8c9d0-1e2f-4a3b-4c5d-6e7f8a9b0c1d', 'Moderate ridge trail', 1, 0),
('73c2d3e4-5f6a-4b7c-8d9e-0f1a2b3c4d5e', 'a7b8c9d0-1e2f-4a3b-4c5d-6e7f8a9b0c1d', 'Easy scenic walk', 2, 0),

-- User 3 Decision 2: Getaway destination options
('81d3e4f5-6a7b-4c8d-9e0f-1a2b3c4d5e6f', 'b8c9d0e1-2f3a-4b4c-5d6e-7f8a9b0c1d2e', 'Mountain lake cabin', 0, 0),
('82e4f5a6-7b8c-4d9e-0f1a-2b3c4d5e6f7a', 'b8c9d0e1-2f3a-4b4c-5d6e-7f8a9b0c1d2e', 'Coastal beach town', 1, 0),
('83f5a6b7-8c9d-4e0f-1a2b-3c4d5e6f7a8b', 'b8c9d0e1-2f3a-4b4c-5d6e-7f8a9b0c1d2e', 'Desert national park', 2, 0),
('84a6b7c8-9d0e-4f1a-2b3c-4d5e6f7a8b9c', 'b8c9d0e1-2f3a-4b4c-5d6e-7f8a9b0c1d2e', 'Historic river town', 3, 0),

-- User 3 Decision 3: Summer activity options
('91b7c8d9-0e1f-4a2b-3c4d-5e6f7a8b9c0d', 'c9d0e1f2-3a4b-4c5d-6e7f-8a9b0c1d2e3f', 'Backcountry camping', 0, 0),
('92c8d9e0-1f2a-4b3c-4d5e-6f7a8b9c0d1e', 'c9d0e1f2-3a4b-4c5d-6e7f-8a9b0c1d2e3f', 'Luxury cabin rental', 1, 0),

-- User 4 Decision 1: Art medium options
('a1d9e0f1-2a3b-4c4d-5e6f-7a8b9c0d1e2f', 'd0e1f2a3-4b5c-4d6e-7f8a-9b0c1d2e3f4a', 'Watercolor painting', 0, 0),
('a2e0f1a2-3b4c-4d5e-6f7a-8b9c0d1e2f3a', 'd0e1f2a3-4b5c-4d6e-7f8a-9b0c1d2e3f4a', 'Clay sculpture', 1, 0),
('a3f1a2b3-4c5d-4e6f-7a8b-9c0d1e2f3a4b', 'd0e1f2a3-4b5c-4d6e-7f8a-9b0c1d2e3f4a', 'Charcoal drawing', 2, 0),

-- User 4 Decision 2: Creative project options
('b1a2b3c4-5d6e-4f7a-8b9c-0d1e2f3a4b5c', 'e1f2a3b4-5c6d-4e7f-8a9b-0c1d2e3f4a5b', 'Personal brand redesign', 0, 0),
('b2b3c4d5-6e7f-4a8b-9c0d-1e2f3a4b5c6d', 'e1f2a3b4-5c6d-4e7f-8a9b-0c1d2e3f4a5b', 'Art tutorial series', 1, 0),
('b3c4d5e6-7f8a-4b9c-0d1e-2f3a4b5c6d7e', 'e1f2a3b4-5c6d-4e7f-8a9b-0c1d2e3f4a5b', 'Local art show piece', 2, 0),

-- User 4 Decision 3: Studio organization options
('c1d5e6f7-8a9b-4c0d-1e2f-3a4b5c6d7e8f', 'f2a3b4c5-6d7e-4f8a-9b0c-1d2e3f4a5b6c', 'Marie Kondo method', 0, 0),
('c2e6f7a8-9b0c-4d1e-2f3a-4b5c6d7e8f9a', 'f2a3b4c5-6d7e-4f8a-9b0c-1d2e3f4a5b6c', 'Pegboard tool wall', 1, 0),
('c3f7a8b9-0c1d-4e2f-3a4b-5c6d7e8f9a0b', 'f2a3b4c5-6d7e-4f8a-9b0c-1d2e3f4a5b6c', 'Rolling cart system', 2, 0),

-- User 5 Decision 1: Morning routine options
('d1a8b9c0-1d2e-4f3a-4b5c-6d7e8f9a0b1c', 'a3b4c5d6-7e8f-4a9b-0c1d-2e3f4a5b6c7d', 'Meditation & stretching', 0, 0),
('d2b9c0d1-2e3f-4a4b-5c6d-7e8f9a0b1c2d', 'a3b4c5d6-7e8f-4a9b-0c1d-2e3f4a5b6c7d', 'Journaling & coffee', 1, 0),
('d3c0d1e2-3f4a-4b5c-6d7e-8f9a0b1c2d3e', 'a3b4c5d6-7e8f-4a9b-0c1d-2e3f4a5b6c7d', 'Quick workout & shower', 2, 0),

-- User 5 Decision 2: Fitness goal options
('e1d1e2f3-4a5b-4c6d-7e8f-9a0b1c2d3e4f', 'b4c5d6e7-8f9a-4b0c-1d2e-3f4a5b6c7d8e', 'Strength training focus', 0, 0),
('e2e2f3a4-5b6c-4d7e-8f9a-0b1c2d3e4f5a', 'b4c5d6e7-8f9a-4b0c-1d2e-3f4a5b6c7d8e', 'Cardio endurance', 1, 0),
('e3f3a4b5-6c7d-4e8f-9a0b-1c2d3e4f5a6b', 'b4c5d6e7-8f9a-4b0c-1d2e-3f4a5b6c7d8e', 'Flexibility & mobility', 2, 0),

-- User 5 Decision 3: Office plant options
('f1a4b5c6-7d8e-4f9a-0b1c-2d3e4f5a6b7c', 'c5d6e7f8-9a0b-4c1d-2e3f-4a5b6c7d8e9f', 'Snake plant', 0, 0),
('f2b5c6d7-8e9f-4a0b-1c2d-3e4f5a6b7c8d', 'c5d6e7f8-9a0b-4c1d-2e3f-4a5b6c7d8e9f', 'Peace lily', 1, 0),
('f3c6d7e8-9f0a-4b1c-2d3e-4f5a6b7c8d9e', 'c5d6e7f8-9a0b-4c1d-2e3f-4a5b6c7d8e9f', 'Rubber tree', 2, 0),

-- Original user decision options (compatibility)
('aa7e8f9a-0b1c-4d2e-3f4a-5b6c7d8e9f0a', 'd6e7f8a9-0b1c-4d2e-3f4a-5b6c7d8e9f0a', 'Homemade pasta', 0, 0),
('bb8f9a0b-1c2d-4e3f-4a5b-6c7d8e9f0a1b', 'd6e7f8a9-0b1c-4d2e-3f4a-5b6c7d8e9f0a', 'Order sushi', 1, 0),
('cc9a0b1c-2d3e-4f4a-5b6c-7d8e9f0a1b2c', 'd6e7f8a9-0b1c-4d2e-3f4a-5b6c7d8e9f0a', 'Quick sandwich', 2, 0);

-- Add realistic cross-user voting patterns
INSERT INTO public.votes (user_id, decision_id, option_id) VALUES
-- Users voting on User 1's anniversary dinner (popular decision)
('7c4d8a12-9b6e-4f3a-8d7c-2e5f6a9b8c1d', 'a1b2c3d4-5e6f-4a7b-8c9d-0e1f2a3b4c5d', '12b3c4d5-6e7f-4a8b-9c0d-1e2f3a4b5c6d'), -- French bistro
('9a6b2f84-5c1e-4d8a-7b3f-4c9d8e7f6a2b', 'a1b2c3d4-5e6f-4a7b-8c9d-0e1f2a3b4c5d', '13c4d5e6-7f8a-4b9c-0d1e-2f3a4b5c6d7e'), -- Modern sushi
('4e7a9c26-8d3b-4f6a-9c5e-7b2d6f8a4c9e', 'a1b2c3d4-5e6f-4a7b-8c9d-0e1f2a3b4c5d', '12b3c4d5-6e7f-4a8b-9c0d-1e2f3a4b5c6d'), -- French bistro

-- Users voting on User 1's coffee decision
('6f8d3b97-2a5c-4e7f-9b6d-8a1c4f7e9b3d', 'b2c3d4e5-6f7a-4b8c-9d0e-1f2a3b4c5d6e', '22f7a8b9-0c1d-4e2f-3a4b-5c6d7e8f9a0b'), -- Medium roast
('4e7a9c26-8d3b-4f6a-9c5e-7b2d6f8a4c9e', 'b2c3d4e5-6f7a-4b8c-9d0e-1f2a3b4c5d6e', '21e6f7a8-9b0c-4d1e-2f3a-4b5c6d7e8f9a'), -- Light roast

-- Users voting on User 2's frontend framework (tech-focused)
('8b2e5f91-7a3c-4b6d-9e8f-1a2b3c4d5e6f', 'd4e5f6a7-8b9c-4d0e-1f2a-3b4c5d6e7f8a', '41d1e2f3-4a5b-4c6d-7e8f-9a0b1c2d3e4f'), -- React
('6f8d3b97-2a5c-4e7f-9b6d-8a1c4f7e9b3d', 'd4e5f6a7-8b9c-4d0e-1f2a-3b4c5d6e7f8a', '43f3a4b5-6c7d-4e8f-9a0b-1c2d3e4f5a6b'), -- Svelte
('9a6b2f84-5c1e-4d8a-7b3f-4c9d8e7f6a2b', 'd4e5f6a7-8b9c-4d0e-1f2a-3b4c5d6e7f8a', '41d1e2f3-4a5b-4c6d-7e8f-9a0b1c2d3e4f'), -- React

-- Users voting on User 3's hiking decision
('8b2e5f91-7a3c-4b6d-9e8f-1a2b3c4d5e6f', 'a7b8c9d0-1e2f-4a3b-4c5d-6e7f8a9b0c1d', '72b1c2d3-4e5f-4a6b-7c8d-9e0f1a2b3c4d'), -- Moderate
('7c4d8a12-9b6e-4f3a-8d7c-2e5f6a9b8c1d', 'a7b8c9d0-1e2f-4a3b-4c5d-6e7f8a9b0c1d', '71a0b1c2-3d4e-4f5a-6b7c-8d9e0f1a2b3c'), -- Challenging
('4e7a9c26-8d3b-4f6a-9c5e-7b2d6f8a4c9e', 'a7b8c9d0-1e2f-4a3b-4c5d-6e7f8a9b0c1d', '72b1c2d3-4e5f-4a6b-7c8d-9e0f1a2b3c4d'), -- Moderate

-- Users voting on User 4's art medium decision
('8b2e5f91-7a3c-4b6d-9e8f-1a2b3c4d5e6f', 'd0e1f2a3-4b5c-4d6e-7f8a-9b0c1d2e3f4a', 'a1d9e0f1-2a3b-4c4d-5e6f-7a8b9c0d1e2f'), -- Watercolor
('4e7a9c26-8d3b-4f6a-9c5e-7b2d6f8a4c9e', 'd0e1f2a3-4b5c-4d6e-7f8a-9b0c1d2e3f4a', 'a2e0f1a2-3b4c-4d5e-6f7a-8b9c0d1e2f3a'), -- Clay sculpture

-- Users voting on User 5's morning routine
('8b2e5f91-7a3c-4b6d-9e8f-1a2b3c4d5e6f', 'a3b4c5d6-7e8f-4a9b-0c1d-2e3f4a5b6c7d', 'd1a8b9c0-1d2e-4f3a-4b5c-6d7e8f9a0b1c'), -- Meditation
('7c4d8a12-9b6e-4f3a-8d7c-2e5f6a9b8c1d', 'a3b4c5d6-7e8f-4a9b-0c1d-2e3f4a5b6c7d', 'd3c0d1e2-3f4a-4b5c-6d7e-8f9a0b1c2d3e'), -- Workout
('9a6b2f84-5c1e-4d8a-7b3f-4c9d8e7f6a2b', 'a3b4c5d6-7e8f-4a9b-0c1d-2e3f4a5b6c7d', 'd2b9c0d1-2e3f-4a4b-5c6d-7e8f9a0b1c2d'), -- Journaling

-- Some votes on original user decision for compatibility
('8b2e5f91-7a3c-4b6d-9e8f-1a2b3c4d5e6f', 'd6e7f8a9-0b1c-4d2e-3f4a-5b6c7d8e9f0a', 'bb8f9a0b-1c2d-4e3f-4a5b-6c7d8e9f0a1b'), -- sushi
('7c4d8a12-9b6e-4f3a-8d7c-2e5f6a9b8c1d', 'd6e7f8a9-0b1c-4d2e-3f4a-5b6c7d8e9f0a', 'aa7e8f9a-0b1c-4d2e-3f4a-5b6c7d8e9f0a'); -- pasta

-- Update vote counts in options table
UPDATE public.options SET vote_count = (
    SELECT COUNT(*) FROM public.votes WHERE option_id = options.id
);

-- Update total votes in decisions table
UPDATE public.decisions SET total_votes = (
    SELECT COUNT(*) FROM public.votes WHERE decision_id = decisions.id
);

-- Display comprehensive summary
SELECT 'Enhanced test data seeded successfully!' as status;

SELECT 
    p.username,
    COUNT(d.id) as decisions_created,
    COUNT(v.id) as votes_cast,
    p.points,
    p.current_streak
FROM public.profiles p
LEFT JOIN public.decisions d ON p.id = d.user_id  
LEFT JOIN public.votes v ON p.id = v.user_id
WHERE p.id IN (
    '8b2e5f91-7a3c-4b6d-9e8f-1a2b3c4d5e6f',
    '7c4d8a12-9b6e-4f3a-8d7c-2e5f6a9b8c1d',
    '9a6b2f84-5c1e-4d8a-7b3f-4c9d8e7f6a2b',
    '6f8d3b97-2a5c-4e7f-9b6d-8a1c4f7e9b3d',
    '4e7a9c26-8d3b-4f6a-9c5e-7b2d6f8a4c9e'
)
GROUP BY p.username, p.points, p.current_streak
ORDER BY p.points DESC;

SELECT 
    COUNT(*) as total_decisions,
    COUNT(CASE WHEN total_votes > 0 THEN 1 END) as decisions_with_votes,
    COUNT(CASE WHEN expires_at > timezone('utc'::text, now()) THEN 1 END) as active_decisions,
    AVG(total_votes) as avg_votes_per_decision
FROM public.decisions;

SELECT 'Ready for comprehensive testing!' as message;
SELECT '5 users with diverse decisions created for full voting flow testing' as instructions;