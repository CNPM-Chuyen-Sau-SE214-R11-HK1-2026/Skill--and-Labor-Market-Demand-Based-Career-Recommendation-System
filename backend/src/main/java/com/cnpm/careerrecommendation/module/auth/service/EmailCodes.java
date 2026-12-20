package com.cnpm.careerrecommendation.module.auth.service;

import com.cnpm.careerrecommendation.common.exception.ApiException;
import com.cnpm.careerrecommendation.common.validation.Utf8Password;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.security.SecureRandom;
import java.util.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.mail.*;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.beans.factory.annotation.Value;

@RestController
@RequestMapping("/api/v1/auth")
public class EmailCodes {
    private final JdbcTemplate db;
    private final JavaMailSender mail;
    private final PasswordEncoder encoder;
    private final SecureRandom random = new SecureRandom();
    @Value("${app.mail.from:no-reply@careerrec.local}") String from;

    public EmailCodes(JdbcTemplate db, JavaMailSender mail, PasswordEncoder encoder) {
        this.db=db;
        this.mail=mail;
        this.encoder=encoder;
    }

    public record Request(@Email @NotBlank @Size(max=100) String email, boolean reset) {}
    public record Confirmation(@Email @NotBlank String email, boolean reset,
            @Pattern(regexp="[0-9]{8}") @NotNull String code,
            @Size(min=8,max=64) @Utf8Password String password) {}

    @PostMapping("/code")
    @Transactional
    public void request(@Valid @RequestBody Request input) {
        try {
            send(input.email(), input.reset());
        } catch (ApiException unavailable) {
            // Preserve the previous code and return the same response as an unknown address.
            org.springframework.transaction.interceptor.TransactionAspectSupport
                    .currentTransactionStatus().setRollbackOnly();
            org.slf4j.LoggerFactory.getLogger(EmailCodes.class).warn("Email code delivery unavailable");
        }
    }

    public void send(String email, boolean reset) {
        String code = String.valueOf(10000000 + random.nextInt(90000000));
        int count = db.update("""
            insert into email_codes(user_id,digest)
            select id,? from users where lower(email)=lower(?) and verified=? and is_active
            on conflict(user_id) do update set digest=excluded.digest,sent=now(),attempts=0
            where email_codes.sent < now()-interval '60 seconds'
            """,encoder.encode(reset + ":" + code),email,reset);
        if (count==0) return;
        var message = new SimpleMailMessage();
        message.setFrom(from);
        message.setTo(email);
        message.setSubject(reset ? "Đặt lại mật khẩu CareerRec" : "Xác minh CareerRec");
        message.setText("Mã của bạn là "+code+". Mã có hiệu lực 10 phút. Không chia sẻ mã này.");
        try { mail.send(message); }
        catch (MailException ex) {
            throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE,"MAIL_FAILED","Không gửi được email. Vui lòng thử lại sau.");
        }
    }

    @PostMapping("/confirm")
    @Transactional(noRollbackFor=ApiException.class)
    public void confirm(@Valid @RequestBody Confirmation input) {
        if (input.reset() && (input.password()==null || input.password().isBlank())) throw invalid();
        var rows=db.queryForList("""
            select u.id,c.digest from users u join email_codes c on u.id=c.user_id
            where lower(u.email)=lower(?) and u.verified=? and u.is_active
            and c.sent > now()-interval '10 minutes' and c.attempts<5 for update
            """,input.email(),input.reset());
        if (rows.isEmpty()) throw invalid();
        var row=rows.get(0);
        Object id=row.get("id");
        if (!encoder.matches(input.reset() + ":" + input.code(),(String)row.get("digest"))) {
            db.update("update email_codes set attempts=attempts+1 where user_id=?",id);
            throw invalid();
        }
        if(input.reset()) db.update("update users set password_hash=?, session_version=session_version+1,updated_at=now() where id=?",encoder.encode(input.password()),id);
        else db.update("update users set verified=true,updated_at=now() where id=?",id);
        db.update("delete from email_codes where user_id=?",id);
    }

    private ApiException invalid() {
        return new ApiException(HttpStatus.BAD_REQUEST,"INVALID_CODE","Mã không đúng hoặc đã hết hạn.");
    }
}
