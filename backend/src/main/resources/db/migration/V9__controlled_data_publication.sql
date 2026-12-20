CREATE TABLE data_publications (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    preview_token CHAR(64) NOT NULL,
    evidence TEXT NOT NULL,
    actor_id BIGINT NOT NULL,
    actor_label VARCHAR(150) NOT NULL,
    published_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    rolled_back_at TIMESTAMPTZ,
    rollback_actor_id BIGINT
);
CREATE UNIQUE INDEX data_publication_active_preview_idx ON data_publications(preview_token) WHERE rolled_back_at IS NULL;

ALTER TABLE market_demand_indicators ADD COLUMN source_observation_id BIGINT
    REFERENCES data_sync_observations(id);

CREATE TABLE data_publication_items (
    publication_id BIGINT NOT NULL REFERENCES data_publications(id),
    observation_id BIGINT NOT NULL REFERENCES data_sync_observations(id),
    target_kind VARCHAR(30) NOT NULL CHECK (target_kind IN ('OCCUPATION', 'SKILL', 'OCCUPATION_SKILL', 'SAMPLED_LMI')),
    target_id BIGINT NOT NULL,
    published_row JSONB,
    PRIMARY KEY (publication_id, observation_id)
);
CREATE INDEX data_publication_observation_idx ON data_publication_items(observation_id);
CREATE INDEX data_publication_target_idx ON data_publication_items(target_kind, target_id);
