package tn.autocare.shared.demo;

import static org.awaitility.Awaitility.await;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.Duration;

import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;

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

}
