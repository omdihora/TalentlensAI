-- TalentLens AI: Non-destructive Supabase Row Level Security (RLS) Migration
-- Enables RLS on all Django-managed tables in the `public` schema so the Supabase
-- Data API (`anon` / `authenticated` roles) cannot read or modify tenant data directly.
-- The Django REST backend connects via the privileged PostgreSQL role and enforces
-- strict JWT + organization-level isolation on every API endpoint.

DO $$
DECLARE
    tbl RECORD;
BEGIN
    FOR tbl IN
        SELECT tablename
        FROM pg_tables
        WHERE schemaname = 'public'
    LOOP
        EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY;', tbl.tablename);
    END LOOP;
END $$;

-- Explicitly revoke default Data API access on sensitive tables from anon
DO $$
DECLARE
    tbl RECORD;
BEGIN
    FOR tbl IN
        SELECT tablename
        FROM pg_tables
        WHERE schemaname = 'public'
    LOOP
        EXECUTE format('REVOKE ALL ON TABLE public.%I FROM anon;', tbl.tablename);
    END LOOP;
END $$;
