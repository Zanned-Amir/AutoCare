package tn.autocare.notification.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record UnregisterPushDeviceRequest(@NotBlank @Size(max = 200) String token) {
}
