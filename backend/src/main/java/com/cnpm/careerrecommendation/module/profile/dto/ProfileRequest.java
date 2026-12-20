package com.cnpm.careerrecommendation.module.profile.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.PositiveOrZero;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.util.List;

public record ProfileRequest(
        @Size(max = 255, message = "Tiêu đề nghề nghiệp không được vượt quá 255 ký tự.")
        String headline,
        @PositiveOrZero(message = "Số năm kinh nghiệm phải lớn hơn hoặc bằng 0.")
        @Digits(integer = 3, fraction = 1, message = "Số năm kinh nghiệm tối đa 3 chữ số nguyên và 1 chữ số thập phân.")
        BigDecimal yearsOfExperience,
        @PositiveOrZero(message = "Mức lương tối thiểu phải lớn hơn hoặc bằng 0.")
        @Digits(integer = 10, fraction = 2, message = "Mức lương tối thiểu tối đa 10 chữ số nguyên và 2 chữ số thập phân.")
        BigDecimal expectedSalaryMin,
        @PositiveOrZero(message = "Mức lương tối đa phải lớn hơn hoặc bằng 0.")
        @Digits(integer = 10, fraction = 2, message = "Mức lương tối đa tối đa 10 chữ số nguyên và 2 chữ số thập phân.")
        BigDecimal expectedSalaryMax,
        @Pattern(regexp = "VND|USD", message = "Đơn vị tiền tệ phải là VND hoặc USD.")
        String salaryCurrency,
        @Pattern(regexp = "MONTH|YEAR", message = "Kỳ lương phải là MONTH hoặc YEAR.")
        String salaryPeriod,
        @Size(max = 100, message = "Địa điểm làm việc ưu tiên không được vượt quá 100 ký tự.")
        String preferredLocation,
        @Size(max = 10, message = "Mã tỉnh/thành phố không được vượt quá 10 ký tự.")
        String preferredProvinceCode,
        @Size(max = 20, message = "Chỉ được chọn tối đa 20 phường/xã.")
        List<@NotNull(message = "Thông tin phường/xã không được để trống.") @Valid PreferredWardDto> preferredWards,
        @Pattern(regexp = "REMOTE|HYBRID|ONSITE", message = "Hình thức làm việc không hợp lệ.")
        String workMode,
        @Size(max = 100, message = "Ngành nghề mục tiêu không được vượt quá 100 ký tự.")
        String targetIndustry,
        @Size(max = 10, message = "Chỉ được chọn tối đa 10 nghề mục tiêu.")
        List<@NotNull(message = "Mã nghề mục tiêu không được để trống.")
                @Positive(message = "Mã nghề mục tiêu phải là số nguyên dương.") Long> targetOccupationIds,
        @Size(max = 1000, message = "Mục tiêu nghề nghiệp không được vượt quá 1000 ký tự.")
        String careerGoal,
        @Pattern(regexp = "SKILL_MATCH|MARKET_DEMAND|SALARY|BALANCED", message = "Ưu tiên gợi ý không hợp lệ.")
        String recommendationPriority) {

    public ProfileRequest(String headline, BigDecimal yearsOfExperience,
                          BigDecimal expectedSalaryMin, BigDecimal expectedSalaryMax,
                          String salaryCurrency, String salaryPeriod,
                          String preferredLocation, String preferredProvinceCode,
                          List<PreferredWardDto> preferredWards, String workMode,
                          String targetIndustry, List<Long> targetOccupationIds) {
        this(headline, yearsOfExperience, expectedSalaryMin, expectedSalaryMax, salaryCurrency, salaryPeriod,
                preferredLocation, preferredProvinceCode, preferredWards, workMode, targetIndustry,
                targetOccupationIds, null, null);
    }

    public ProfileRequest(String headline, BigDecimal yearsOfExperience,
                          BigDecimal expectedSalaryMin, BigDecimal expectedSalaryMax,
                          String preferredLocation, String workMode, String targetIndustry) {
        this(headline, yearsOfExperience, expectedSalaryMin, expectedSalaryMax, null, null,
                preferredLocation, null, null, workMode, targetIndustry, null, null, null);
    }
}
