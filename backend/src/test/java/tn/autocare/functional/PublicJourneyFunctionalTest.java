package tn.autocare.functional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.junit.jupiter.api.Assumptions.assumeTrue;

import java.io.IOException;
import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;

import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;

import com.jayway.jsonpath.JsonPath;

/**
 * Functional tests: real HTTP calls to a deployed AutoCare, the way the web app and a
 * user use it. Run after a deployment:
 *
 * <pre>
 * ./mvnw test -Pfunctional -Dfunctional.baseUrl=https://autocare.meninx.tech/api \
 *     -Dfunctional.demoPassword=...
 * </pre>
 */
@Tag("functional")
class PublicJourneyFunctionalTest {

	private static final String BASE_URL = System.getProperty("functional.baseUrl", "http://localhost:8080/api")
		.replaceAll("/+$", "");

	private static final HttpClient HTTP = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(10)).build();

	private static HttpResponse<String> get(String path, String bearer) throws IOException, InterruptedException {
		HttpRequest.Builder request = HttpRequest.newBuilder(URI.create(BASE_URL + path))
			.timeout(Duration.ofSeconds(20))
			.GET();
		if (bearer != null) {
			request.header("Authorization", "Bearer " + bearer);
		}
		return HTTP.send(request.build(), HttpResponse.BodyHandlers.ofString());
	}

	private static HttpResponse<String> postJson(String path, String json) throws IOException, InterruptedException {
		return HTTP.send(HttpRequest.newBuilder(URI.create(BASE_URL + path))
			.timeout(Duration.ofSeconds(20))
			.header("Content-Type", "application/json")
			.POST(HttpRequest.BodyPublishers.ofString(json))
			.build(), HttpResponse.BodyHandlers.ofString());
	}

	private static String encode(String value) {
		return URLEncoder.encode(value, StandardCharsets.UTF_8);
	}

	@Test
	void theApplicationIsUp() throws Exception {
		HttpResponse<String> health = get("/actuator/health", null);

		assertThat(health.statusCode()).isEqualTo(200);
		assertThat((String) JsonPath.read(health.body(), "$.status")).isEqualTo("UP");
	}

	/** Scenario 1: a visitor browses the services and finds a garage offering one. */
	@Test
	void aVisitorFindsAGarageForAService() throws Exception {
		HttpResponse<String> catalog = get("/catalog/services", null);
		assertThat(catalog.statusCode()).isEqualTo(200);
		Integer vidange = JsonPath.<java.util.List<Integer>>read(catalog.body(), "$[?(@.name == 'Vidange')].id")
			.getFirst();

		HttpResponse<String> search = get("/providers?serviceId=" + vidange + "&governorate=" + encode("Tunis"), null);

		assertThat(search.statusCode()).isEqualTo(200);
		assertThat(JsonPath.<Integer>read(search.body(), "$.page.totalElements")).isPositive();
		Integer garage = JsonPath.read(search.body(), "$.content[0].organizationId");
		HttpResponse<String> profile = get("/providers/" + garage, null);
		assertThat(profile.statusCode()).isEqualTo(200);
		assertThat(JsonPath.<java.util.List<String>>read(profile.body(), "$.services[*].serviceName"))
			.contains("Vidange");
	}

	/**
	 * Scenario 2: a client signs in and reads their own account; a wrong password fails.
	 */
	@Test
	void aClientSignsInAndSeesTheirAccount() throws Exception {
		String password = System.getProperty("functional.demoPassword", "");
		assumeTrue(!password.isBlank(), "functional.demoPassword not set");
		String email = System.getProperty("functional.clientEmail", "client@demo.autocare.tn");

		HttpResponse<String> wrong = postJson("/auth/h/login",
				"{\"email\":\"" + email + "\",\"password\":\"not-the-password\"}");
		assertThat(wrong.statusCode()).isEqualTo(401);

		HttpResponse<String> login = postJson("/auth/h/login",
				"{\"email\":\"" + email + "\",\"password\":\"" + password + "\"}");
		assertThat(login.statusCode()).isEqualTo(200);
		String token = JsonPath.read(login.body(), "$.accessToken");

		HttpResponse<String> me = get("/me", token);
		assertThat(me.statusCode()).isEqualTo(200);
		assertThat((String) JsonPath.read(me.body(), "$.email")).isEqualTo(email);

		assertThat(get("/me", null).statusCode()).isEqualTo(401);
	}

}
