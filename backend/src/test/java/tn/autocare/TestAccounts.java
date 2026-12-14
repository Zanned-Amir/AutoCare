package tn.autocare;

import org.springframework.jdbc.core.JdbcTemplate;

import com.jayway.jsonpath.JsonPath;

/** Helpers for the accounts that flow tests sign up through the API. */
public final class TestAccounts {

	private TestAccounts() {
	}

	/**
	 * Booking, registering a garage and writing a review need a confirmed e-mail. Flows
	 * that are not about e-mail confirmation confirm it at once, from the sign-up
	 * response.
	 */
	public static void confirmEmail(JdbcTemplate jdbc, String signUpResponse) {
		Number userId = JsonPath.read(signUpResponse, "$.user.id");
		jdbc.update("update auth.users set email_verified = true where id = ?", userId.longValue());
	}

}
