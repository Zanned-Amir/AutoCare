package tn.autocare.platform.dto;

import java.time.Instant;

import tn.autocare.platform.entity.DeveloperSettings;

public record DeveloperSettingsResponse(boolean maintenanceMode, String maintenanceMessage, boolean signupsEnabled,
		boolean garageSignupsEnabled, boolean bookingsEnabled, boolean reviewsEnabled, boolean assistantEnabled,
		boolean emailsEnabled, Instant updatedAt) {

	public static DeveloperSettingsResponse from(DeveloperSettings s) {
		return new DeveloperSettingsResponse(s.isMaintenanceMode(), s.getMaintenanceMessage(), s.isSignupsEnabled(),
				s.isGarageSignupsEnabled(), s.isBookingsEnabled(), s.isReviewsEnabled(), s.isAssistantEnabled(),
				s.isEmailsEnabled(), s.getUpdatedAt());
	}

}
