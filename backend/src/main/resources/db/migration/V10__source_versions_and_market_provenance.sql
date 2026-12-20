ALTER TABLE data_publication_items
    ADD COLUMN previous_row JSONB,
    ADD COLUMN previous_publication_id BIGINT REFERENCES data_publications(id);

ALTER TABLE market_demand_indicators
    ADD COLUMN data_origin VARCHAR(12) NOT NULL DEFAULT 'LEGACY'
        CHECK (data_origin IN ('LEGACY', 'MANUAL', 'SAMPLE')),
    ADD COLUMN sample_window_days INTEGER CHECK (sample_window_days BETWEEN 1 AND 90);

UPDATE market_demand_indicators SET data_origin = 'SAMPLE'
    WHERE source_observation_id IS NOT NULL;
UPDATE data_publication_items
    SET published_row = published_row || '{"data_origin":"SAMPLE","sample_window_days":null}'::jsonb
    WHERE target_kind = 'SAMPLED_LMI' AND published_row IS NOT NULL;
