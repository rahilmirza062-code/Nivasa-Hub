-- =============================================================================
-- Nivasa Hub — Safe, Idempotent [DEMO] Accommodations Seed SQL
-- Description: Inserts 5 clearly labelled [DEMO] accommodation listings and
--              reference colleges + images WITHOUT overwriting existing records,
--              without creating fake reviews, and without creating usable demo
--              login accounts or default passwords.
--
-- Affected Tables: colleges, users, owner_profiles, properties, property_images
-- Safe to run multiple times (title- & email-based duplicate checks).
-- =============================================================================

SET NAMES utf8mb4;

-- 1. Ensure reference colleges exist (no duplicate rows)
INSERT INTO colleges (name, short_code, city, state, postal_code, address)
SELECT 'Delhi Technological University', 'DTU', 'New Delhi', 'Delhi', '110042', 'Shahbad Daulatpur, Main Bawana Road, Delhi'
WHERE NOT EXISTS (SELECT 1 FROM colleges WHERE short_code = 'DTU' OR name = 'Delhi Technological University');

INSERT INTO colleges (name, short_code, city, state, postal_code, address)
SELECT 'Indian Institute of Technology Delhi', 'IITD', 'New Delhi', 'Delhi', '110016', 'Hauz Khas, New Delhi'
WHERE NOT EXISTS (SELECT 1 FROM colleges WHERE short_code = 'IITD' OR name = 'Indian Institute of Technology Delhi');

INSERT INTO colleges (name, short_code, city, state, postal_code, address)
SELECT 'Netaji Subhas University of Technology', 'NSUT', 'New Delhi', 'Delhi', '110078', 'Sector 3, Dwarka, New Delhi'
WHERE NOT EXISTS (SELECT 1 FROM colleges WHERE short_code = 'NSUT' OR name = 'Netaji Subhas University of Technology');

INSERT INTO colleges (name, short_code, city, state, postal_code, address)
SELECT 'University of Delhi (North Campus)', 'DU North', 'New Delhi', 'Delhi', '110007', 'University Enclave, New Delhi'
WHERE NOT EXISTS (SELECT 1 FROM colleges WHERE short_code = 'DU North' OR name = 'University of Delhi (North Campus)');

INSERT INTO colleges (name, short_code, city, state, postal_code, address)
SELECT 'Jamia Millia Islamia', 'JMI', 'New Delhi', 'Delhi', '110025', 'Jamia Nagar, Okhla, New Delhi'
WHERE NOT EXISTS (SELECT 1 FROM colleges WHERE short_code = 'JMI' OR name = 'Jamia Millia Islamia');

-- 2. Non-login disabled showcase host account (is_active = 0, is_verified = 0, unusable hash)
INSERT INTO users (full_name, email, phone, role, password_hash, is_active, is_verified)
SELECT 'Nivasa Hub Showcase (Demo Data)', 'demo-showcase@nivasahub.invalid', NULL, 'room_owner', '!DISABLED_SHOWCASE_ACCOUNT_NO_LOGIN', FALSE, FALSE
WHERE NOT EXISTS (SELECT 1 FROM users WHERE email = 'demo-showcase@nivasahub.invalid');

SET @demo_owner_id = (SELECT id FROM users WHERE email = 'demo-showcase@nivasahub.invalid' LIMIT 1);

INSERT INTO owner_profiles (user_id, business_name, alternate_phone, address, is_verified)
SELECT @demo_owner_id, 'Nivasa Hub Platform Demo Listings (Sample Only)', NULL, 'Sample Reference Only — Not a Verified Live Landlord', FALSE
WHERE @demo_owner_id IS NOT NULL
  AND NOT EXISTS (SELECT 1 FROM owner_profiles WHERE user_id = @demo_owner_id);

