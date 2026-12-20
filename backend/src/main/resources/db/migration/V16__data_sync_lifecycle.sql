-- Idempotent to support the one-time local demo history reconciliation from
-- the pre-main V15 migration. Normal fresh installs run this exactly once.
ALTER TABLE data_sync_runs DROP CONSTRAINT IF EXISTS data_sync_runs_status_check;
ALTER TABLE data_sync_runs ALTER COLUMN status TYPE VARCHAR(20);
ALTER TABLE data_sync_runs ADD CONSTRAINT data_sync_runs_status_check
    CHECK (status IN ('RUNNING','CANCEL_REQUESTED','CANCELLED','SUCCESS','FAILED'));
ALTER TABLE data_sync_runs ADD COLUMN IF NOT EXISTS cancel_actor_id BIGINT,
    ADD COLUMN IF NOT EXISTS cancel_actor VARCHAR(150);

ALTER TABLE admin_audit_events DROP CONSTRAINT IF EXISTS admin_audit_events_outcome_check;
ALTER TABLE admin_audit_events ADD CONSTRAINT admin_audit_events_outcome_check
    CHECK (outcome IN ('SUCCESS','FAILED','REJECTED','CANCELLED'));

CREATE TABLE IF NOT EXISTS data_sync_schedule (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    enabled BOOLEAN NOT NULL,
    expression VARCHAR(120) NOT NULL,
    next_run TIMESTAMPTZ,
    CHECK (enabled = (next_run IS NOT NULL))
);
