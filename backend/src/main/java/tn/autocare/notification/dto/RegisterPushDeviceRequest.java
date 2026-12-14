package tn.autocare.notification.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/**
 * An Expo push token ("ExponentPushToken[...]"), the phone's platform and the app
 * language the notifications are written in.
 */
public record RegisterPushDeviceRequest(
		@NotBlank @Size(max = 200) @Pattern(regexp = "^Expo(nent)?PushToken\\[[A-Za-z0-9_\\-]+\\]$") String token,
		@NotBlank @Pattern(regexp = "^(android|ios)$") String platform,
		@Pattern(regexp = "^(fr|en|ar)$") String locale) {
}
