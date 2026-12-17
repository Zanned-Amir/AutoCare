package tn.autocare.platform.entity;

import java.time.Instant;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import tn.autocare.platform.api.PlatformFeature;
import tn.autocare.platform.dto.UpdateDeveloperSettingsRequest;

/** The single row of technical switches. */
@Getter
@Entity
@Table(schema = "platform", name = "developer_settings")
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class DeveloperSettings {

	public static final short ID = 1;

	@Id
	private Short id;

	@Column(name = "maintenance_mode", nullable = false)
	private boolean maintenanceMode;

	@Column(name = "maintenance_message", length = 500)
	private String maintenanceMessage;

	@Column(name = "signups_enabled", nullable = false)
	private boolean signupsEnabled;

	@Column(name = "garage_signups_enabled", nullable = false)
	private boolean garageSignupsEnabled;

	@Column(name = "bookings_enabled", nullable = false)
	private boolean bookingsEnabled;

	@Column(name = "reviews_enabled", nullable = false)
	private boolean reviewsEnabled;

	@Column(name = "assistant_enabled", nullable = false)
	private boolean assistantEnabled;

	@Column(name = "emails_enabled", nullable = false)
	private boolean emailsEnabled;

	@Column(name = "updated_by")
	private Long updatedBy;

	@Column(name = "updated_at", nullable = false)
	private Instant updatedAt;

	public boolean isEnabled(PlatformFeature feature) {
		return switch (feature) {
			case SIGNUPS -> signupsEnabled;
			case GARAGE_SIGNUPS -> garageSignupsEnabled;
			case BOOKINGS -> bookingsEnabled;
			case REVIEWS -> reviewsEnabled;
			case ASSISTANT -> assistantEnabled;
			case EMAILS -> emailsEnabled;
		};
	}

	public void updateDeveloperSettings(UpdateDeveloperSettingsRequest request, Long adminId) {
		this.maintenanceMode = request.maintenanceMode();
		this.maintenanceMessage = GeneralSettings.blankToNull(request.maintenanceMessage());
		this.signupsEnabled = request.signupsEnabled();
		this.garageSignupsEnabled = request.garageSignupsEnabled();
		this.bookingsEnabled = request.bookingsEnabled();
		this.reviewsEnabled = request.reviewsEnabled();
		this.assistantEnabled = request.assistantEnabled();
		this.emailsEnabled = request.emailsEnabled();
		this.updatedBy = adminId;
		this.updatedAt = Instant.now();
	}

}
