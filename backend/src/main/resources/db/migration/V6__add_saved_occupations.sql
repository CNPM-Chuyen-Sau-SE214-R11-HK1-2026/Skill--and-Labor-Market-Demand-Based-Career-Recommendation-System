-- W5-T2 / FR-19: bookmarks belong to the authenticated account, not a profile.
CREATE TABLE IF NOT EXISTS saved_occupations (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    occupation_id BIGINT NOT NULL REFERENCES occupations(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_saved_occupations_user_occupation UNIQUE (user_id, occupation_id)
);

CREATE INDEX IF NOT EXISTS idx_saved_occupations_user_created
    ON saved_occupations (user_id, created_at DESC, id DESC);
CREATE INDEX IF NOT EXISTS idx_saved_occupations_occupation
    ON saved_occupations (occupation_id);
