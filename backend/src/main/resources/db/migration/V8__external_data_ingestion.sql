CREATE TABLE data_sync_runs (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    provider VARCHAR(50) NOT NULL,
    status VARCHAR(12) NOT NULL CHECK (status IN ('RUNNING', 'SUCCESS', 'FAILED')),
    requested_by VARCHAR(150) NOT NULL,
    started_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    finished_at TIMESTAMPTZ,
    inserted_count INTEGER NOT NULL DEFAULT 0,
    duplicate_count INTEGER NOT NULL DEFAULT 0,
    rejected_count INTEGER NOT NULL DEFAULT 0,
    detail TEXT
);
CREATE INDEX data_sync_runs_provider_idx ON data_sync_runs(provider, id DESC);

CREATE TABLE data_sync_observations (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    run_id BIGINT NOT NULL REFERENCES data_sync_runs(id),
    provider VARCHAR(50) NOT NULL,
    kind VARCHAR(24) NOT NULL,
    source_url TEXT NOT NULL,
    external_id TEXT NOT NULL,
    source_version VARCHAR(80) NOT NULL,
    collected_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    observed_on DATE,
    region VARCHAR(50),
    occupation_id BIGINT REFERENCES occupations(id) ON DELETE SET NULL,
    skill_id BIGINT REFERENCES skills(id) ON DELETE SET NULL,
    payload JSONB NOT NULL,
    growth_rate_pct NUMERIC(16,2),
    status VARCHAR(12) NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING','APPROVED','REJECTED')),
    reviewed_by VARCHAR(150),
    reviewed_at TIMESTAMPTZ,
    UNIQUE(provider, kind, external_id, source_version)
);
CREATE INDEX data_sync_observations_status_idx ON data_sync_observations(status, id DESC);
