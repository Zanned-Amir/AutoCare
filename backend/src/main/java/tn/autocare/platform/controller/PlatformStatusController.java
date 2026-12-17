package tn.autocare.platform.controller;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import tn.autocare.platform.dto.PlatformStatusResponse;
import tn.autocare.platform.service.PlatformSettingsService;

@Tag(name = "Platform")
@RestController
@RequiredArgsConstructor
public class PlatformStatusController {

	private final PlatformSettingsService platformSettingsService;

	/** Public: maintenance, paused features and the contact details. */
	@GetMapping("/platform/status")
	public PlatformStatusResponse getPlatformStatus() {
		return platformSettingsService.getPlatformStatus();
	}

}
