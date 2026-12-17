package tn.autocare.platform;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.UUID;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

import com.jayway.jsonpath.JsonPath;

import tn.autocare.TestcontainersConfiguration;

/** Backoffice "Paramètres" and "Développeur": details, switches, maintenance, status. */
@SpringBootTest
@AutoConfigureMockMvc
@Import(TestcontainersConfiguration.class)
class PlatformSettingsFlowTests {

	static final String ALL_ON = "{\"maintenanceMode\":false,\"signupsEnabled\":true,\"garageSignupsEnabled\":true,"
			+ "\"bookingsEnabled\":true,\"reviewsEnabled\":true,\"assistantEnabled\":true,\"emailsEnabled\":true}";

	@Autowired
	MockMvc mvc;

	@AfterEach
	void turnEverythingBackOn() throws Exception {
		call(admin(), put("/admin/developer/settings").content(ALL_ON)).andExpect(status().isOk());
	}

	@Test
	void anyoneReadsTheStatusAndOnlyStaffChangesIt() throws Exception {
		mvc.perform(get("/platform/status"))
			.andExpect(status().isOk())
			.andExpect(jsonPath("$.maintenance").value(false))
			.andExpect(jsonPath("$.features.garageSignups").value(true))
			.andExpect(jsonPath("$.general.platformName").isNotEmpty());

		String customer = register();
		call(customer, get("/admin/developer/settings")).andExpect(status().isForbidden());
		call(customer, get("/admin/settings/general")).andExpect(status().isForbidden());

		String admin = admin();
		call(admin,
				put("/admin/settings/general").content("{\"platformName\":\"AutoCare TN\",\"contactEmail\":"
						+ "\"contact@autocare.tn\",\"contactPhone\":\"+216 70 000 000\",\"defaultLocale\":\"fr\"}"))
			.andExpect(status().isOk())
			.andExpect(jsonPath("$.contactPhone").value("+216 70 000 000"));
		call(admin, put("/admin/settings/general").content("{\"platformName\":\"\",\"defaultLocale\":\"de\"}"))
			.andExpect(status().isBadRequest());
		mvc.perform(get("/platform/status")).andExpect(jsonPath("$.general.contactEmail").value("contact@autocare.tn"));
	}

	@Test
	void pausedSignUpsAreRefused() throws Exception {
		call(admin(),
				put("/admin/developer/settings")
					.content(ALL_ON.replace("\"signupsEnabled\":true", "\"signupsEnabled\":false")))
			.andExpect(status().isOk())
			.andExpect(jsonPath("$.signupsEnabled").value(false));

		mvc.perform(post("/auth/c/register").contentType(MediaType.APPLICATION_JSON)
			.content("{\"email\":\"" + UUID.randomUUID() + "@example.com\",\"password\":\"Secret@1234\","
					+ "\"fullName\":\"Trop Tôt\"}"))
			.andExpect(status().isServiceUnavailable())
			.andExpect(jsonPath("$.code").value("FEATURE_DISABLED"));
		mvc.perform(get("/platform/status")).andExpect(jsonPath("$.features.signups").value(false));
	}

	@Test
	void maintenanceStopsCustomersButNotStaff() throws Exception {
		String customer = register();
		String admin = admin();
		call(admin,
				put("/admin/developer/settings").content(ALL_ON.replace("\"maintenanceMode\":false",
						"\"maintenanceMode\":true,\"maintenanceMessage\":\"Retour à 14h\"")))
			.andExpect(status().isOk());

		call(customer, get("/vehicles")).andExpect(status().isServiceUnavailable())
			.andExpect(jsonPath("$.code").value("MAINTENANCE"));
		mvc.perform(get("/platform/status"))
			.andExpect(jsonPath("$.maintenance").value(true))
			.andExpect(jsonPath("$.maintenanceMessage").value("Retour à 14h"));
		call(admin, get("/admin/developer/settings")).andExpect(status().isOk());
	}

	@Test
	void serviceStatusChecksTheDatabase() throws Exception {
		call(admin(), get("/admin/developer/service-status")).andExpect(status().isOk())
			.andExpect(jsonPath("$.services[?(@.key=='database')].status").value("UP"))
			.andExpect(jsonPath("$.configuration[?(@.key=='google')].configured").exists());
	}

	private ResultActions call(String token, MockHttpServletRequestBuilder request) throws Exception {
		return mvc.perform(request.header("Authorization", token).contentType(MediaType.APPLICATION_JSON));
	}

	private String register() throws Exception {
		String body = mvc
			.perform(post("/auth/c/register").contentType(MediaType.APPLICATION_JSON)
				.content("{\"email\":\"" + UUID.randomUUID()
						+ "@example.com\",\"password\":\"Secret@1234\",\"fullName\":\"Client Réglages\"}"))
			.andExpect(status().isCreated())
			.andReturn()
			.getResponse()
			.getContentAsString();
		return "Bearer " + JsonPath.read(body, "$.accessToken");
	}

	private String admin() throws Exception {
		String body = mvc
			.perform(post("/auth/c/login").contentType(MediaType.APPLICATION_JSON)
				.content("{\"email\":\"admin@autocare.tn\",\"password\":\"Admin@123456\",\"scope\":\"backoffice\"}"))
			.andReturn()
			.getResponse()
			.getContentAsString();
		return "Bearer " + JsonPath.read(body, "$.accessToken");
	}

}