-- 3. Insert 5 clearly labelled [DEMO] listings (idempotent by exact title)
INSERT INTO properties (
    owner_id, college_id, title, description, address, city, state, postal_code,
    distance_to_college_km, property_type, target_tenant, rent_monthly, deposit_amount,
    status, furnishing, available_from, rules_and_restrictions
)
SELECT
    @demo_owner_id,
    (SELECT id FROM colleges WHERE short_code = 'DTU' LIMIT 1),
    '[DEMO] Single Study Room near DTU Main Gate',
    'Illustrative sample demo listing (not a verified real-world vacancy): Private single-occupancy study room with study desk, high-speed Wi-Fi, attached washroom, wardrobe, and inverter power backup within 5 minutes walking distance of DTU.',
    'Pocket 4, Sector 16, Rohini',
    'New Delhi',
    'Delhi',
    '110089',
    0.50,
    'single_room',
    'student_only',
    7500.00,
    15000.00,
    'approved',
    'fully_furnished',
    '2026-12-20',
    'Single occupancy only; quiet study hours after 11 PM; Wi-Fi & water included; electricity billed on sub-meter.'
WHERE @demo_owner_id IS NOT NULL
  AND NOT EXISTS (SELECT 1 FROM properties WHERE title = '[DEMO] Single Study Room near DTU Main Gate');

INSERT INTO properties (
    owner_id, college_id, title, description, address, city, state, postal_code,
    distance_to_college_km, property_type, target_tenant, rent_monthly, deposit_amount,
    status, furnishing, available_from, rules_and_restrictions
)
SELECT
    @demo_owner_id,
    (SELECT id FROM colleges WHERE short_code = 'IITD' LIMIT 1),
    '[DEMO] 2BHK Faculty & Researcher Flat near IIT Delhi',
    'Illustrative sample demo listing (not a verified real-world vacancy): Quiet 2-bedroom independent flat tailored for visiting faculty, PhD scholars, and researchers. Includes modular kitchen, AC bedrooms, balcony, and 24/7 gated security.',
    'Block C, Kalu Sarai, Hauz Khas',
    'New Delhi',
    'Delhi',
    '110016',
    0.80,
    'flat',
    'teacher_only',
    24000.00,
    48000.00,
    'approved',
    'fully_furnished',
    '2026-12-20',
    'Up to 2 occupants or family; minimum 6-month stay; reserved two-wheeler parking included.'
WHERE @demo_owner_id IS NOT NULL
  AND NOT EXISTS (SELECT 1 FROM properties WHERE title = '[DEMO] 2BHK Faculty & Researcher Flat near IIT Delhi');

INSERT INTO properties (
    owner_id, college_id, title, description, address, city, state, postal_code,
    distance_to_college_km, property_type, target_tenant, rent_monthly, deposit_amount,
    status, furnishing, available_from, rules_and_restrictions
)
SELECT
    @demo_owner_id,
    (SELECT id FROM colleges WHERE short_code = 'NSUT' LIMIT 1),
    '[DEMO] Twin-Sharing Room with Meals near NSUT Dwarka',
    'Illustrative sample demo listing (not a verified real-world vacancy): Well-ventilated twin-sharing accommodation with 3 hygienic home-cooked meals daily, RO drinking water, laundry service, and common study area.',
    'Plot 12, Sector 3, Dwarka',
    'New Delhi',
    'Delhi',
    '110078',
    0.65,
    'shared_room',
    'student_only',
    6500.00,
    6500.00,
    'approved',
    'semi_furnished',
    '2026-12-20',
    'Twin sharing occupancy (2 beds per room); 3 meals included in rent; gate entry until 10:30 PM.'
WHERE @demo_owner_id IS NOT NULL
  AND NOT EXISTS (SELECT 1 FROM properties WHERE title = '[DEMO] Twin-Sharing Room with Meals near NSUT Dwarka');

INSERT INTO properties (
    owner_id, college_id, title, description, address, city, state, postal_code,
    distance_to_college_km, property_type, target_tenant, rent_monthly, deposit_amount,
    status, furnishing, available_from, rules_and_restrictions
)
SELECT
    @demo_owner_id,
    (SELECT id FROM colleges WHERE short_code = 'DU North' LIMIT 1),
    '[DEMO] Scholar PG Hostel Residency near DU North Campus',
    'Illustrative sample demo listing (not a verified real-world vacancy): Academic PG hostel designed for university scholars featuring biometric entry, high-speed fiber broadband, silent reading room, and daily housekeeping.',
    'Hudson Lane, GTB Nagar',
    'New Delhi',
    'Delhi',
    '110009',
    1.10,
    'pg_hostel',
    'student_only',
    9500.00,
    10000.00,
    'approved',
    'fully_furnished',
    '2026-12-20',
    'Single & double PG beds available; breakfast and dinner included; CCTV common areas.'
