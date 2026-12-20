-- =============================================================================
-- Migration: V17__job_discovery_and_saved_jobs.sql
-- Description: Schema extensions for UC-21 (job search/filter), UC-22 (job &
--              company detail), UC-23 (job recommendations), and UC-24 (saved jobs).
--              Builds on companies and job_postings introduced in V11.
-- Note: Renumbered from V12 to V16 after PR #42 merged V12–V14 and PR #43 claimed V15,
--       then from V16 to V17 after PR #51 merged V16__data_sync_lifecycle.sql into main.
-- =============================================================================

-- 1. Extend job_postings with occupation link, experience level, benefits, deadline, and lifecycle status
ALTER TABLE job_postings
    ADD COLUMN IF NOT EXISTS occupation_id BIGINT REFERENCES occupations(id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS experience_level VARCHAR(30)
        CHECK (experience_level IN ('INTERN', 'FRESHER', 'JUNIOR', 'MID', 'SENIOR', 'LEAD')),
    ADD COLUMN IF NOT EXISTS benefits TEXT,
    ADD COLUMN IF NOT EXISTS application_deadline DATE,
    ADD COLUMN IF NOT EXISTS job_status VARCHAR(20) NOT NULL DEFAULT 'OPEN'
        CHECK (job_status IN ('OPEN', 'CLOSED'));

CREATE INDEX IF NOT EXISTS idx_job_postings_active_search
    ON job_postings (moderation_status, job_status, application_deadline, created_at DESC, id DESC);
CREATE INDEX IF NOT EXISTS idx_job_postings_occupation_id
    ON job_postings (occupation_id);

-- 2. Structured skill mappings for job postings (ON DELETE RESTRICT on skills protects ADM-03)
CREATE TABLE IF NOT EXISTS job_posting_skills (
    id BIGSERIAL PRIMARY KEY,
    job_posting_id BIGINT NOT NULL REFERENCES job_postings(id) ON DELETE CASCADE,
    skill_id BIGINT NOT NULL REFERENCES skills(id) ON DELETE RESTRICT,
    is_required BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_job_posting_skills UNIQUE (job_posting_id, skill_id)
);

-- uq_job_posting_skills already covers leftmost-prefix lookups by job_posting_id.
CREATE INDEX IF NOT EXISTS idx_job_posting_skills_skill_id
    ON job_posting_skills (skill_id);

-- 3. Candidate saved jobs (bookmarks) mirroring V6 saved_occupations
CREATE TABLE IF NOT EXISTS saved_jobs (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    job_posting_id BIGINT NOT NULL REFERENCES job_postings(id) ON DELETE CASCADE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_saved_jobs_user_job UNIQUE (user_id, job_posting_id)
);

CREATE INDEX IF NOT EXISTS idx_saved_jobs_user_created
    ON saved_jobs (user_id, created_at DESC, id DESC);
CREATE INDEX IF NOT EXISTS idx_saved_jobs_job_posting
    ON saved_jobs (job_posting_id);

-- 4. Backfill V11 DEMO jobs strictly where is_demo = TRUE (never touch non-demo records or moderation_status)
UPDATE job_postings jp
SET occupation_id = (SELECT id FROM occupations WHERE code = 'SOC-15-1254' LIMIT 1),
    experience_level = COALESCE(jp.experience_level, 'SENIOR'),
    benefits = COALESCE(jp.benefits, 'Thưởng dự án theo quý, bảo hiểm sức khỏe cao cấp, hỗ trợ đào tạo chứng chỉ Cloud/Java.'),
    job_status = 'OPEN'
FROM companies c
WHERE jp.company_id = c.id
  AND jp.is_demo = TRUE
  AND c.is_demo = TRUE
  AND c.tax_code = '0101248141'
  AND jp.title = 'Senior Java Spring Boot Developer';

UPDATE job_postings jp
SET occupation_id = (SELECT id FROM occupations WHERE code = 'SOC-15-1253' LIMIT 1),
    experience_level = COALESCE(jp.experience_level, 'MID'),
    benefits = COALESCE(jp.benefits, 'Làm việc từ xa linh hoạt, cấp MacBook Pro, ngân sách học tập hàng năm.'),
    job_status = 'OPEN'
FROM companies c
WHERE jp.company_id = c.id
  AND jp.is_demo = TRUE
  AND c.is_demo = TRUE
  AND c.tax_code = '0303490096'
  AND jp.title = 'Frontend React/TypeScript Engineer';

UPDATE job_postings jp
SET occupation_id = (SELECT id FROM occupations WHERE code = 'SOC-15-1257' LIMIT 1),
    experience_level = COALESCE(jp.experience_level, 'MID'),
    benefits = COALESCE(jp.benefits, 'Thưởng hiệu suất năm, bảo hiểm sức khỏe cho người thân, lịch làm việc hybrid linh hoạt.'),
    job_status = 'OPEN'
FROM companies c
WHERE jp.company_id = c.id
  AND jp.is_demo = TRUE
  AND c.is_demo = TRUE
  AND c.tax_code = '0303490096'
  AND jp.title = 'Cloud DevOps Engineer';

UPDATE job_postings jp
SET occupation_id = (SELECT id FROM occupations WHERE code = 'SOC-15-2051' LIMIT 1),
    experience_level = COALESCE(jp.experience_level, 'INTERN'),
    benefits = COALESCE(jp.benefits, 'Phụ cấp thực tập hàng tháng, mentor 1-1, cơ hội chuyển lên nhân viên chính thức.'),
    job_status = 'OPEN'
FROM companies c
WHERE jp.company_id = c.id
  AND jp.is_demo = TRUE
  AND c.is_demo = TRUE
  AND c.tax_code = '0316549870'
  AND jp.title = 'Data Analyst Intern';

-- 5. Seed additional APPROVED demo companies (idempotent via tax_code)
INSERT INTO companies (name, tax_code, website, industry, location, description, contact_email, is_demo, moderation_status, moderation_reason)
SELECT 'KMS Technology Vietnam', '0310123401', 'https://kms-technology.com', 'Công nghệ Thông tin', 'TP. Hồ Chí Minh',
       'Doanh nghiệp phát triển phần mềm và kiểm thử chất lượng phục vụ khách hàng toàn cầu.', 'careers@kms-demo.example.com', TRUE, 'APPROVED', 'Dữ liệu demo đã duyệt.'
WHERE NOT EXISTS (SELECT 1 FROM companies WHERE tax_code = '0310123401');

INSERT INTO companies (name, tax_code, website, industry, location, description, contact_email, is_demo, moderation_status, moderation_reason)
SELECT 'Viettel Digital Services', '0100109106', 'https://vietteldigital.vn', 'Công nghệ Thông tin', 'Hà Nội',
       'Đơn vị phát triển nền tảng tài chính số, dữ liệu lớn và dịch vụ thanh toán quy mô quốc gia.', 'talent@vds-demo.example.com', TRUE, 'APPROVED', 'Dữ liệu demo đã duyệt.'
WHERE NOT EXISTS (SELECT 1 FROM companies WHERE tax_code = '0100109106');

INSERT INTO companies (name, tax_code, website, industry, location, description, contact_email, is_demo, moderation_status, moderation_reason)
SELECT 'FPT Smart Cloud', '0109876543', 'https://fptsmartcloud.com', 'Cloud & Infrastructure', 'Đà Nẵng',
       'Cung cấp giải pháp trí tuệ nhân tạo, dữ liệu và hạ tầng điện toán đám mây tại Việt Nam.', 'hr@fci-demo.example.com', TRUE, 'APPROVED', 'Dữ liệu demo đã duyệt.'
WHERE NOT EXISTS (SELECT 1 FROM companies WHERE tax_code = '0109876543');

-- 6. Seed evergreen APPROVED+OPEN demo jobs (application_deadline = NULL), future-deadline jobs,
--    undisclosed-salary job, plus 1 CLOSED and 1 EXPIRED APPROVED demo job for visibility verification.
INSERT INTO job_postings (company_id, occupation_id, title, location, work_mode, experience_level, salary_min, salary_max, description, requirements, benefits, application_deadline, job_status, is_demo, moderation_status, moderation_reason)
SELECT c.id, (SELECT id FROM occupations WHERE code = 'SOC-15-1252' LIMIT 1),
       'Java Software Developer', 'TP. Hồ Chí Minh', 'HYBRID', 'JUNIOR', 16000000, 26000000,
       'Tham gia phát triển ứng dụng web doanh nghiệp bằng Java, Spring Boot và PostgreSQL.',
       'Thành thạo Java, Spring Boot, SQL, Git và kỹ năng giải quyết vấn đề.',
       'Lương tháng 13, bảo hiểm sức khỏe PTI, đánh giá năng lực 2 lần/năm.',
       NULL, 'OPEN', TRUE, 'APPROVED', 'Tin demo thường trực.'
FROM companies c
WHERE c.tax_code = '0310123401' AND c.is_demo = TRUE
  AND NOT EXISTS (SELECT 1 FROM job_postings WHERE company_id = c.id AND title = 'Java Software Developer');

INSERT INTO job_postings (company_id, occupation_id, title, location, work_mode, experience_level, salary_min, salary_max, description, requirements, benefits, application_deadline, job_status, is_demo, moderation_status, moderation_reason)
SELECT c.id, (SELECT id FROM occupations WHERE code = 'SOC-15-1253' LIMIT 1),
       'React TypeScript Frontend Engineer', 'TP. Hồ Chí Minh', 'REMOTE', 'MID', 24000000, 38000000,
       'Xây dựng giao diện SPA hiện đại, responsive và dễ tiếp cận với React và TypeScript.',
       'Kinh nghiệm với React.js, TypeScript, JavaScript, Git và làm việc nhóm Agile.',
       'Làm việc từ xa toàn thời gian, phụ cấp thiết bị, nghỉ phép 15 ngày/năm.',
       NULL, 'OPEN', TRUE, 'APPROVED', 'Tin demo thường trực.'
FROM companies c
WHERE c.tax_code = '0310123401' AND c.is_demo = TRUE
  AND NOT EXISTS (SELECT 1 FROM job_postings WHERE company_id = c.id AND title = 'React TypeScript Frontend Engineer');

INSERT INTO job_postings (company_id, occupation_id, title, location, work_mode, experience_level, salary_min, salary_max, description, requirements, benefits, application_deadline, job_status, is_demo, moderation_status, moderation_reason)
SELECT c.id, (SELECT id FROM occupations WHERE code = 'SOC-15-1254' LIMIT 1),
       'Backend Engineer (Spring Boot & PostgreSQL)', 'Hà Nội', 'HYBRID', 'MID', 25000000, 42000000,
       'Thiết kế REST API chịu tải cao, tối ưu truy vấn PostgreSQL và bộ nhớ đệm Redis.',
       'Java, Spring Boot, PostgreSQL, SQL, Redis, Docker.',
       'Thưởng quý, hỗ trợ ăn trưa, gói chăm sóc sức khỏe toàn diện.',
       NULL, 'OPEN', TRUE, 'APPROVED', 'Tin demo thường trực.'
FROM companies c
WHERE c.tax_code = '0100109106' AND c.is_demo = TRUE
  AND NOT EXISTS (SELECT 1 FROM job_postings WHERE company_id = c.id AND title = 'Backend Engineer (Spring Boot & PostgreSQL)');

INSERT INTO job_postings (company_id, occupation_id, title, location, work_mode, experience_level, salary_min, salary_max, description, requirements, benefits, application_deadline, job_status, is_demo, moderation_status, moderation_reason)
SELECT c.id, (SELECT id FROM occupations WHERE code = 'SOC-15-1255' LIMIT 1),
       'Fullstack Developer (TypeScript & Node.js)', 'Đà Nẵng', 'ONSITE', 'JUNIOR', 15000000, 25000000,
       'Phát triển tính năng đầu-cuối cho cổng quản trị dịch vụ đám mây.',
       'TypeScript, React.js, Node.js, PostgreSQL, Git.',
       'Môi trường năng động gần biển, đào tạo chuyên môn định kỳ.',
       NULL, 'OPEN', TRUE, 'APPROVED', 'Tin demo thường trực.'
FROM companies c
WHERE c.tax_code = '0109876543' AND c.is_demo = TRUE
  AND NOT EXISTS (SELECT 1 FROM job_postings WHERE company_id = c.id AND title = 'Fullstack Developer (TypeScript & Node.js)');

INSERT INTO job_postings (company_id, occupation_id, title, location, work_mode, experience_level, salary_min, salary_max, description, requirements, benefits, application_deadline, job_status, is_demo, moderation_status, moderation_reason)
SELECT c.id, (SELECT id FROM occupations WHERE code = 'SOC-15-2051' LIMIT 1),
       'Junior Data Scientist', 'Hà Nội', 'HYBRID', 'JUNIOR', 18000000, 30000000,
       'Phân tích dữ liệu hành vi khách hàng và xây dựng mô hình dự báo bằng Python.',
       'Python, SQL, Machine Learning, Giao tiếp kỹ thuật.',
       'Thưởng sáng kiến, tài khoản học tập trực tuyến miễn phí.',
       NULL, 'OPEN', TRUE, 'APPROVED', 'Tin demo thường trực.'
FROM companies c
WHERE c.tax_code = '0100109106' AND c.is_demo = TRUE
  AND NOT EXISTS (SELECT 1 FROM job_postings WHERE company_id = c.id AND title = 'Junior Data Scientist');

INSERT INTO job_postings (company_id, occupation_id, title, location, work_mode, experience_level, salary_min, salary_max, description, requirements, benefits, application_deadline, job_status, is_demo, moderation_status, moderation_reason)
SELECT c.id, (SELECT id FROM occupations WHERE code = 'SOC-15-2052' LIMIT 1),
       'Data Engineer (ETL & Python)', 'TP. Hồ Chí Minh', 'HYBRID', 'MID', 28000000, 45000000,
       'Thiết kế pipeline dữ liệu ETL quy mô lớn phục vụ báo cáo phân tích và AI.',
       'Python, SQL, PostgreSQL, Data Modeling & ETL, Docker.',
       'Thưởng dự án, team building quốc tế, bảo hiểm sức khỏe cho gia đình.',
       DATE '2027-12-31', 'OPEN', TRUE, 'APPROVED', 'Tin demo hạn dài.'
FROM companies c
WHERE c.tax_code = '0303490096' AND c.is_demo = TRUE
  AND NOT EXISTS (SELECT 1 FROM job_postings WHERE company_id = c.id AND title = 'Data Engineer (ETL & Python)');

INSERT INTO job_postings (company_id, occupation_id, title, location, work_mode, experience_level, salary_min, salary_max, description, requirements, benefits, application_deadline, job_status, is_demo, moderation_status, moderation_reason)
SELECT c.id, (SELECT id FROM occupations WHERE code = 'SOC-15-1257' LIMIT 1),
       'Platform DevOps Engineer', 'Đà Nẵng', 'REMOTE', 'SENIOR', 35000000, 58000000,
       'Tự động hóa hạ tầng Kubernetes, Terraform và CI/CD cho hệ thống đa vùng.',
       'Docker, Kubernetes, Terraform, CI/CD Pipelines, Linux Administration, AWS.',
       'Làm việc từ xa, thưởng cổ phần theo hiệu suất, khám sức khỏe định kỳ.',
       DATE '2027-12-31', 'OPEN', TRUE, 'APPROVED', 'Tin demo hạn dài.'
FROM companies c
WHERE c.tax_code = '0109876543' AND c.is_demo = TRUE
  AND NOT EXISTS (SELECT 1 FROM job_postings WHERE company_id = c.id AND title = 'Platform DevOps Engineer');

INSERT INTO job_postings (company_id, occupation_id, title, location, work_mode, experience_level, salary_min, salary_max, description, requirements, benefits, application_deadline, job_status, is_demo, moderation_status, moderation_reason)
SELECT c.id, (SELECT id FROM occupations WHERE code = 'SOC-15-1252' LIMIT 1),
       'Software Engineer Intern (Thỏa thuận)', 'TP. Hồ Chí Minh', 'ONSITE', 'FRESHER', NULL, NULL,
       'Cơ hội thực tập và làm việc trực tiếp cùng đội ngũ kỹ sư phần mềm giàu kinh nghiệm.',
       'Java hoặc TypeScript cơ bản, SQL, Git, tinh thần học hỏi.',
       'Hỗ trợ dấu mộc thực tập, mentor đồng hành, cơ hội lên chính thức.',
       DATE '2027-12-31', 'OPEN', TRUE, 'APPROVED', 'Tin demo lương thỏa thuận.'
FROM companies c
WHERE c.tax_code = '0310123401' AND c.is_demo = TRUE
  AND NOT EXISTS (SELECT 1 FROM job_postings WHERE company_id = c.id AND title = 'Software Engineer Intern (Thỏa thuận)');

-- Closed APPROVED demo posting (must never appear publicly)
INSERT INTO job_postings (company_id, occupation_id, title, location, work_mode, experience_level, salary_min, salary_max, description, requirements, benefits, application_deadline, job_status, is_demo, moderation_status, moderation_reason)
SELECT c.id, (SELECT id FROM occupations WHERE code = 'SOC-15-1254' LIMIT 1),
       'Closed Backend Position (Demo)', 'Hà Nội', 'ONSITE', 'SENIOR', 30000000, 45000000,
       'Vị trí backend đã ngừng tuyển dụng dùng để kiểm thử quy tắc hiển thị.',
       'Java, Spring Boot, PostgreSQL.',
       'Bảo hiểm sức khỏe, thưởng năm.',
       DATE '2027-12-31', 'CLOSED', TRUE, 'APPROVED', 'Tin demo đã đóng.'
FROM companies c
WHERE c.tax_code = '0100109106' AND c.is_demo = TRUE
  AND NOT EXISTS (SELECT 1 FROM job_postings WHERE company_id = c.id AND title = 'Closed Backend Position (Demo)');

-- Expired APPROVED+OPEN demo posting (must never appear publicly)
INSERT INTO job_postings (company_id, occupation_id, title, location, work_mode, experience_level, salary_min, salary_max, description, requirements, benefits, application_deadline, job_status, is_demo, moderation_status, moderation_reason)
SELECT c.id, (SELECT id FROM occupations WHERE code = 'SOC-15-1253' LIMIT 1),
       'Expired Frontend Position (Demo)', 'TP. Hồ Chí Minh', 'HYBRID', 'JUNIOR', 14000000, 22000000,
       'Vị trí frontend đã quá hạn ứng tuyển dùng để kiểm thử quy tắc hiển thị.',
       'JavaScript, React.js, Git.',
       'Phụ cấp ăn trưa, đào tạo nội bộ.',
       DATE '2025-12-31', 'OPEN', TRUE, 'APPROVED', 'Tin demo quá hạn.'
FROM companies c
WHERE c.tax_code = '0310123401' AND c.is_demo = TRUE
  AND NOT EXISTS (SELECT 1 FROM job_postings WHERE company_id = c.id AND title = 'Expired Frontend Position (Demo)');

-- 7. Seed structured job_posting_skills mappings (idempotent)
INSERT INTO job_posting_skills (job_posting_id, skill_id, is_required)
SELECT jp.id, s.id, m.is_required
FROM (VALUES
    ('Cloud DevOps Engineer', 'SK-DOCKER', TRUE),
    ('Cloud DevOps Engineer', 'SK-K8S', TRUE),
    ('Cloud DevOps Engineer', 'SK-LINUX', TRUE),
    ('Cloud DevOps Engineer', 'SK-CICD', TRUE),
    ('Cloud DevOps Engineer', 'SK-TF', FALSE),

    ('Senior Java Spring Boot Developer', 'SK-JAVA', TRUE),
    ('Senior Java Spring Boot Developer', 'SK-SPRING', TRUE),
    ('Senior Java Spring Boot Developer', 'SK-POSTGRES', TRUE),
    ('Senior Java Spring Boot Developer', 'SK-DOCKER', FALSE),

    ('Frontend React/TypeScript Engineer', 'SK-REACT', TRUE),
    ('Frontend React/TypeScript Engineer', 'SK-TS', TRUE),
    ('Frontend React/TypeScript Engineer', 'SK-GIT', TRUE),

    ('Data Analyst Intern', 'SK-SQL', TRUE),
    ('Data Analyst Intern', 'SK-PYTHON', FALSE),

    ('Java Software Developer', 'SK-JAVA', TRUE),
    ('Java Software Developer', 'SK-SPRING', TRUE),
    ('Java Software Developer', 'SK-SQL', TRUE),
    ('Java Software Developer', 'SK-GIT', TRUE),
    ('Java Software Developer', 'SK-PROB-SOLVING', FALSE),

    ('React TypeScript Frontend Engineer', 'SK-REACT', TRUE),
    ('React TypeScript Frontend Engineer', 'SK-TS', TRUE),
    ('React TypeScript Frontend Engineer', 'SK-JS', TRUE),
    ('React TypeScript Frontend Engineer', 'SK-GIT', FALSE),
    ('React TypeScript Frontend Engineer', 'SK-TEAMWORK', FALSE),

    ('Backend Engineer (Spring Boot & PostgreSQL)', 'SK-JAVA', TRUE),
    ('Backend Engineer (Spring Boot & PostgreSQL)', 'SK-SPRING', TRUE),
    ('Backend Engineer (Spring Boot & PostgreSQL)', 'SK-POSTGRES', TRUE),
    ('Backend Engineer (Spring Boot & PostgreSQL)', 'SK-SQL', TRUE),
    ('Backend Engineer (Spring Boot & PostgreSQL)', 'SK-REDIS', FALSE),
    ('Backend Engineer (Spring Boot & PostgreSQL)', 'SK-DOCKER', FALSE),

    ('Fullstack Developer (TypeScript & Node.js)', 'SK-TS', TRUE),
    ('Fullstack Developer (TypeScript & Node.js)', 'SK-REACT', TRUE),
    ('Fullstack Developer (TypeScript & Node.js)', 'SK-NODE', TRUE),
    ('Fullstack Developer (TypeScript & Node.js)', 'SK-POSTGRES', TRUE),
    ('Fullstack Developer (TypeScript & Node.js)', 'SK-GIT', FALSE),

    ('Junior Data Scientist', 'SK-PYTHON', TRUE),
    ('Junior Data Scientist', 'SK-SQL', TRUE),
    ('Junior Data Scientist', 'SK-ML', TRUE),
    ('Junior Data Scientist', 'SK-COMM', FALSE),

    ('Data Engineer (ETL & Python)', 'SK-PYTHON', TRUE),
    ('Data Engineer (ETL & Python)', 'SK-SQL', TRUE),
    ('Data Engineer (ETL & Python)', 'SK-POSTGRES', TRUE),
    ('Data Engineer (ETL & Python)', 'SK-DATA-ENG', TRUE),
    ('Data Engineer (ETL & Python)', 'SK-DOCKER', FALSE),

    ('Platform DevOps Engineer', 'SK-DOCKER', TRUE),
    ('Platform DevOps Engineer', 'SK-K8S', TRUE),
    ('Platform DevOps Engineer', 'SK-TF', TRUE),
    ('Platform DevOps Engineer', 'SK-CICD', TRUE),
    ('Platform DevOps Engineer', 'SK-LINUX', TRUE),
    ('Platform DevOps Engineer', 'SK-AWS', FALSE),

    ('Software Engineer Intern (Thỏa thuận)', 'SK-JAVA', FALSE),
    ('Software Engineer Intern (Thỏa thuận)', 'SK-TS', FALSE),
    ('Software Engineer Intern (Thỏa thuận)', 'SK-SQL', TRUE),
    ('Software Engineer Intern (Thỏa thuận)', 'SK-GIT', TRUE),

    ('Closed Backend Position (Demo)', 'SK-JAVA', TRUE),
    ('Closed Backend Position (Demo)', 'SK-SPRING', TRUE),

    ('Expired Frontend Position (Demo)', 'SK-JS', TRUE),
    ('Expired Frontend Position (Demo)', 'SK-REACT', TRUE)
) AS m(job_title, skill_code, is_required)
JOIN job_postings jp ON jp.title = m.job_title AND jp.is_demo = TRUE
JOIN skills s ON s.code = m.skill_code
ON CONFLICT (job_posting_id, skill_id) DO NOTHING;
