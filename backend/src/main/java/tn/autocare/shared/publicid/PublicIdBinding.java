package tn.autocare.shared.publicid;

import java.beans.PropertyEditorSupport;

import org.springframework.web.bind.WebDataBinder;
import org.springframework.web.bind.annotation.ControllerAdvice;
import org.springframework.web.bind.annotation.InitBinder;

import lombok.RequiredArgsConstructor;

/**
 * Path variables and query parameters. A converter alone is not enough: when it refuses a
 * value, Spring falls back to its default number editor, which would accept a plain "12".
 * A registered editor replaces that fallback.
 */
@ControllerAdvice
@RequiredArgsConstructor
class PublicIdBinding {

	private final PublicIds publicIds;

	@InitBinder
	void bindIds(WebDataBinder binder) {
		binder.registerCustomEditor(Long.class, new PropertyEditorSupport() {
			@Override
			public void setAsText(String text) {
				setValue(text.isBlank() ? null : publicIds.decode(text.trim()));
			}
		});
	}

}
