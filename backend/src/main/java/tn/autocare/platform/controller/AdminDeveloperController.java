package tn.autocare.platform.controller;

import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import tn.autocare.platform.api.SettingsPermissions;
import tn.autocare.platform.dto.DeveloperSettingsResponse;
import tn.autocare.platform.dto.ServiceStatusResponse;
import tn.autocare.platform.dto.UpdateDeveloperSettingsRequest;
import tn.autocare.platform.service.PlatformSettingsService;
import tn.autocare.platform.service.ServiceStatusChecker;
import tn.autocare.shared.security.CurrentUser;

/** Backoffice "Développeur": maintenance, switches and service status. */
@Tag(name = "Admin - Developer")
@RestController
@RequestMapping("/admin/developer")
@RequiredArgsConstructor
@PreAuthorize("@perm.has('" + SettingsPermissions.DEVELOPER_MANAGE + "')")
public class AdminDeveloperController {

	private final PlatformSettingsService platformSettingsService;

	private final ServiceStatusChecker serviceStatusChecker;

	@GetMapping("/settings")
	public DeveloperSettingsResponse getDeveloperSettings() {
		return platformSettingsService.getDeveloperSettings();
	}

	@PutMapping("/settings")
	public DeveloperSettingsResponse updateDeveloperSettings(
			@Valid @RequestBody UpdateDeveloperSettingsRequest request) {
		return platformSettingsService.updateDeveloperSettings(request, CurrentUser.id());
	}

	@GetMapping("/service-status")
	public ServiceStatusResponse checkServiceStatus() {
		return serviceStatusChecker.checkServices();
	}

}
