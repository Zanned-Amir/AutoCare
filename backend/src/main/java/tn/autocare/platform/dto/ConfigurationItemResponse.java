package tn.autocare.platform.dto;

/** Whether a setting from the server's .env is filled in. Never carries the value. */
public record ConfigurationItemResponse(String key, String label, String group, boolean configured, String hint) {
}
