ALTER TABLE candidate_cv
    ADD COLUMN file_name varchar(255),
    ADD COLUMN uploaded_at timestamptz;
