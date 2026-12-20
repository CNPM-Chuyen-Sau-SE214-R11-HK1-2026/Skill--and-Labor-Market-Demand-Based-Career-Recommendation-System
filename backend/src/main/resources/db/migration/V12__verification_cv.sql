ALTER TABLE users ADD verified boolean NOT NULL DEFAULT true, ADD session_version integer NOT NULL DEFAULT 0;
CREATE TABLE email_codes (
 user_id bigint PRIMARY KEY REFERENCES users ON DELETE CASCADE,
 digest text NOT NULL, sent timestamptz NOT NULL DEFAULT now(), attempts integer NOT NULL DEFAULT 0
);
CREATE TABLE candidate_cv (
 user_id bigint PRIMARY KEY REFERENCES users ON DELETE CASCADE,
 pdf bytea NOT NULL
);
