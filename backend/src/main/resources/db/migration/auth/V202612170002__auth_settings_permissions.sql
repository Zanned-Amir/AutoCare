-- Support agents may read the general settings (contact details they hand out).
UPDATE auth.roles SET permissions = permissions || '["settings:read"]'::jsonb
WHERE name = 'SUPPORT' AND NOT permissions @> '["settings:read"]'::jsonb;
