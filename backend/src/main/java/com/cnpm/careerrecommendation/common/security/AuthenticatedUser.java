package com.cnpm.careerrecommendation.common.security;

import com.cnpm.careerrecommendation.common.entity.Role;
import java.security.Principal;

/** Identity for downstream modules; userId must come from this authenticated principal. */
public record AuthenticatedUser(Long userId, String email, Role role, int version) implements Principal {
    public AuthenticatedUser(Long id, String email, Role role) { this(id,email,role,0); }
    @Override
    public String getName() { return email; }
}
