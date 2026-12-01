package tn.autocare.auth.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * Cloudflare Turnstile on web sign-up. Both keys come from the Turnstile widget in the
 * Cloudflare dashboard; with no secret key the check is off (dev, tests).
 */
@ConfigurationProperties(prefix = "autocare.turnstile")
public record TurnstileProperties(String siteKey, String secretKey) {

	public boolean enabled() {
		return secretKey != null && !secretKey.isBlank() && siteKey != null && !siteKey.isBlank();
	}

}
