package tn.autocare.platform.dto;

import java.util.Map;

/** Public: what the web and mobile apps need before showing a page or a form. */
public record PlatformStatusResponse(boolean maintenance, String maintenanceMessage, Map<String, Boolean> features,
		GeneralSettingsResponse general) {
}
