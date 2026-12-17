package tn.autocare.platform.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record UpdateGeneralSettingsRequest(@NotBlank @Size(max = 80) String platformName,
		@Size(max = 160) String tagline, @Email @Size(max = 160) String contactEmail,
		@Size(max = 32) String contactPhone, @Size(max = 32) String whatsappPhone, @Size(max = 255) String address,
		@Size(max = 160) String supportHours, @NotBlank @Pattern(regexp = "fr|ar|en") String defaultLocale,
		@Size(max = 255) @Pattern(regexp = "^$|https://.*") String facebookUrl,
		@Size(max = 255) @Pattern(regexp = "^$|https://.*") String instagramUrl) {
}
