package com.cnpm.careerrecommendation.module.profile.service;

import com.cnpm.careerrecommendation.common.entity.Skill;
import com.cnpm.careerrecommendation.common.entity.User;
import com.cnpm.careerrecommendation.common.exception.ApiException;
import com.cnpm.careerrecommendation.common.repository.SkillRepository;
import com.cnpm.careerrecommendation.entity.UserSkill;
import com.cnpm.careerrecommendation.module.profile.dto.CvConfirmRequest;
import com.cnpm.careerrecommendation.module.profile.dto.CvConfirmResponse;
import com.cnpm.careerrecommendation.module.profile.dto.CvExtractionResponse;
import com.cnpm.careerrecommendation.module.profile.dto.CvExtractionResponse.ExtractedSkillSuggestion;
import com.cnpm.careerrecommendation.module.profile.dto.SkillResponse;
import com.cnpm.careerrecommendation.repository.UserSkillRepository;
import jakarta.persistence.EntityManager;
import jakarta.persistence.LockModeType;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Objects;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;
import org.apache.pdfbox.Loader;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.text.PDFTextStripper;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

@Service
public class CvExtractionService {

    public static final long MAX_FILE_SIZE_BYTES = 5L * 1024L * 1024L;
    private static final int MAX_EXTRACTED_CHARS = 100_000;
    private static final int MAX_DOCX_XML_BYTES = 2 * 1024 * 1024;
    private static final int MAX_ZIP_ENTRIES = 200;
    private static final int MAX_PDF_PAGES = 15;
    private static final String PRIVACY_NOTICE =
            "Nội dung CV chỉ được phân tích tạm thời trong bộ nhớ để gợi ý kỹ năng và không được lưu trữ trên máy chủ. "
                    + "Không có kỹ năng nào được ghi vào hồ sơ cho đến khi bạn xác nhận.";
    private static final Pattern XML_TAG_PATTERN = Pattern.compile("<[^>]+>");
    private static final Pattern MULTI_SPACE = Pattern.compile("\\s+");
    private static final List<String> KNOWN_EXTRA_KEYWORDS = List.of(
            "GraphQL", "gRPC", "Terraform", "Ansible", "Jenkins", "GitLab CI", "GitHub Actions",
            "Vue.js", "Next.js", "NestJS", "FastAPI", "Django", "Flask", "Tailwind CSS",
            "MongoDB", "Redis", "Kafka", "RabbitMQ", "Elasticsearch", "Tableau", "Power BI",
            "Figma", "Jira", "Scrum", "Kanban", "OAuth2", "JWT", "Microservices");

    private final SkillRepository skillRepository;
    private final UserSkillRepository userSkillRepository;
    private final EntityManager entityManager;

    public CvExtractionService(SkillRepository skillRepository,
                               UserSkillRepository userSkillRepository,
                               EntityManager entityManager) {
        this.skillRepository = skillRepository;
        this.userSkillRepository = userSkillRepository;
        this.entityManager = entityManager;
    }

