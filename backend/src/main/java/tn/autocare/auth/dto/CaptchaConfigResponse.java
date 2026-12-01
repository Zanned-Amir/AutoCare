package tn.autocare.auth.dto;

/** Web sign-up anti-robot widget: {@code siteKey} is null when the check is off. */
public record CaptchaConfigResponse(String provider, String siteKey) {
}
