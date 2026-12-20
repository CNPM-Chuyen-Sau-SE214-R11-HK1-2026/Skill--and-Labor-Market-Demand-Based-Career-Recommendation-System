package com.cnpm.careerrecommendation.module.profile.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;

import com.cnpm.careerrecommendation.common.entity.Skill;
import com.cnpm.careerrecommendation.common.entity.User;
import com.cnpm.careerrecommendation.common.exception.ApiException;
import com.cnpm.careerrecommendation.common.repository.SkillRepository;
import com.cnpm.careerrecommendation.entity.UserSkill;
import com.cnpm.careerrecommendation.module.profile.dto.CvConfirmRequest;
import com.cnpm.careerrecommendation.module.profile.dto.CvConfirmRequest.ConfirmedSkillItem;
import com.cnpm.careerrecommendation.repository.UserSkillRepository;
import jakarta.persistence.EntityManager;
import jakarta.persistence.LockModeType;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.mock.web.MockMultipartFile;

@ExtendWith(MockitoExtension.class)
class CvExtractionServiceTest {

    @Mock
    private SkillRepository skillRepository;

    @Mock
    private UserSkillRepository userSkillRepository;

    @Mock
    private EntityManager entityManager;

    @InjectMocks
    private CvExtractionService service;

    @Test
    void extractFromTextMatchesTaxonomyWithWordBoundaries() {
        Skill java = new Skill();
        java.setId(1L);
        java.setCode("JAVA");
        java.setName("Java");

        Skill go = new Skill();
        go.setId(2L);
        go.setCode("GO");
        go.setName("Go");

        when(skillRepository.findAll()).thenReturn(List.of(java, go));
        when(userSkillRepository.findByUserId(5L)).thenReturn(List.of());

        var res = service.extractFromText(5L, "Worked at Google using Java and GraphQL.");
        assertEquals(1, res.matchedSkills().size());
        assertEquals("Java", res.matchedSkills().get(0).skillName());
        assertFalse(res.matchedSkills().get(0).alreadyAdded());
        assertTrue(res.unmatchedTerms().contains("GraphQL"));
    }

    @Test
    void extractFromTxtFileWorksInMemory() {
        Skill sql = new Skill();
        sql.setId(3L);
        sql.setCode("SQL");
        sql.setName("SQL");
        when(skillRepository.findAll()).thenReturn(List.of(sql));
        when(userSkillRepository.findByUserId(5L)).thenReturn(List.of());

        MockMultipartFile file = new MockMultipartFile(
                "file", "cv.txt", "text/plain",
                "Experience with SQL and PostgreSQL".getBytes(StandardCharsets.UTF_8));
        var res = service.extractFromFile(5L, file);
        assertEquals("FILE", res.sourceType());
        assertEquals(1, res.matchedSkills().size());
    }

    @Test
    void extractFromDocxFileWorksInMemory() throws Exception {
        Skill java = new Skill();
        java.setId(4L);
        java.setCode("JAVA");
        java.setName("Java");
        when(skillRepository.findAll()).thenReturn(List.of(java));
        when(userSkillRepository.findByUserId(5L)).thenReturn(List.of());

        java.io.ByteArrayOutputStream baos = new java.io.ByteArrayOutputStream();
        try (java.util.zip.ZipOutputStream zos = new java.util.zip.ZipOutputStream(baos)) {
            zos.putNextEntry(new java.util.zip.ZipEntry("word/document.xml"));
            String xml = "<w:document><w:body><w:p><w:r><w:t>Skills: Java &amp; Spring</w:t></w:r></w:p></w:body></w:document>";
            zos.write(xml.getBytes(StandardCharsets.UTF_8));
            zos.closeEntry();
        }
        MockMultipartFile file = new MockMultipartFile(
                "file", "cv.docx",
                "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
                baos.toByteArray());
        var res = service.extractFromFile(5L, file);
        assertEquals("FILE", res.sourceType());
        assertEquals(1, res.matchedSkills().size());
        assertEquals("Java", res.matchedSkills().get(0).skillName());
    }

    @Test
    void extractRejectsBlankTextAndOversizedDocxXml() throws Exception {
        assertThrows(ApiException.class, () -> service.extractFromText(5L, "   "));

        java.io.ByteArrayOutputStream baos = new java.io.ByteArrayOutputStream();
        try (java.util.zip.ZipOutputStream zos = new java.util.zip.ZipOutputStream(baos)) {
            zos.putNextEntry(new java.util.zip.ZipEntry("word/document.xml"));
            byte[] huge = new byte[(2 * 1024 * 1024) + 1024];
            java.util.Arrays.fill(huge, (byte) 'a');
            zos.write(huge);
            zos.closeEntry();
        }
        MockMultipartFile oversized = new MockMultipartFile(
                "file", "bomb.docx",
                "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
                baos.toByteArray());
        assertThrows(ApiException.class, () -> service.extractFromFile(5L, oversized));
    }

    @Test
    void extractRejectsUnsupportedFileExtension() {
        MockMultipartFile file = new MockMultipartFile(
                "file", "cv.exe", "application/octet-stream", "abc".getBytes(StandardCharsets.UTF_8));
        assertThrows(ApiException.class, () -> service.extractFromFile(5L, file));
    }

    @Test
    void confirmSkillsSavesOnlyConfirmedItems() {
        User owner = new User();
        Skill java = new Skill();
        java.setId(1L);
        java.setCode("JAVA");
        java.setName("Java");

        when(entityManager.find(User.class, 5L, LockModeType.PESSIMISTIC_WRITE)).thenReturn(owner);
        when(skillRepository.findById(1L)).thenReturn(Optional.of(java));
        when(userSkillRepository.findByUserIdAndSkillId(5L, 1L)).thenReturn(Optional.empty());
        when(userSkillRepository.saveAndFlush(any(UserSkill.class))).thenAnswer(inv -> inv.getArgument(0));
        when(userSkillRepository.findByUserId(5L)).thenReturn(List.of(new UserSkill(owner, java, "ADVANCED", BigDecimal.valueOf(3))));

        var res = service.confirmSkills(5L, new CvConfirmRequest(List.of(
                new ConfirmedSkillItem(1L, "ADVANCED", BigDecimal.valueOf(3)),
                new ConfirmedSkillItem(1L, "ADVANCED", BigDecimal.valueOf(3)))));
        assertEquals(1, res.addedCount());
        assertEquals(1, res.skippedCount());
    }
}
