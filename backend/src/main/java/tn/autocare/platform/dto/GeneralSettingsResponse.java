package tn.autocare.platform.dto;

import java.time.Instant;

import tn.autocare.platform.entity.GeneralSettings;

public record GeneralSettingsResponse(String platformName, String tagline, String contactEmail, String contactPhone,
		String whatsappPhone, String address, String supportHours, String defaultLocale, String facebookUrl,
		String instagramUrl, Instant updatedAt) {

	public static GeneralSettingsResponse from(GeneralSettings s) {
		return new GeneralSettingsResponse(s.getPlatformName(), s.getTagline(), s.getContactEmail(),
				s.getContactPhone(), s.getWhatsappPhone(), s.getAddress(), s.getSupportHours(), s.getDefaultLocale(),
				s.getFacebookUrl(), s.getInstagramUrl(), s.getUpdatedAt());
	}

}
