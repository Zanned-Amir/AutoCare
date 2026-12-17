package tn.autocare.platform.dto;

/** status: UP, DOWN or OFF (turned off in the configuration). */
public record ServiceCheckResponse(String key, String label, String status, Long latencyMs, String detail) {
}
