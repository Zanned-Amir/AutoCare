package tn.autocare.notification.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import tn.autocare.shared.persistence.BaseEntity;

/** An app install that receives push notifications through Expo. */
@Getter
@Entity
@Table(schema = "notification", name = "push_devices")
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class PushDevice extends BaseEntity {

	@Column(name = "user_id", nullable = false)
	private Long userId;

	@Column(nullable = false, unique = true, length = 200)
	private String token;

	@Column(nullable = false, length = 10)
	private String platform;

	@Column(nullable = false, length = 5)
	private String locale;

	public static PushDevice of(Long userId, String token, String platform, String locale) {
		PushDevice device = new PushDevice();
		device.token = token;
		device.assign(userId, platform, locale);
		return device;
	}

	/** The phone signed in again, maybe as someone else or in another language. */
	public void assign(Long userId, String platform, String locale) {
		this.userId = userId;
		this.platform = platform;
		this.locale = locale;
	}

}
