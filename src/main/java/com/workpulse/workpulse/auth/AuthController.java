
package com.workpulse.workpulse.auth;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final JwtService jwtService;
    private final PasswordEncoder passwordEncoder;

    @Value("${workpulse.admin.email}")
    private String adminEmail;

    @Value("${workpulse.admin.password-hash}")
    private String adminPasswordHash;

    public AuthController(
            JwtService jwtService,
            PasswordEncoder passwordEncoder
    ) {
        this.jwtService = jwtService;
        this.passwordEncoder = passwordEncoder;
    }

    @PostMapping("/login")
    public LoginResponse login(@RequestBody LoginRequest request) {

        if (request.getEmail() == null ||
                request.getPassword() == null ||
                !adminEmail.equalsIgnoreCase(request.getEmail().trim()) ||
                !passwordEncoder.matches(
                        request.getPassword(),
                        adminPasswordHash
                )) {

            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED,
                    "Invalid email or password"
            );
        }

        String token = jwtService.generateToken(adminEmail);

        return new LoginResponse(
                token,
                adminEmail,
                "Login successful"
        );
    }
}
