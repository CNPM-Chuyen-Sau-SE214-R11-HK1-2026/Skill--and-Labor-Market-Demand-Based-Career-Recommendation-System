-- =============================================================================
-- Migration: V11__uc_profile_experience_and_moderation.sql
-- Description: Schema additions for UC-07 (education/experience/certifications/
--              projects/achievements), UC-11 (career goal & recommendation
--              priority), and UC-28 (company & job posting moderation queue).
-- Note: UC-09 (CV file storage/management) is intentionally excluded.
--       Versioned as V11 to avoid conflicting with PR #38 (V8-V10).
-- =============================================================================

-- 1. UC-07: Candidate profile detailed entries
CREATE TABLE IF NOT EXISTS candidate_profile_entries (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    entry_type VARCHAR(30) NOT NULL CHECK (entry_type IN ('EDUCATION', 'CERTIFICATION', 'EXPERIENCE', 'PROJECT', 'ACHIEVEMENT')),
    title VARCHAR(200) NOT NULL,
    organization VARCHAR(200),
    location VARCHAR(150),
    start_date DATE,
    end_date DATE,
    is_current BOOLEAN NOT NULL DEFAULT FALSE,
    description TEXT,
    credential_url VARCHAR(500),
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_profile_entries_date_range CHECK (end_date IS NULL OR start_date IS NULL OR end_date >= start_date)
);

CREATE INDEX IF NOT EXISTS idx_profile_entries_user_type ON candidate_profile_entries(user_id, entry_type);

-- 2. UC-11: Career preferences & recommendation priority
ALTER TABLE candidate_profiles
    ADD COLUMN IF NOT EXISTS career_goal TEXT,
    ADD COLUMN IF NOT EXISTS recommendation_priority VARCHAR(30) NOT NULL DEFAULT 'BALANCED'
        CHECK (recommendation_priority IN ('SKILL_MATCH', 'MARKET_DEMAND', 'SALARY', 'BALANCED'));

