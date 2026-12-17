package tn.autocare.platform.entity;

import java.time.Instant;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import tn.autocare.platform.dto.UpdateGeneralSettingsRequest;

/** The single row of public platform details. */
@Getter
@Entity
@Table(schema = "platform", name = "general_settings")
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class GeneralSettings {

	public static final short ID = 1;

	@Id
	private Short id;

	@Column(name = "platform_name", nullable = false, length = 80)
	private String platformName;

	@Column(length = 160)
	private String tagline;

	@Column(name = "contact_email", length = 160)
	private String contactEmail;

	@Column(name = "contact_phone", length = 32)
	private String contactPhone;

	@Column(name = "whatsapp_phone", length = 32)
	private String whatsappPhone;

	@Column(length = 255)
	private String address;

	@Column(name = "support_hours", length = 160)
	private String supportHours;

	@Column(name = "default_locale", nullable = false, length = 5)
	private String defaultLocale;

	@Column(name = "facebook_url", length = 255)
	private String facebookUrl;

	@Column(name = "instagram_url", length = 255)
	private String instagramUrl;

	@Column(name = "updated_by")
	private Long updatedBy;

	@Column(name = "updated_at", nullable = false)
	private Instant updatedAt;

	public void updateGeneralSettings(UpdateGeneralSettingsRequest request, Long adminId) {
		this.platformName = request.platformName().strip();
		this.tagline = blankToNull(request.tagline());
		this.contactEmail = blankToNull(request.contactEmail());
		this.contactPhone = blankToNull(request.contactPhone());
		this.whatsappPhone = blankToNull(request.whatsappPhone());
		this.address = blankToNull(request.address());
		this.supportHours = blankToNull(request.supportHours());
		this.defaultLocale = request.defaultLocale();
		this.facebookUrl = blankToNull(request.facebookUrl());
		this.instagramUrl = blankToNull(request.instagramUrl());
		this.updatedBy = adminId;
		this.updatedAt = Instant.now();
	}

	static String blankToNull(String value) {
		return value == null || value.isBlank() ? null : value.strip();
	}

}
