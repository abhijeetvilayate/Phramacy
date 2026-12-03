-- Pharmacy Research & Project-Blueprint Platform
-- PostgreSQL Relational Schema & Row-Level Security (RLS)
-- Matches Section 5 & Section 6.4 of the System Architecture Specification

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'user_role') THEN
        CREATE TYPE user_role AS ENUM ('student', 'faculty');
    END IF;
END
$$;

CREATE TABLE IF NOT EXISTS users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email VARCHAR(320) NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    role user_role NOT NULL DEFAULT 'student',
    institution VARCHAR(255) NOT NULL DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS papers_cache (
    doi VARCHAR(255) PRIMARY KEY,
    pmid VARCHAR(64),
    pmcid VARCHAR(64),
    title TEXT NOT NULL,
    authors JSONB NOT NULL DEFAULT '[]'::jsonb,
    abstract TEXT,
    journal VARCHAR(255),
    publication_year INT,
    oa_pdf_url TEXT,
    citation_count INT NOT NULL DEFAULT 0,
    sources JSONB NOT NULL DEFAULT '[]'::jsonb,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS blueprints (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    doi VARCHAR(255) NOT NULL REFERENCES papers_cache(doi) ON DELETE CASCADE,
    prompt_version VARCHAR(64) NOT NULL DEFAULT 'v1.0',
    structured_data JSONB NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_blueprints_doi_prompt UNIQUE (doi, prompt_version)
);

CREATE TABLE IF NOT EXISTS user_projects (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    blueprint_id UUID NOT NULL REFERENCES blueprints(id) ON DELETE CASCADE,
    custom_notes TEXT NOT NULL DEFAULT '',
    checklist_state JSONB NOT NULL DEFAULT '{}'::jsonb,
    export_history JSONB NOT NULL DEFAULT '[]'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_blueprints_doi ON blueprints(doi);
CREATE INDEX IF NOT EXISTS idx_papers_cache_updated_at ON papers_cache(updated_at);
CREATE INDEX IF NOT EXISTS idx_user_projects_user_id ON user_projects(user_id);
CREATE INDEX IF NOT EXISTS idx_user_projects_user_updated ON user_projects(user_id, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_user_projects_blueprint_id ON user_projects(blueprint_id);

-- Section 6.4: PostgreSQL Row-Level Security (RLS) on user_projects
ALTER TABLE user_projects ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS user_projects_isolation_policy ON user_projects;
CREATE POLICY user_projects_isolation_policy ON user_projects
    USING (user_id = NULLIF(current_setting('app.current_user_id', true), '')::uuid)
    WITH CHECK (user_id = NULLIF(current_setting('app.current_user_id', true), '')::uuid);
