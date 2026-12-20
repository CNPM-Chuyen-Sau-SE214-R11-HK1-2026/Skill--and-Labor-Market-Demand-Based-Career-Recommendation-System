package com.cnpm.careerrecommendation.module.auth.service;

import com.cnpm.careerrecommendation.common.entity.User;
import com.cnpm.careerrecommendation.common.exception.ApiException;
import com.cnpm.careerrecommendation.common.repository.UserRepository;
import com.cnpm.careerrecommendation.common.security.AuthenticatedUser;
import com.cnpm.careerrecommendation.common.security.JwtTokenProvider;
import com.cnpm.careerrecommendation.module.auth.dto.*;
import java.sql.SQLException;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AuthService {
    @org.springframework.beans.factory.annotation.Autowired
    private EmailCodes codes;
    private final UserRepository users;
    private final PasswordEncoder passwords;
    private final AuthenticationManager authentication;
    private final JwtTokenProvider tokens;

    public AuthService(UserRepository users, PasswordEncoder passwords,
                       AuthenticationManager authentication, JwtTokenProvider tokens) {
        this.users = users;
        this.passwords = passwords;
        this.authentication = authentication;
        this.tokens = tokens;
    }

    @Transactional
    public RegisteredUserResponse register(RegisterRequest request) {
        if (users.existsByEmailIgnoreCase(request.email())) { throw emailConflict(); }
        User user = User.candidate(request.email(), passwords.encode(request.password()),
                request.fullName(), request.phone());
        try {
            user.requireVerification();
            users.saveAndFlush(user);
            codes.send(user.getEmail(), false);
            return RegisteredUserResponse.from(user);
        } catch (DataIntegrityViolationException ex) {
            // Enforce uniqueness even for concurrent registrations. Do not expose SQL or hash values.
            if (ex.getMostSpecificCause() instanceof SQLException sql && "23505".equals(sql.getSQLState())) {
                throw emailConflict();
            }
            throw ex;
        }
    }

    @Transactional(readOnly = true)
    public LoginResponse login(LoginRequest request) {
        authentication.authenticate(UsernamePasswordAuthenticationToken
                .unauthenticated(request.email(), request.password()));
        User user = users.findByEmailIgnoreCase(request.email())
                .filter(User::isActive).orElseThrow(() -> new BadCredentialsException("Invalid credentials"));
        if (!user.isVerified()) throw new ApiException(HttpStatus.FORBIDDEN,"VERIFY_EMAIL","Vui lòng xác minh email trước khi đăng nhập.");
        return new LoginResponse(tokens.generateToken(user), "Bearer", tokens.getExpiresInSeconds(),
                LoginResponse.LoginUser.from(user));
    }

    @Transactional(readOnly = true)
    public CurrentUserResponse currentUser(AuthenticatedUser identity) {
        if (identity == null) {
            throw new BadCredentialsException("Yêu cầu token Bearer hợp lệ");
        }
        return users.findById(identity.userId()).filter(User::isActive)
                .map(CurrentUserResponse::from)
                .orElseThrow(() -> new BadCredentialsException("Invalid user"));
    }

    @Transactional
    public void changePassword(AuthenticatedUser identity, ChangePasswordRequest request) {
        if (identity == null) {
            throw new BadCredentialsException("Yêu cầu token Bearer hợp lệ");
        }
        User user = users.findById(identity.userId()).filter(User::isActive)
                .orElseThrow(() -> new BadCredentialsException("Invalid user"));
        if (!passwords.matches(request.currentPassword(), user.getPasswordHash())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_CURRENT_PASSWORD",
                    "Mật khẩu hiện tại không đúng.");
        }
        if (request.currentPassword().equals(request.newPassword())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "PASSWORD_UNCHANGED",
                    "Mật khẩu mới phải khác mật khẩu hiện tại.");
        }
        user.changePassword(passwords.encode(request.newPassword()));
        users.save(user);
    }

    private ApiException emailConflict() {
        return new ApiException(HttpStatus.CONFLICT, "EMAIL_ALREADY_EXISTS", "Email đã được đăng ký");
    }
}
