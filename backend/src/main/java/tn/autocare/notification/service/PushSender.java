package tn.autocare.notification.service;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import tn.autocare.notification.config.PushProperties;
import tn.autocare.notification.entity.PushDevice;
import tn.autocare.notification.repository.PushDeviceRepository;
import tn.autocare.shared.publicid.PublicIds;

/**
 * Sends a stored notification to the recipients' phones, each in the language of its app.
 * Runs after commit, off the request thread; a failed push never breaks the in-app
 * notification.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class PushSender {

	private final PushDeviceRepository deviceRepository;

	private final ExpoPushClient client;

	private final NotificationTexts texts;

	private final PushProperties push;

	private final PublicIds publicIds;

	/** What a push needs from the notification, copied before the transaction ends. */
	public record Content(String type, List<String> params, String title, String body, String resourceType,
			Long resourceId, Long organizationId) {
	}

	@Async
	@Transactional
	public void send(Content content, Set<Long> recipients) {
		if (!push.enabled() || recipients.isEmpty()) {
			return;
		}
		List<PushDevice> devices = deviceRepository.findAllByUserIdIn(recipients);
		if (devices.isEmpty()) {
			return;
		}
		Map<String, Object> data = new HashMap<>();
		data.put("type", content.type());
		if (content.resourceType() != null) {
			data.put("resourceType", content.resourceType());
			data.put("resourceId", content.resourceId());
		}
		if (content.organizationId() != null) {
			data.put("organizationId", content.organizationId());
		}
		Map<String, Object> publicData = publicIds.encodeIdsIn(data);
		Map<String, NotificationTexts.Text> byLocale = new HashMap<>();
		List<ExpoPushClient.Message> messages = devices.stream().map(device -> {
			NotificationTexts.Text text = byLocale.computeIfAbsent(device.getLocale(),
					locale -> texts.render(content.type(), content.params(), content.title(), content.body(),
							Locale.forLanguageTag(locale)));
			return new ExpoPushClient.Message(device.getToken(), text.title(), blankToNull(text.body()), publicData,
					"default", "default");
		}).toList();

		List<String> gone = new ArrayList<>();
		for (int from = 0; from < messages.size(); from += ExpoPushClient.MAX_BATCH) {
			List<ExpoPushClient.Message> batch = messages.subList(from,
					Math.min(from + ExpoPushClient.MAX_BATCH, messages.size()));
			try {
				client.send(batch)
					.stream()
					.filter(ticket -> "DeviceNotRegistered".equals(ticket.error()))
					.forEach(ticket -> gone.add(ticket.token()));
			}
			catch (RuntimeException ex) {
				log.warn("Push to {} device(s) failed: {}", batch.size(), ex.getMessage());
			}
		}
		if (!gone.isEmpty()) {
			// The app was uninstalled or its notifications turned off: stop sending to
			// it.
			deviceRepository.deleteByTokenIn(gone);
		}
	}

	private static String blankToNull(String s) {
		return s == null || s.isBlank() ? null : s;
	}

}
