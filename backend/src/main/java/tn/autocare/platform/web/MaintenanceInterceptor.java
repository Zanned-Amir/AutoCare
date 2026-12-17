package tn.autocare.platform.web;

import java.util.List;

import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.servlet.HandlerInterceptor;
import org.springframework.web.servlet.config.annotation.InterceptorRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import tn.autocare.platform.service.PlatformSettingsService;
import tn.autocare.shared.exception.AppException;
import tn.autocare.shared.exception.ErrorCode;
import tn.autocare.shared.security.SecurityConfig;

/**
 * In maintenance mode the API answers MAINTENANCE (503), except sign-in, the backoffice
 * and the status itself, so staff can still work and turn it off.
 */
@Component
@RequiredArgsConstructor
class MaintenanceInterceptor implements HandlerInterceptor, WebMvcConfigurer {

	private static final List<String> OPEN_PATHS = List.of("/auth/", "/admin/", "/platform/", "/actuator/", "/error",
			"/integrations/");

	private final PlatformSettingsService platformSettingsService;

	@Override
	public void addInterceptors(InterceptorRegistry registry) {
		registry.addInterceptor(this);
	}

	@Override
	public boolean preHandle(HttpServletRequest request, HttpServletResponse response, Object handler) {
		String path = request.getRequestURI().substring(request.getContextPath().length());
		if (OPEN_PATHS.stream().anyMatch(path::startsWith) || isBackofficeSession()
				|| !platformSettingsService.isMaintenanceMode()) {
			return true;
		}
		throw new AppException(ErrorCode.MAINTENANCE, "The platform is under maintenance");
	}

	private static boolean isBackofficeSession() {
		Authentication auth = SecurityContextHolder.getContext().getAuthentication();
		return auth != null && auth.getAuthorities()
			.stream()
			.anyMatch(a -> SecurityConfig.BACKOFFICE_SESSION.equals(a.getAuthority()));
	}

}
