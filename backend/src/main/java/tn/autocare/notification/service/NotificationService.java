package tn.autocare.notification.service;

import java.time.Instant;
import java.util.List;
import java.util.Locale;
import java.util.Set;

import org.springframework.context.i18n.LocaleContextHolder;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import lombok.RequiredArgsConstructor;
import tn.autocare.notification.dto.NotificationResponse;
import tn.autocare.notification.dto.RegisterPushDeviceRequest;
import tn.autocare.notification.entity.Notification;
import tn.autocare.notification.entity.NotificationRecipient;
import tn.autocare.notification.entity.PushDevice;
import tn.autocare.notification.repository.NotificationRecipientRepository;
import tn.autocare.notification.repository.NotificationRepository;
import tn.autocare.notification.repository.PushDeviceRepository;
import tn.autocare.shared.exception.AppException;
import tn.autocare.shared.tx.AfterCommit;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class NotificationService {

	private final NotificationRepository notificationRepository;

	private final NotificationRecipientRepository recipientRepository;

	private final NotificationPublisher publisher;

	private final NotificationTexts texts;

	private final PushSender pushSender;

	private final PushDeviceRepository deviceRepository;

	/**
	 * Stores the notification once, one row per recipient, then pushes it live after
	 * commit.
	 */
	@Transactional
	public void sendNotification(NotificationDraft draft) {
		Set<Long> recipients = draft.recipientIds();
		if (recipients.isEmpty()) {
			return;
		}
		Notification notification = notificationRepository
			.save(Notification.create(draft.senderId(), draft.organizationId(), draft.type(), draft.params(),
					draft.title(), draft.body(), draft.resourceType(), draft.resourceId()));
		recipients.forEach(userId -> recipientRepository.save(NotificationRecipient.of(notification, userId)));
		PushSender.Content push = new PushSender.Content(notification.getType(), List.copyOf(notification.getParams()),
				notification.getTitle(), notification.getBody(), notification.getResourceType(),
				notification.getResourceId(), notification.getOrganizationId());
		AfterCommit.run(() -> {
			publisher.publishNewNotification(recipients);
			pushSender.send(push, recipients);
		});
	}

	/**
	 * Links this phone to the user (a phone shared by two accounts goes to the last one).
	 */
	@Transactional
	public void registerPushDevice(Long userId, RegisterPushDeviceRequest request) {
		String locale = request.locale() == null ? "fr" : request.locale();
		deviceRepository.findByToken(request.token())
			.ifPresentOrElse(device -> device.assign(userId, request.platform(), locale),
					() -> deviceRepository.save(PushDevice.of(userId, request.token(), request.platform(), locale)));
	}

	/** On sign-out: this phone stops receiving the user's notifications. */
	@Transactional
	public void unregisterPushDevice(Long userId, String token) {
		deviceRepository.deleteByTokenAndUserId(token, userId);
	}

	public Page<NotificationResponse> listMyNotifications(Long userId, boolean unreadOnly, Pageable pageable) {
		Page<NotificationRecipient> page = unreadOnly
				? recipientRepository.findAllByUserIdAndDismissedAtIsNullAndReadAtIsNull(userId, pageable)
				: recipientRepository.findAllByUserIdAndDismissedAtIsNull(userId, pageable);
		Locale locale = LocaleContextHolder.getLocale();
		return page.map(recipient -> toResponse(recipient, locale));
	}

	public long countUnreadNotifications(Long userId) {
		return recipientRepository.countByUserIdAndReadAtIsNullAndDismissedAtIsNull(userId);
	}

	@Transactional
	public void markNotificationRead(Long userId, Long notificationId) {
		find(userId, notificationId).markRead(Instant.now());
		AfterCommit.run(() -> publisher.publishNewNotification(Set.of(userId)));
	}

	@Transactional
	public void markAllNotificationsRead(Long userId) {
		recipientRepository.markAllRead(userId, Instant.now());
		AfterCommit.run(() -> publisher.publishNewNotification(Set.of(userId)));
	}

	@Transactional
	public void dismissNotification(Long userId, Long notificationId) {
		find(userId, notificationId).dismiss(Instant.now());
		AfterCommit.run(() -> publisher.publishNewNotification(Set.of(userId)));
	}

	private NotificationRecipient find(Long userId, Long notificationId) {
		return recipientRepository.findByNotificationIdAndUserId(notificationId, userId)
			.orElseThrow(() -> AppException.notFound("Notification", notificationId));
	}

	private NotificationResponse toResponse(NotificationRecipient recipient, Locale locale) {
		Notification n = recipient.getNotification();
		NotificationTexts.Text text = texts.render(n.getType(), n.getParams(), n.getTitle(), n.getBody(), locale);
		return new NotificationResponse(n.getId(), n.getType(), text.title(), text.body(), n.getResourceType(),
				n.getResourceId(), n.getOrganizationId(), recipient.getReadAt() != null, n.getCreatedAt());
	}

}
