ALTER TABLE users ADD COLUMN last_activity_at TIMESTAMPTZ NULL;
CREATE INDEX idx_users_recent_activity ON users (last_activity_at) WHERE is_active = TRUE;

CREATE TABLE admin_audit_events (
    id BIGSERIAL PRIMARY KEY,
    occurred_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    actor_id BIGINT NOT NULL,
    actor_label VARCHAR(150) NOT NULL,
    action_code VARCHAR(60) NOT NULL,
    target_type VARCHAR(40) NOT NULL,
    target_id VARCHAR(80),
    outcome VARCHAR(16) NOT NULL CHECK (outcome IN ('SUCCESS')),
    summary VARCHAR(500) NOT NULL
);
CREATE INDEX idx_admin_audit_events_recent ON admin_audit_events (occurred_at DESC, id DESC);
CREATE INDEX idx_admin_audit_events_action ON admin_audit_events (action_code, occurred_at DESC);

COMMENT ON TABLE admin_audit_events IS 'Append-only application audit trail for committed Admin mutations; no raw payloads or secrets.';
COMMENT ON COLUMN users.last_activity_at IS 'Latest throttled, authenticated, interaction-aware activity marker; cleared after short retention.';
