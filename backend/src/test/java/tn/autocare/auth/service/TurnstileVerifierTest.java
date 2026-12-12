package tn.autocare.auth.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatNoException;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.content;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.method;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withServerError;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

import org.junit.jupiter.api.Test;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;

import tn.autocare.auth.config.TurnstileProperties;
import tn.autocare.shared.exception.AppException;
import tn.autocare.shared.exception.ErrorCode;

/** Unit test: Cloudflare siteverify is replaced by a mock HTTP server. */
class TurnstileVerifierTest {

	private final RestClient.Builder builder = RestClient.builder();

	private final MockRestServiceServer cloudflare = MockRestServiceServer.bindTo(builder).build();

	private TurnstileVerifier verifier(String siteKey, String secretKey) {
		return new TurnstileVerifier(builder, new TurnstileProperties(siteKey, secretKey));
	}

	private static void assertCaptchaFailed(Runnable call) {
		assertThatThrownBy(call::run).isInstanceOfSatisfying(AppException.class,
				ex -> assertThat(ex.getCode()).isEqualTo(ErrorCode.CAPTCHA_FAILED));
	}

	@Test
	void offWithoutKeys() {
		TurnstileVerifier verifier = verifier("", "");

		assertThat(verifier.enabled()).isFalse();
		assertThat(verifier.siteKey()).isNull();
		assertThatNoException().isThrownBy(() -> verifier.verify(null, "1.2.3.4"));
		cloudflare.verify();
	}

	@Test
	void missingTokenIsRefusedWithoutCallingCloudflare() {
		assertCaptchaFailed(() -> verifier("site", "secret").verify(" ", "1.2.3.4"));
		cloudflare.verify();
	}

	@Test
	void acceptsATokenCloudflareConfirms() {
		cloudflare.expect(requestTo(TurnstileVerifier.SITEVERIFY_URL))
			.andExpect(method(HttpMethod.POST))
			.andExpect(content().formDataContains(java.util.Map.of("secret", "secret", "response", "good-token")))
			.andRespond(withSuccess("{\"success\":true}", MediaType.APPLICATION_JSON));

		assertThatNoException().isThrownBy(() -> verifier("site", "secret").verify("good-token", "1.2.3.4"));
		cloudflare.verify();
	}

	@Test
	void refusesATokenCloudflareRejects() {
		cloudflare.expect(requestTo(TurnstileVerifier.SITEVERIFY_URL))
			.andRespond(withSuccess("{\"success\":false,\"error-codes\":[\"timeout-or-duplicate\"]}",
					MediaType.APPLICATION_JSON));

		assertCaptchaFailed(() -> verifier("site", "secret").verify("used-token", null));
	}

	@Test
	void refusesWhenCloudflareIsDown() {
		cloudflare.expect(requestTo(TurnstileVerifier.SITEVERIFY_URL)).andRespond(withServerError());

		assertCaptchaFailed(() -> verifier("site", "secret").verify("token", null));
	}

}
