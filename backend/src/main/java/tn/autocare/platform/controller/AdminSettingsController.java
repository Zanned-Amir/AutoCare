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
import tn.autocare.platform.dto.GeneralSettingsResponse;
import tn.autocare.platform.dto.UpdateGeneralSettingsRequest;
import tn.autocare.platform.service.PlatformSettingsService;
import tn.autocare.shared.security.CurrentUser;

/** Backoffice "Paramètres". */
@Tag(name = "Admin - Settings")
@RestController
@RequestMapping("/admin/settings")
@RequiredArgsConstructor
public class AdminSettingsController {

	private final PlatformSettingsService platformSettingsService;

	@GetMapping("/general")
	@PreAuthorize("@perm.has('" + SettingsPermissions.SETTINGS_READ + "')")
	public GeneralSettingsResponse getGeneralSettings() {
		return platformSettingsService.getGeneralSettings();
	}

	@PutMapping("/general")
	@PreAuthorize("@perm.has('" + SettingsPermissions.SETTINGS_MANAGE + "')")
	public GeneralSettingsResponse updateGeneralSettings(@Valid @RequestBody UpdateGeneralSettingsRequest request) {
		return platformSettingsService.updateGeneralSettings(request, CurrentUser.id());
	}

}
