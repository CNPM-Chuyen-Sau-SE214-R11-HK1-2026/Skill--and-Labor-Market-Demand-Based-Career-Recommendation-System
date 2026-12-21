-- A missing count is unavailable; legitimate existing zero counts remain unchanged.
ALTER TABLE market_demand_indicators ALTER COLUMN open_job_postings_count DROP NOT NULL;
ALTER TABLE market_demand_indicators ALTER COLUMN open_job_postings_count DROP DEFAULT;
