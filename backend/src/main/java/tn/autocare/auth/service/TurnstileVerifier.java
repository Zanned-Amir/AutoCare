package tn.autocare.auth.service;

import java.util.List;

import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

import com.fasterxml.jackson.annotation.JsonProperty;

import lombok.extern.slf4j.Slf4j;
import tn.autocare.auth.config.TurnstileProperties;
import tn.autocare.shared.exception.AppException;
import tn.autocare.shared.exception.ErrorCode;

/**
 * Checks a Cloudflare Turnstile token with siteverify. Off when no secret key is set.
 */
@Slf4j
@Component
public class TurnstileVerifier {

	static final String SITEVERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify";

	private record SiteverifyResponse(boolean success, @JsonProperty("error-codes") List<String> errorCodes) {
	}

	private final RestClient http;

	private final TurnstileProperties properties;

	public TurnstileVerifier(RestClient.Builder builder, TurnstileProperties properties) {
		this.http = builder.build();
		this.properties = properties;
	}

	public boolean enabled() {
		return properties.enabled();
	}

	/** Site key for the web widget, null when the check is off. */
	public String siteKey() {
		return enabled() ? properties.siteKey() : null;
	}

	/**
	 * Throws CAPTCHA_FAILED unless Cloudflare confirms the token (always passes when
	 * off).
	 */
	public void verify(String token, String remoteIp) {
		if (!enabled()) {
			return;
		}
		if (token == null || token.isBlank()) {
			throw new AppException(ErrorCode.CAPTCHA_FAILED, "Anti-robot check missing");
		}
		MultiValueMap<String, String> form = new LinkedMultiValueMap<>();
		form.add("secret", properties.secretKey());
		form.add("response", token);
		if (remoteIp != null) {
			form.add("remoteip", remoteIp);
		}
		SiteverifyResponse result;
		try {
			result = http.post()
				.uri(SITEVERIFY_URL)
				.contentType(MediaType.APPLICATION_FORM_URLENCODED)
				.body(form)
				.retrieve()
				.body(SiteverifyResponse.class);
		}
		catch (RestClientException ex) {
			log.warn("Turnstile siteverify failed: {}", ex.getMessage());
			throw new AppException(ErrorCode.CAPTCHA_FAILED, "Anti-robot check unavailable, try again");
		}
		if (result == null || !result.success()) {
			log.info("Turnstile rejected a token: {}", result == null ? "no body" : result.errorCodes());
			throw new AppException(ErrorCode.CAPTCHA_FAILED, "Anti-robot check failed, try again");
		}
	}

}
