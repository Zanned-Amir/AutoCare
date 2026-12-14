package tn.autocare.notification.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * Push notifications through the Expo push service. {@code accessToken} is optional (only
 * needed when "enhanced push security" is turned on in the Expo project).
 */
@ConfigurationProperties(prefix = "autocare.push")
public record PushProperties(boolean enabled, String url, String accessToken) {

	public PushProperties {
		if (url == null || url.isBlank()) {
			url = "https://exp.host/--/api/v2/push/send";
		}
	}

}