WHERE @demo_owner_id IS NOT NULL
  AND NOT EXISTS (SELECT 1 FROM properties WHERE title = '[DEMO] Scholar PG Hostel Residency near DU North Campus');

INSERT INTO properties (
    owner_id, college_id, title, description, address, city, state, postal_code,
    distance_to_college_km, property_type, target_tenant, rent_monthly, deposit_amount,
    status, furnishing, available_from, rules_and_restrictions
)
SELECT
    @demo_owner_id,
    (SELECT id FROM colleges WHERE short_code = 'JMI' LIMIT 1),
    '[DEMO] Independent 1BHK Studio near JMI Okhla',
    'Illustrative sample demo listing (not a verified real-world vacancy): Bright 1BHK furnished studio suited for senior students or teaching staff. Features kitchenette, dedicated workstation, high-speed Wi-Fi, and metro walkability.',
    'Batla House Extension, Jamia Nagar, Okhla',
    'New Delhi',
    'Delhi',
    '110025',
    0.90,
    'flat',
    'any',
    13500.00,
    20000.00,
    'approved',
    'fully_furnished',
    '2026-12-20',
    'Single or twin occupancy permitted; 11-month standard agreement; zero brokerage.'
WHERE @demo_owner_id IS NOT NULL
  AND NOT EXISTS (SELECT 1 FROM properties WHERE title = '[DEMO] Independent 1BHK Studio near JMI Okhla');

-- 4. Insert persistent Unsplash gallery photos (idempotent per property_id + image_url)
INSERT INTO property_images (property_id, image_url, caption, is_primary, display_order)
SELECT p.id, 'https://images.unsplash.com/photo-1522771739844-6a9f6d5f14af?auto=format&fit=crop&w=1000&q=80', 'Study desk and private bedroom (Demo)', TRUE, 0
FROM properties p
WHERE p.title = '[DEMO] Single Study Room near DTU Main Gate'
  AND NOT EXISTS (SELECT 1 FROM property_images pi WHERE pi.property_id = p.id);

INSERT INTO property_images (property_id, image_url, caption, is_primary, display_order)
SELECT p.id, 'https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?auto=format&fit=crop&w=1000&q=80', 'Living area and lounge (Demo)', TRUE, 0
FROM properties p
WHERE p.title = '[DEMO] 2BHK Faculty & Researcher Flat near IIT Delhi'
  AND NOT EXISTS (SELECT 1 FROM property_images pi WHERE pi.property_id = p.id);

INSERT INTO property_images (property_id, image_url, caption, is_primary, display_order)
SELECT p.id, 'https://images.unsplash.com/photo-1595526114035-0d45ed16cfbf?auto=format&fit=crop&w=1000&q=80', 'Twin-sharing furnished bedroom (Demo)', TRUE, 0
FROM properties p
WHERE p.title = '[DEMO] Twin-Sharing Room with Meals near NSUT Dwarka'
  AND NOT EXISTS (SELECT 1 FROM property_images pi WHERE pi.property_id = p.id);

INSERT INTO property_images (property_id, image_url, caption, is_primary, display_order)
SELECT p.id, 'https://images.unsplash.com/photo-1555854877-bab0e564b8d5?auto=format&fit=crop&w=1000&q=80', 'Campus hostel room setup (Demo)', TRUE, 0
FROM properties p
WHERE p.title = '[DEMO] Scholar PG Hostel Residency near DU North Campus'
  AND NOT EXISTS (SELECT 1 FROM property_images pi WHERE pi.property_id = p.id);

INSERT INTO property_images (property_id, image_url, caption, is_primary, display_order)
SELECT p.id, 'https://images.unsplash.com/photo-1536376072261-38c75010e6c9?auto=format&fit=crop&w=1000&q=80', 'Studio interior and workstation (Demo)', TRUE, 0
FROM properties p
WHERE p.title = '[DEMO] Independent 1BHK Studio near JMI Okhla'
  AND NOT EXISTS (SELECT 1 FROM property_images pi WHERE pi.property_id = p.id);
