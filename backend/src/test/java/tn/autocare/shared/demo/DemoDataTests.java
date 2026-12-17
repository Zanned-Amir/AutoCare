package tn.autocare.shared.demo;

import static org.awaitility.Awaitility.await;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.Duration;
import java.util.List;

import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.DefaultApplicationArguments;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;

import com.jayway.jsonpath.JsonPath;

import tn.autocare.TestcontainersConfiguration;

/**
 * Pre-prod settings: demo data on, Turnstile on. Both classes use the same properties so
 * they share one application context.
 */
@Tag("integration")
@SpringBootTest(properties = { "autocare.demo.enabled=true", "autocare.demo.password=Demo@123456",
		"autocare.turnstile.site-key=test-site-key", "autocare.turnstile.secret-key=test-secret-key" })
@AutoConfigureMockMvc
@Import(TestcontainersConfiguration.class)
class DemoDataTests {

	@Autowired
	MockMvc mvc;

	@Autowired
	List<ApplicationRunner> runners;

	@Autowired
	JdbcTemplate jdbc;

	@Test
	void demoBusinessesArePublicWithTheirServices() throws Exception {
		await().atMost(Duration.ofSeconds(15))
			.untilAsserted(() -> mvc.perform(get("/providers").param("q", "Garage Ennour"))
				.andExpect(jsonPath("$.page.totalElements").value(1))
				.andExpect(jsonPath("$.content[0].services.length()").value(3)));
		mvc.perform(get("/providers").param("governorate", "Nabeul"))
			.andExpect(jsonPath("$.content[*].name", org.hamcrest.Matchers.hasItem("Cap Bon Batteries")));
	}

	@Test
	void demoAccountsCanSignIn() throws Exception {
		for (String email : new String[] { "client@demo.autocare.tn", "garage.ennour@demo.autocare.tn" }) {
			mvc.perform(post("/auth/c/login").contentType(MediaType.APPLICATION_JSON)
				.content("{\"email\":\"" + email + "\",\"password\":\"Demo@123456\"}")).andExpect(status().isOk());
		}
		mvc.perform(post("/auth/c/login").contentType(MediaType.APPLICATION_JSON)
			.content("{\"email\":\"admin@demo.autocare.tn\",\"password\":\"Demo@123456\",\"scope\":\"backoffice\"}"))
			.andExpect(status().isOk());
	}

	/**
	 * A restart puts the configured password back on demo accounts whose password
	 * changed.
	 */
	@Test
	void aRestartSetsTheDemoPasswordAgain() throws Exception {
		jdbc.update("update auth.users set password_hash = 'x' where email = 'cliente@demo.autocare.tn'");
		for (ApplicationRunner runner : runners) {
			if (runner.getClass().getSimpleName().startsWith("DemoAccounts")) {
				runner.run(new DefaultApplicationArguments());
			}
		}
		mvc.perform(post("/auth/c/login").contentType(MediaType.APPLICATION_JSON)
			.content("{\"email\":\"cliente@demo.autocare.tn\",\"password\":\"Demo@123456\"}"))
			.andExpect(status().isOk());
	}

	@Test
	void webSignUpNeedsTheTurnstileToken() throws Exception {
		mvc.perform(get("/auth/captcha"))
			.andExpect(jsonPath("$.provider").value("turnstile"))
			.andExpect(jsonPath("$.siteKey").value("test-site-key"));
		mvc.perform(post("/auth/c/register").contentType(MediaType.APPLICATION_JSON)
			.content("{\"email\":\"bot@example.com\",\"password\":\"Secret@1234\",\"fullName\":\"Bot\"}"))
			.andExpect(status().isBadRequest())
			.andExpect(jsonPath("$.code").value("CAPTCHA_FAILED"));
	}

	/**
	 * The bookings need the garages' services, which arrive after the first start
	 * (event): a second start creates them. Garage Ennour then shows every status.
	 */
	@Test
	void demoBookingsFillBothApps() throws Exception {
		await().atMost(Duration.ofSeconds(15))
			.untilAsserted(() -> mvc.perform(get("/providers").param("q", "Garage Ennour"))
				.andExpect(jsonPath("$.content[0].services.length()").value(3)));
		for (ApplicationRunner runner : runners) {
			if (runner.getClass().getSimpleName().startsWith("Demo")) {
				runner.run(new DefaultApplicationArguments());
				runner.run(new DefaultApplicationArguments());
			}
		}

		String client = token("client@demo.autocare.tn");
		mvc.perform(get("/vehicles").header("Authorization", client)).andExpect(jsonPath("$.length()").value(1));
		mvc.perform(get("/service-requests").header("Authorization", client))
			.andExpect(jsonPath("$.page.totalElements").value(5));
		mvc.perform(get("/vehicles").header("Authorization", token("cliente@demo.autocare.tn")))
			.andExpect(jsonPath("$.length()").value(2));

		String garage = token("garage.ennour@demo.autocare.tn");
		String mine = mvc.perform(get("/organizations/mine").header("Authorization", garage))
			.andReturn()
			.getResponse()
			.getContentAsString();
		Integer organizationId = JsonPath.read(mine, "$[0].organization.id");
		mvc.perform(get("/organizations/{id}/service-requests/counts", organizationId).header("Authorization", garage))
			.andExpect(jsonPath("$.PENDING").value(3))
			.andExpect(jsonPath("$.CONFIRMED").value(1))
			.andExpect(jsonPath("$.IN_PROGRESS").value(1))
			.andExpect(jsonPath("$.COMPLETED").value(1));
	}

	private String token(String email) throws Exception {
		String body = mvc
			.perform(post("/auth/h/login").contentType(MediaType.APPLICATION_JSON)
				.content("{\"email\":\"" + email + "\",\"password\":\"Demo@123456\"}"))
			.andExpect(status().isOk())
			.andReturn()
			.getResponse()
			.getContentAsString();
		return "Bearer " + JsonPath.read(body, "$.accessToken");
	}

}
