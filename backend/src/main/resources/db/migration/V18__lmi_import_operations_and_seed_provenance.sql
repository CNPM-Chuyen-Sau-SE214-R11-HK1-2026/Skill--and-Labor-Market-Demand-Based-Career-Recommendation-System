-- Import results commit atomically with business data and audit.
CREATE TABLE lmi_import_operations (
 actor_id BIGINT NOT NULL REFERENCES users(id),
 operation_key UUID NOT NULL,
 payload JSONB NOT NULL, response JSONB NOT NULL,
 created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
 PRIMARY KEY(actor_id, operation_key)
);
ALTER TABLE market_demand_indicators DROP CONSTRAINT market_demand_indicators_data_origin_check;
ALTER TABLE market_demand_indicators ADD CONSTRAINT market_demand_indicators_data_origin_check
 CHECK (data_origin IN ('LEGACY','MANUAL','SAMPLE','SYNTHETIC'));
-- Only untouched V4 seed rows matching every metric are identified.
WITH occupation_fixture (occupation_code, base_demand, base_growth, base_openings) AS (
    VALUES
        ('SOC-15-1252', 88.50::numeric, 12.40::numeric, 1250),
        ('SOC-15-1253', 84.00::numeric, 10.20::numeric,  980),
        ('SOC-15-1254', 91.00::numeric, 14.50::numeric, 1420),
        ('SOC-15-1255', 89.00::numeric, 13.00::numeric, 1100),
        ('SOC-15-1256', 79.50::numeric,  8.50::numeric,  620),
        ('SOC-15-1251', 81.00::numeric,  9.10::numeric,  710),
        ('SOC-15-1257', 93.50::numeric, 18.20::numeric,  850),
        ('SOC-15-1258', 87.00::numeric, 11.80::numeric,  420),
        ('SOC-15-1259', 86.50::numeric, 15.00::numeric,  560),
        ('SOC-15-2051', 85.00::numeric, 13.50::numeric,  680),
        ('SOC-15-2052', 90.50::numeric, 16.80::numeric,  940),
        ('SOC-15-1260', 95.00::numeric, 22.50::numeric,  890)
),
region_fixture (region, demand_offset, openings_factor) AS (
    VALUES
        ('NATIONAL',  0.00::numeric, 1.00::numeric),
        ('HCMC',      2.50::numeric, 0.45::numeric),
        ('HANOI',     1.00::numeric, 0.35::numeric),
        ('DANANG',   -3.50::numeric, 0.12::numeric)
),
month_fixture (snapshot_date, demand_offset, openings_factor) AS (
    VALUES
        (DATE '2026-08-01', -1.50::numeric, 0.93::numeric),
        (DATE '2026-09-01',  0.00::numeric, 1.00::numeric),
        (DATE '2026-10-01',  1.50::numeric, 1.07::numeric)
),
expected(occupation_id,region,demand_score,growth_rate_pct,open_job_postings_count,competitive_index,snapshot_date) AS (
SELECT
    o.id,
    r.region,
    ROUND(LEAST(100.00, GREATEST(0.00,
        f.base_demand + r.demand_offset + m.demand_offset)), 2),
    ROUND(f.base_growth + m.demand_offset * 0.20, 2),
    GREATEST(0, ROUND(f.base_openings * r.openings_factor * m.openings_factor)::integer),
    ROUND(LEAST(9.99, GREATEST(0.00,
        f.base_demand / 35.00 + r.demand_offset / 20.00)), 2),
    m.snapshot_date
FROM occupation_fixture f
JOIN occupations o ON o.code = f.occupation_code
CROSS JOIN region_fixture r
CROSS JOIN month_fixture m
)
UPDATE market_demand_indicators m SET data_origin='SYNTHETIC'
FROM expected e
WHERE m.data_origin='LEGACY' AND m.source_observation_id IS NULL
 AND m.created_at=m.updated_at
 AND (m.occupation_id,m.region,m.snapshot_date,m.demand_score,m.growth_rate_pct,m.open_job_postings_count,m.competitive_index)
   = (e.occupation_id,e.region,e.snapshot_date,e.demand_score,e.growth_rate_pct,e.open_job_postings_count,e.competitive_index);