    @Transactional(readOnly = true)
    public CvExtractionResponse extractFromFile(Long userId, MultipartFile file) {
        if (file == null || file.isEmpty()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_CV_FILE", "Vui lòng chọn tệp CV để trích xuất.");
        }
        if (file.getSize() > MAX_FILE_SIZE_BYTES) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "CV_FILE_TOO_LARGE",
                    "Tệp CV vượt quá giới hạn 5 MB.");
        }
        String fileName = file.getOriginalFilename() == null ? "cv" : file.getOriginalFilename().trim();
        String lowerName = fileName.toLowerCase(Locale.ROOT);
        String text;
        try {
            byte[] bytes = file.getBytes();
            if (lowerName.endsWith(".txt")) {
                text = new String(bytes, StandardCharsets.UTF_8);
            } else if (lowerName.endsWith(".docx")) {
                text = extractDocxText(bytes);
            } else if (lowerName.endsWith(".pdf")) {
                text = extractPdfText(bytes);
            } else {
                throw new ApiException(HttpStatus.BAD_REQUEST, "UNSUPPORTED_CV_FORMAT",
                        "Định dạng chưa được hỗ trợ. Vui lòng dùng tệp .pdf, .docx hoặc .txt.");
            }
        } catch (ApiException ex) {
            throw ex;
        } catch (IOException | RuntimeException ex) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "CV_PARSE_ERROR",
                    "Không thể đọc nội dung tệp CV. Vui lòng kiểm tra lại tệp hoặc dán nội dung văn bản.");
        }
        return matchSkills(userId, "FILE", fileName, text);
    }

    @Transactional(readOnly = true)
    public CvExtractionResponse extractFromText(Long userId, String text) {
        if (text == null || text.isBlank()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "EMPTY_CV_TEXT", "Nội dung CV không được để trống.");
        }
        return matchSkills(userId, "TEXT", null, text);
    }

    @Transactional
    public CvConfirmResponse confirmSkills(Long userId, CvConfirmRequest request) {
        if (request == null || request.skills() == null || request.skills().isEmpty()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_CONFIRM_REQUEST",
                    "Vui lòng chọn ít nhất một kỹ năng để lưu.");
        }
        User owner = entityManager.find(User.class, userId, LockModeType.PESSIMISTIC_WRITE);
        if (owner == null) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, null, "Tài khoản không còn tồn tại.");
        }

        int added = 0;
        int updated = 0;
        int skipped = 0;
        Set<Long> seenSkillIds = new HashSet<>();

        for (CvConfirmRequest.ConfirmedSkillItem item : request.skills()) {
            if (!seenSkillIds.add(item.skillId())) {
                skipped++;
                continue;
            }
            Skill skill = skillRepository.findById(item.skillId())
                    .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "SKILL_NOT_FOUND",
                            "Không tìm thấy kỹ năng ID " + item.skillId() + " trong danh mục chuẩn."));
            BigDecimal years = Objects.requireNonNullElse(item.yearsExperience(), BigDecimal.ZERO);
            var existing = userSkillRepository.findByUserIdAndSkillId(userId, skill.getId());
            if (existing.isPresent()) {
                UserSkill userSkill = existing.get();
                userSkill.setProficiencyLevel(item.proficiencyLevel());
                userSkill.setYearsOfExperience(years);
                userSkillRepository.saveAndFlush(userSkill);
                updated++;
            } else {
                userSkillRepository.saveAndFlush(new UserSkill(owner, skill, item.proficiencyLevel(), years));
                added++;
            }
        }

        List<SkillResponse> currentSkills = userSkillRepository.findByUserId(userId).stream()
                .map(us -> {
                    Skill s = us.getSkill();
                    String category = s.getCategory() == null ? null : s.getCategory().getName();
                    return new SkillResponse(s.getId(), s.getCode(), s.getName(), category,
                            us.getProficiencyLevel(), us.getYearsOfExperience(), us.getVerified());
                })
                .toList();

        return new CvConfirmResponse(added, updated, skipped, currentSkills);
    }

    private CvExtractionResponse matchSkills(Long userId, String sourceType, String fileName, String rawText) {
        String text = rawText == null ? "" : rawText.trim();
        if (text.length() > MAX_EXTRACTED_CHARS) {
            text = text.substring(0, MAX_EXTRACTED_CHARS);
        }
        if (text.isBlank()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "EMPTY_CV_CONTENT",
                    "Không tìm thấy nội dung văn bản trong CV.");
        }

        List<Skill> taxonomy = skillRepository.findAll();
        Set<Long> existingSkillIds = new HashSet<>();
        for (UserSkill us : userSkillRepository.findByUserId(userId)) {
            existingSkillIds.add(us.getSkill().getId());
        }

        List<ExtractedSkillSuggestion> matched = new ArrayList<>();
        Set<String> matchedNamesLower = new HashSet<>();

        for (Skill skill : taxonomy) {
            String found = findTermMatch(text, skill.getName());
            if (found != null) {
                String categoryName = skill.getCategory() == null ? null : skill.getCategory().getName();
                matched.add(new ExtractedSkillSuggestion(
                        skill.getId(),
                        skill.getCode(),
                        skill.getName(),
                        categoryName,
                        found,
                        existingSkillIds.contains(skill.getId()),
                        UserSkill.LEVEL_INTERMEDIATE));
                matchedNamesLower.add(skill.getName().toLowerCase(Locale.ROOT));
            }
        }

        Set<String> unmatched = new LinkedHashSet<>();
        for (String candidate : KNOWN_EXTRA_KEYWORDS) {
            if (!matchedNamesLower.contains(candidate.toLowerCase(Locale.ROOT))
                    && findTermMatch(text, candidate) != null) {
                unmatched.add(candidate);
            }
        }

        return new CvExtractionResponse(
                sourceType,
                fileName,
                text.length(),
                matched,
                new ArrayList<>(unmatched),
                PRIVACY_NOTICE);
    }

    private String findTermMatch(String text, String term) {
        if (term == null || term.isBlank()) {
            return null;
        }
        String trimmed = term.trim();
        String patternStr = "(?<![\\p{L}\\p{N}_])" + Pattern.quote(trimmed) + "(?![\\p{L}\\p{N}_])";
        Matcher matcher = Pattern.compile(patternStr, Pattern.CASE_INSENSITIVE | Pattern.UNICODE_CASE).matcher(text);
        return matcher.find() ? matcher.group() : null;
    }

    private String extractPdfText(byte[] bytes) throws IOException {
        try (PDDocument doc = Loader.loadPDF(bytes)) {
            PDFTextStripper stripper = new PDFTextStripper();
            stripper.setStartPage(1);
            stripper.setEndPage(Math.min(Math.max(doc.getNumberOfPages(), 1), MAX_PDF_PAGES));
            return stripper.getText(doc);
        }
    }

    private String extractDocxText(byte[] bytes) throws IOException {
        byte[] xmlBytes = null;
        try (ZipInputStream zis = new ZipInputStream(new ByteArrayInputStream(bytes))) {
            ZipEntry entry;
            int entryCount = 0;
            while ((entry = zis.getNextEntry()) != null) {
                if (++entryCount > MAX_ZIP_ENTRIES) {
                    throw new ApiException(HttpStatus.BAD_REQUEST, "CV_PARSE_ERROR",
                            "Tệp DOCX chứa quá nhiều thành phần, vượt quá giới hạn xử lý an toàn.");
                }
                if ("word/document.xml".equals(entry.getName())) {
                    xmlBytes = readBounded(zis, MAX_DOCX_XML_BYTES);
                    break;
                }
            }
        }
        if (xmlBytes == null || xmlBytes.length == 0) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "CV_PARSE_ERROR",
                    "Tệp DOCX không hợp lệ hoặc không có nội dung văn bản.");
        }
        String withNewlines = new String(xmlBytes, StandardCharsets.UTF_8)
                .replace("</w:p>", "\n")
                .replace("</w:tr>", "\n")
                .replace("<w:tab/>", " ");
        String stripped = XML_TAG_PATTERN.matcher(withNewlines).replaceAll(" ");
        stripped = stripped.replace("&amp;", "&").replace("&lt;", "<").replace("&gt;", ">");
        return MULTI_SPACE.matcher(stripped).replaceAll(" ").trim();
    }

    private byte[] readBounded(ZipInputStream zis, int maxBytes) throws IOException {
        java.io.ByteArrayOutputStream out = new java.io.ByteArrayOutputStream();
        byte[] buffer = new byte[8192];
        int total = 0;
        int read;
        while ((read = zis.read(buffer)) != -1) {
            total += read;
            if (total > maxBytes) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "CV_PARSE_ERROR",
                        "Nội dung giải nén của tệp DOCX vượt quá giới hạn an toàn 2 MB.");
            }
            out.write(buffer, 0, read);
        }
        return out.toByteArray();
    }
}
