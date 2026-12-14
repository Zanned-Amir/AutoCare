package tn.autocare.notification.service;

import java.util.List;
import java.util.Map;

import org.springframework.core.ParameterizedTypeReference;
import org.springframework.http.HttpHeaders;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.fasterxml.jackson.annotation.JsonInclude;

import tn.autocare.notification.config.PushProperties;

/**
 * Expo push service (https://docs.expo.dev/push-notifications/sending-notifications/).
 */
@Component
public class ExpoPushClient {

	/** Expo accepts at most 100 messages per request. */
	public static final int MAX_BATCH = 100;

	private final RestClient restClient;

	public ExpoPushClient(RestClient.Builder builder, PushProperties push) {
		RestClient.Builder configured = builder.baseUrl(push.url())
			.defaultHeader(HttpHeaders.ACCEPT, "application/json");
		if (push.accessToken() != null && !push.accessToken().isBlank()) {
			configured = configured.defaultHeader(HttpHeaders.AUTHORIZATION, "Bearer " + push.accessToken());
		}
		this.restClient = configured.build();
	}

	@JsonInclude(JsonInclude.Include.NON_NULL)
	public record Message(String to, String title, String body, Map<String, Object> data, String sound,
			String channelId) {
	}

	/**
	 * One ticket per message, same order; {@code error} is e.g. "DeviceNotRegistered".
	 */
	public record Ticket(String token, boolean ok, String error) {
	}

	public List<Ticket> send(List<Message> messages) {
		Response response = restClient.post().body(messages).retrieve().body(new ParameterizedTypeReference<>() {
		});
		List<Response.Item> items = response == null || response.data() == null ? List.of() : response.data();
		return java.util.stream.IntStream.range(0, Math.min(items.size(), messages.size()))
			.mapToObj(i -> new Ticket(messages.get(i).to(), "ok".equals(items.get(i).status()),
					items.get(i).details() == null ? null : String.valueOf(items.get(i).details().get("error"))))
			.toList();
	}

	@JsonIgnoreProperties(ignoreUnknown = true)
	record Response(List<Item> data) {

		@JsonIgnoreProperties(ignoreUnknown = true)
		record Item(String status, String message, Map<String, Object> details) {
		}

	}

}
