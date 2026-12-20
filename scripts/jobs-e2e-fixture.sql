-- Load after Flyway on the disposable E2E database, using psql -v run_id=<UUID>.
BEGIN;

INSERT INTO users (email, password_hash, full_name, role, is_active)
SELECT 'jobs-e2e-' || fixture.name || '-' || :'run_id' || '@demo.invalid',
       source.password_hash, 'Jobs E2E ' || fixture.name, source.role, TRUE
FROM (VALUES ('candidate', 'candidate'), ('other', 'candidate'), ('admin', 'admin'))
     AS fixture(name, source_name)
JOIN users source ON source.email = 'w4-demo-' || fixture.source_name || '@demo.invalid';

INSERT INTO candidate_profiles (user_id, headline, years_of_experience, target_industry,
                                preferred_location, preferred_work_mode,
                                expected_salary_min, expected_salary_max)
SELECT fixture.id, source.headline, source.years_of_experience, source.target_industry,
       source.preferred_location, source.preferred_work_mode,
       source.expected_salary_min, source.expected_salary_max
FROM candidate_profiles source
JOIN users demo ON demo.id = source.user_id AND demo.email = 'w4-demo-candidate@demo.invalid'
JOIN users fixture ON fixture.email = 'jobs-e2e-candidate-' || :'run_id' || '@demo.invalid';

INSERT INTO user_skills (user_id, skill_id, proficiency_level, years_of_experience)
SELECT fixture.id, source.skill_id, source.proficiency_level, source.years_of_experience
FROM user_skills source
JOIN users demo ON demo.id = source.user_id AND demo.email = 'w4-demo-candidate@demo.invalid'
JOIN users fixture ON fixture.email = 'jobs-e2e-candidate-' || :'run_id' || '@demo.invalid';

WITH source AS (
    SELECT job.*
    FROM job_postings job
    JOIN companies company ON company.id = job.company_id
    WHERE job.title = 'Java Software Developer' AND company.tax_code = '0310123401'
), fixture AS (
    INSERT INTO job_postings (company_id, occupation_id, title, location, work_mode,
                              experience_level, salary_min, salary_max, description, requirements,
                              job_status, is_demo, moderation_status)
    SELECT company_id, occupation_id, 'Jobs E2E ' || :'run_id', location, work_mode,
           experience_level, salary_min, salary_max, description, requirements,
           'OPEN', TRUE, 'APPROVED'
    FROM source
    RETURNING id
)
INSERT INTO job_posting_skills (job_posting_id, skill_id, is_required)
SELECT fixture.id, skill.skill_id, skill.is_required
FROM fixture CROSS JOIN source
JOIN job_posting_skills skill ON skill.job_posting_id = source.id;

COMMIT;
