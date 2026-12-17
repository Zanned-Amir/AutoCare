package tn.autocare.platform.dto;

import jakarta.validation.constraints.Size;

public record UpdateDeveloperSettingsRequest(boolean maintenanceMode, @Size(max = 500) String maintenanceMessage,
		boolean signupsEnabled, boolean garageSignupsEnabled, boolean bookingsEnabled, boolean reviewsEnabled,
		boolean assistantEnabled, boolean emailsEnabled) {
}
