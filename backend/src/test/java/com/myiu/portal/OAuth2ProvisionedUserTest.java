package com.myiu.portal;

import com.myiu.portal.entity.LoginSession;
import com.myiu.portal.entity.User;
import com.myiu.portal.repository.UserRepository;
import com.myiu.portal.security.JwtService;
import com.myiu.portal.security.OAuth2SuccessHandler;
import com.myiu.portal.security.UserDetailsServiceImpl;
import com.myiu.portal.service.SessionService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.security.core.Authentication;
import org.springframework.security.oauth2.core.user.OAuth2User;
import org.springframework.test.util.ReflectionTestUtils;

import java.util.Optional;
import java.util.Set;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class OAuth2ProvisionedUserTest {
    @Mock UserRepository users;
    @Mock JwtService jwtService;
    @Mock SessionService sessions;
    @Mock Authentication authentication;
    @Mock OAuth2User principal;

    OAuth2SuccessHandler handler;
    MockHttpServletRequest request;
    MockHttpServletResponse response;

    @BeforeEach
    void setUp() {
        handler = new OAuth2SuccessHandler(jwtService, users, sessions);
        ReflectionTestUtils.setField(handler, "frontendUrl", "http://localhost:5173");
        request = new MockHttpServletRequest();
        response = new MockHttpServletResponse();
    }

    void prepareLogin() {
        when(authentication.getPrincipal()).thenReturn(principal);
        when(principal.getAttribute("email")).thenReturn("student@example.edu");
    }

    @Test
    void signsInProvisionedUserWithDifferentEmailCase() throws Exception {
        prepareLogin();
        User user = User.builder().email("Student@example.edu").isActive(true).build();
        when(users.findByEmailIgnoreCase("student@example.edu")).thenReturn(Optional.of(user));
        when(sessions.createSession(user, request)).thenReturn(LoginSession.builder().id(UUID.randomUUID()).build());
        when(jwtService.generateToken(eq("Student@example.edu"), any())).thenReturn("test-token");

        handler.onAuthenticationSuccess(request, response, authentication);

        assertThat(response.getRedirectedUrl()).isEqualTo("http://localhost:5173/auth/callback?token=test-token");
    }

    @Test
    void stillRejectsInactiveProvisionedUser() throws Exception {
        prepareLogin();
        User user = User.builder().email("Student@example.edu").isActive(false).build();
        when(users.findByEmailIgnoreCase("student@example.edu")).thenReturn(Optional.of(user));

        handler.onAuthenticationSuccess(request, response, authentication);

        assertThat(response.getRedirectedUrl()).endsWith("/sign-in?error=account_inactive");
        verifyNoInteractions(sessions, jwtService);
    }

    @Test
    void stillRejectsUnprovisionedUser() throws Exception {
        prepareLogin();
        when(users.findByEmailIgnoreCase("student@example.edu")).thenReturn(Optional.empty());

        handler.onAuthenticationSuccess(request, response, authentication);

        assertThat(response.getRedirectedUrl()).endsWith("/sign-in?error=not_provisioned");
        verifyNoInteractions(sessions, jwtService);
    }

    @Test
    void loadsJwtUserRegardlessOfEmailCase() {
        User user = User.builder().email("Student@example.edu").roles(Set.of("student")).build();
        when(users.findByEmailIgnoreCase("student@example.edu")).thenReturn(Optional.of(user));

        var details = new UserDetailsServiceImpl(users).loadUserByUsername("student@example.edu");

        assertThat(details.getUsername()).isEqualTo("Student@example.edu");
    }
}
