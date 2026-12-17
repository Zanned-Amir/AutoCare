package tn.autocare.shared.publicid;

import java.util.UUID;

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

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** Record ids cannot be guessed, and a leaked one opens nothing for someone else. */
@SpringBootTest
@AutoConfigureMockMvc
@Import(TestcontainersConfiguration.class)
class PublicIdFlowTests {

	@Autowired
	MockMvc mvc;

	@Autowired
	PublicIds publicIds;

	@Test
	void aTextIsStableAndCannotBeAltered() {
		String text = publicIds.encode(12);
		assertThat(text).hasSize(22).isEqualTo(publicIds.encode(12)).isNotEqualTo(publicIds.encode(13));
		assertThat(publicIds.decode(text)).isEqualTo(12);

		String altered = (text.charAt(0) == 'A' ? 'B' : 'A') + text.substring(1);
		for (String wrong : new String[] { altered, "12", "", "q".repeat(22), "!".repeat(22) }) {
			assertThatThrownBy(() -> publicIds.decode(wrong)).isInstanceOf(InvalidPublicIdException.class);
		}
	}

	@Test
	void plainNumbersAreRefusedAndTheOwnerCheckStays() throws Exception {
		String owner = register();
		String stranger = register();
		String vehicle = body(call(owner, post("/vehicles")
			.content("{\"brand\":\"Kia\",\"model\":\"Rio\",\"year\":2020,\"fuelType\":\"ESSENCE\",\"mileage\":1000}"))
			.andExpect(status().isCreated())
			.andExpect(jsonPath("$.mileage").value(1000)));
		String id = JsonPath.read(vehicle, "$.id");
		long number = publicIds.decode(id);

		call(owner, get("/vehicles/" + id)).andExpect(status().isOk());
		call(owner, get("/vehicles/" + number)).andExpect(status().isNotFound())
			.andExpect(jsonPath("$.code").value("RESOURCE_NOT_FOUND"));
		call(stranger, get("/vehicles/" + id)).andExpect(status().isNotFound());

		String service = JsonPath.read(body(mvc.perform(get("/catalog/services"))), "$[0].id");
		mvc.perform(get("/providers?serviceId=" + service)).andExpect(status().isOk());
		mvc.perform(get("/providers?serviceId=1")).andExpect(status().isNotFound());
		mvc.perform(get("/providers/ratings?organizationIds=1,2")).andExpect(status().isNotFound());
		mvc.perform(get("/providers/ratings?organizationIds=1&organizationIds=2")).andExpect(status().isNotFound());

		String symptom = JsonPath.read(body(call(owner, get("/diagnostics/symptoms"))), "$[0].id");
		call(owner,
				post("/diagnostics")
					.content("{\"symptomId\":\"" + symptom + "\",\"vehicleId\":" + number + ",\"answers\":{}}"))
			.andExpect(status().isBadRequest());
	}

	private String register() throws Exception {
		String email = "public-id-" + UUID.randomUUID() + "@example.com";
		String body = body(mvc
			.perform(post("/auth/h/register").contentType(MediaType.APPLICATION_JSON)
				.content("{\"email\":\"" + email + "\",\"password\":\"Passw0rd!\",\"fullName\":\"Test\"}"))
			.andExpect(status().isCreated()));
		return "Bearer " + JsonPath.read(body, "$.accessToken");
	}

	private ResultActions call(String token, MockHttpServletRequestBuilder request) throws Exception {
		return mvc.perform(request.header("Authorization", token).contentType(MediaType.APPLICATION_JSON));
	}

	private static String body(ResultActions result) throws Exception {
		return result.andReturn().getResponse().getContentAsString();
	}

}
