ALTER TABLE users ADD COLUMN otp_sent_at timestamptz;
UPDATE users u SET otp_sent_at=c.sent FROM email_codes c WHERE c.user_id=u.id;

CREATE TABLE otp_source_limits (
    source_address inet PRIMARY KEY,
    started_at timestamptz NOT NULL,
    requests integer NOT NULL
);
CREATE INDEX otp_limits_started ON otp_source_limits(started_at);
