package tn.autocare.notification.service;

import java.util.List;
import java.util.Locale;

import org.springframework.context.MessageSource;
import org.springframework.stereotype.Component;

import lombok.RequiredArgsConstructor;

/**
 * Title and body of a notification in a language: free text when stored, else the
 * translated {@code notification.<TYPE>.title/body} messages.
 */
@Component
@RequiredArgsConstructor
class NotificationTexts {

	private final MessageSource messageSource;

	record Text(String title, String body) {
	}

	Text render(String type, List<String> params, String title, String body, Locale locale) {
		Object[] args = params.toArray();
		return new Text(
				title != null ? title : messageSource.getMessage("notification." + type + ".title", args, type, locale),
				body != null ? body : messageSource.getMessage("notification." + type + ".body", args, "", locale));
	}

}
