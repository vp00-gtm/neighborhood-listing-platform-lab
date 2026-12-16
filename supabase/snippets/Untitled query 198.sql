-- Check the demo user profiles
SELECT
    id,
    display_name
FROM public.profiles;

-- Check the seeded properties
SELECT
    property_id,
    title,
    owner_id,
    is_approved
FROM public.properties
ORDER BY property_id;

-- Check the six Lab 6 sponsor scenarios
SELECT
    sponsor_id,
    is_active,
    is_approved,
    campaign_start_at,
    campaign_end_at
FROM public.sponsors
WHERE sponsor_id LIKE 'lab6-%'
ORDER BY sponsor_id;