-- 3. UC-28: Companies moderation table
CREATE TABLE IF NOT EXISTS companies (
    id BIGSERIAL PRIMARY KEY,
    name VARCHAR(200) NOT NULL,
    tax_code VARCHAR(50),
    website VARCHAR(300),
    industry VARCHAR(120),
    location VARCHAR(150),
    description TEXT,
    contact_email VARCHAR(150),
    is_demo BOOLEAN NOT NULL DEFAULT FALSE,
    moderation_status VARCHAR(24) NOT NULL DEFAULT 'PENDING'
        CHECK (moderation_status IN ('PENDING', 'APPROVED', 'NEEDS_CHANGES', 'REJECTED', 'HIDDEN')),
    moderation_reason VARCHAR(500),
    moderated_by_id BIGINT REFERENCES users(id) ON DELETE SET NULL,
    moderated_by_label VARCHAR(150),
    moderated_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_companies_moderation_status ON companies(moderation_status, created_at DESC);

-- 4. UC-28: Job postings moderation table
CREATE TABLE IF NOT EXISTS job_postings (
    id BIGSERIAL PRIMARY KEY,
    company_id BIGINT NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
    title VARCHAR(200) NOT NULL,
    location VARCHAR(150),
    work_mode VARCHAR(30) NOT NULL DEFAULT 'HYBRID'
        CHECK (work_mode IN ('REMOTE', 'HYBRID', 'ONSITE')),
    salary_min NUMERIC(12,2),
    salary_max NUMERIC(12,2),
    description TEXT,
    requirements TEXT,
    is_demo BOOLEAN NOT NULL DEFAULT FALSE,
    moderation_status VARCHAR(24) NOT NULL DEFAULT 'PENDING'
        CHECK (moderation_status IN ('PENDING', 'APPROVED', 'NEEDS_CHANGES', 'REJECTED', 'HIDDEN')),
    moderation_reason VARCHAR(500),
    moderated_by_id BIGINT REFERENCES users(id) ON DELETE SET NULL,
    moderated_by_label VARCHAR(150),
    moderated_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_job_postings_salary_range CHECK (salary_max IS NULL OR salary_min IS NULL OR salary_max >= salary_min)
);

CREATE INDEX IF NOT EXISTS idx_job_postings_moderation_status ON job_postings(moderation_status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_job_postings_company_id ON job_postings(company_id);

-- 5. Seed initial DEMO moderation queue items (idempotent via NOT EXISTS; marked is_demo = TRUE)
INSERT INTO companies (name, tax_code, website, industry, location, description, contact_email, is_demo, moderation_status, moderation_reason)
SELECT 'FPT Software Innovation Lab', '0101248141', 'https://fptsoftware.com', 'Information Technology', 'TP. Hồ Chí Minh',
       'Trung tâm nghiên cứu và phát triển phần mềm, AI và Cloud cho thị trường quốc tế.', 'hr@fpt-lab.example.com', TRUE, 'PENDING', NULL
WHERE NOT EXISTS (SELECT 1 FROM companies WHERE tax_code = '0101248141');

INSERT INTO companies (name, tax_code, website, industry, location, description, contact_email, is_demo, moderation_status, moderation_reason)
SELECT 'VNG Cloud Solutions', '0303490096', 'https://vngcloud.vn', 'Cloud & Infrastructure', 'TP. Hồ Chí Minh',
       'Nhà cung cấp hạ tầng điện toán đám mây và dịch vụ DevOps cho doanh nghiệp Việt Nam.', 'talent@vngcloud.example.com', TRUE, 'APPROVED', 'Hồ sơ doanh nghiệp đầy đủ và hợp lệ.'
WHERE NOT EXISTS (SELECT 1 FROM companies WHERE tax_code = '0303490096');

INSERT INTO companies (name, tax_code, website, industry, location, description, contact_email, is_demo, moderation_status, moderation_reason)
SELECT 'DataSphere Analytics JSC', '0316549870', NULL, 'Data & AI', 'Hà Nội',
       'Công ty tư vấn phân tích dữ liệu và hệ thống BI cho ngành tài chính - bán lẻ.', 'contact@datasphere.example.com', TRUE, 'NEEDS_CHANGES', 'Vui lòng bổ sung website chính thức và giấy phép kinh doanh.'
WHERE NOT EXISTS (SELECT 1 FROM companies WHERE tax_code = '0316549870');

INSERT INTO job_postings (company_id, title, location, work_mode, salary_min, salary_max, description, requirements, is_demo, moderation_status, moderation_reason)
SELECT c.id, 'Senior Java Spring Boot Developer', 'TP. Hồ Chí Minh', 'HYBRID', 35000000, 55000000,
       'Phát triển hệ thống microservice REST API với Java 17, Spring Boot và PostgreSQL.',
       'Java 17, Spring Boot, PostgreSQL, Docker, REST API, kinh nghiệm tối thiểu 3 năm.', TRUE, 'PENDING', NULL
FROM companies c
WHERE c.tax_code = '0101248141'
  AND NOT EXISTS (SELECT 1 FROM job_postings WHERE title = 'Senior Java Spring Boot Developer' AND company_id = c.id);

INSERT INTO job_postings (company_id, title, location, work_mode, salary_min, salary_max, description, requirements, is_demo, moderation_status, moderation_reason)
SELECT c.id, 'Frontend React/TypeScript Engineer', 'TP. Hồ Chí Minh', 'REMOTE', 22000000, 38000000,
       'Xây dựng dashboard phân tích dữ liệu và giao diện responsive bằng React, TypeScript.',
       'React, TypeScript, CSS Modules, REST API, kiểm thử tự động.', TRUE, 'PENDING', NULL
FROM companies c
WHERE c.tax_code = '0303490096'
  AND NOT EXISTS (SELECT 1 FROM job_postings WHERE title = 'Frontend React/TypeScript Engineer' AND company_id = c.id);

INSERT INTO job_postings (company_id, title, location, work_mode, salary_min, salary_max, description, requirements, is_demo, moderation_status, moderation_reason)
SELECT c.id, 'Cloud DevOps Engineer', 'TP. Hồ Chí Minh', 'HYBRID', 30000000, 48000000,
       'Vận hành hạ tầng Kubernetes, CI/CD và giám sát hệ thống cloud hiệu năng cao.',
       'Docker, Kubernetes, Linux, CI/CD, Terraform.', TRUE, 'APPROVED', 'Nội dung rõ ràng, doanh nghiệp đã được duyệt.'
FROM companies c
WHERE c.tax_code = '0303490096'
  AND NOT EXISTS (SELECT 1 FROM job_postings WHERE title = 'Cloud DevOps Engineer' AND company_id = c.id);

INSERT INTO job_postings (company_id, title, location, work_mode, salary_min, salary_max, description, requirements, is_demo, moderation_status, moderation_reason)
SELECT c.id, 'Data Analyst Intern', 'Hà Nội', 'ONSITE', 5000000, 8000000,
       'Hỗ trợ xử lý dữ liệu và xây dựng báo cáo trực quan hóa cho khách hàng.',
       'SQL, Excel, Python cơ bản.', TRUE, 'NEEDS_CHANGES', 'Cần bổ sung yêu cầu cụ thể và thông tin thời gian thực tập.'
FROM companies c
WHERE c.tax_code = '0316549870'
  AND NOT EXISTS (SELECT 1 FROM job_postings WHERE title = 'Data Analyst Intern' AND company_id = c.id);
