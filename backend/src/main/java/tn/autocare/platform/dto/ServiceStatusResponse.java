package tn.autocare.platform.dto;

import java.time.Instant;
import java.util.List;

public record ServiceStatusResponse(Instant checkedAt, List<ServiceCheckResponse> services,
		List<ConfigurationItemResponse> configuration) {
}
