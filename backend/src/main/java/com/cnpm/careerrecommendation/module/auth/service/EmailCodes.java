package com.cnpm.careerrecommendation.module.auth.service;

import com.cnpm.careerrecommendation.common.exception.ApiException;
import com.cnpm.careerrecommendation.common.validation.Utf8Password;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.security.SecureRandom;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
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
    private final HttpServletRequest request;
    private final SecureRandom random = new SecureRandom();
    @Value("${app.mail.from:no-reply@careerrec.local}") String from;

    public EmailCodes(JdbcTemplate db, JavaMailSender mail, PasswordEncoder encoder, HttpServletRequest request) {
        this.request = request;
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
        send(input.email(), input.reset());
    }

    // Count every request, including unknown addresses. Never trust a client-supplied forwarding header.
    private boolean reserveSource() {
        db.update("delete from otp_source_limits where started_at < now() - interval '1 day'");
        return db.update("""
            insert into otp_source_limits as s(source_address, started_at, requests)
            values (cast(? as inet), clock_timestamp(), 1)
            on conflict(source_address) do update set
                started_at = case when s.started_at <= excluded.started_at - interval '1 minute'
                                  then excluded.started_at else s.started_at end,
                requests = case when s.started_at <= excluded.started_at - interval '1 minute'
                                then 1 else s.requests + 1 end
            where s.requests < 30 or s.started_at <= excluded.started_at - interval '1 minute'
            """, request.getRemoteAddr()) == 1;
    }

    public void send(String email, boolean reset) {
        if (!reserveSource()) {
            throw new ApiException(HttpStatus.TOO_MANY_REQUESTS, "OTP_LIMIT", "Vui lòng thử lại sau một phút.");
        }
        String code = String.valueOf(10000000 + random.nextInt(90000000));
        // The account cooldown survives consumption of the single-use code.
        int count = db.update("""
            with eligible as (
                update users set otp_sent_at=clock_timestamp()
                where lower(email)=lower(?) and verified=? and is_active
                  and (otp_sent_at is null or otp_sent_at <= clock_timestamp() - interval '60 seconds')
                returning id, otp_sent_at
            )
            insert into email_codes(user_id,digest,sent)
            select id,?,otp_sent_at from eligible
            on conflict(user_id) do update set digest=excluded.digest,sent=excluded.sent,attempts=0
            """, email, reset, encoder.encode(reset + ":" + code));
        if (count == 0) return;
        TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
            @Override public void afterCommit() {
                deliver(email, reset, code);
            }
        });
    }

    private void deliver(String email, boolean reset, String code) {
        var message = new SimpleMailMessage();
        message.setFrom(from);
        message.setTo(email);
        message.setSubject(reset ? "Đặt lại mật khẩu CareerRec" : "Xác minh CareerRec");
        message.setText("Mã của bạn là "+code+". Mã có hiệu lực 10 phút. Không chia sẻ mã này.");
        try { mail.send(message); }
        catch (MailException ex) {
            // The account is committed. The user can request another code after the cooldown.
            org.slf4j.LoggerFactory.getLogger(EmailCodes.class).warn("OTP delivery failed after commit");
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
