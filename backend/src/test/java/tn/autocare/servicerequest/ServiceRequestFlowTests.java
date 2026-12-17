package tn.autocare.servicerequest;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.nullValue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;
import java.util.UUID;

import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

import com.jayway.jsonpath.JsonPath;

import tn.autocare.TestAccounts;
import tn.autocare.TestcontainersConfiguration;

@Tag("integration")
@SpringBootTest
@AutoConfigureMockMvc
@Import(TestcontainersConfiguration.class)
class ServiceRequestFlowTests {

	static final LocalDate TOMORROW = LocalDate.now(ZoneId.of("Africa/Tunis")).plusDays(1);

	@Autowired
	MockMvc mvc;

	@Autowired
	JdbcTemplate jdbc;

	@Test
	void clientAndProviderWorkARequestToCompletion() throws Exception {
		String owner = register("Garage Owner");
		String orgId = createProvider(owner, true);
		String vidange = catalogServiceId("Vidange");
		call(owner,
				post("/organizations/" + orgId + "/services")
					.content("{\"serviceId\":\"" + vidange + "\",\"atHome\":true,\"indicativePrice\":\"60.000\"}"))
			.andExpect(status().isCreated());

		String client = register("Client Demande");
		String vehicle = createVehicle(client);
		String body = request(orgId, vidange, vehicle, "HOME", null, TOMORROW);
		call(client, post("/service-requests").content(body))
			.andExpect(jsonPath("$.code").value("SERVICE_REQUEST_LOCATION_REQUIRED"));
		call(client,
				post("/service-requests")
					.content(request(orgId, vidange, vehicle, "HOME", "La Marsa", TOMORROW.minusDays(3))))
			.andExpect(jsonPath("$.code").value("SERVICE_REQUEST_DATE_INVALID"));
		call(client,
				post("/service-requests")
					.content(request(orgId, catalogServiceId("Freinage"), vehicle, "AT_PROVIDER", null, TOMORROW)))
			.andExpect(jsonPath("$.code").value("SERVICE_REQUEST_SERVICE_NOT_OFFERED"));

		String created = body(call(client,
				post("/service-requests")
					.content(request(orgId, vidange, vehicle, "HOME", "12 rue de Carthage, La Marsa", TOMORROW)))
			.andExpect(status().isCreated())
			.andExpect(jsonPath("$.status").value("PENDING"))
			.andExpect(jsonPath("$.service.name").value("Vidange"))
			.andExpect(jsonPath("$.customer").doesNotExist()));
		String requestId = JsonPath.read(created, "$.id");
		String base = "/organizations/" + orgId + "/service-requests";

		call(register("Curieux"), get("/service-requests/" + requestId)).andExpect(status().isNotFound());
		call(client, post(base + "/" + requestId + "/confirm")).andExpect(status().isForbidden());

		call(owner, get(base + "?status=PENDING")).andExpect(jsonPath("$.page.totalElements").value(1))
			.andExpect(jsonPath("$.content[0].customer.fullName").value("Client Demande"));
		call(owner, post(base + "/" + requestId + "/confirm")).andExpect(jsonPath("$.status").value("CONFIRMED"));
		call(owner, post(base + "/" + requestId + "/start")).andExpect(jsonPath("$.status").value("IN_PROGRESS"));
		call(client, post("/service-requests/" + requestId + "/cancel"))
			.andExpect(jsonPath("$.code").value("SERVICE_REQUEST_STATUS_INVALID"));
		call(owner, post(base + "/" + requestId + "/complete").content(
				"{\"mileage\":91000,\"result\":\"Vidange 5W30 + filtre\",\"recommendations\":\"Plaquettes à surveiller\"}"))
			.andExpect(jsonPath("$.status").value("COMPLETED"))
			.andExpect(jsonPath("$.completedAt").exists());

		call(client, get("/vehicles/" + vehicle)).andExpect(jsonPath("$.mileage").value(91000));
		List<String> actors = JsonPath.read(body(call(client, get("/service-requests/" + requestId + "/history"))),
				"$[*].actor");
		org.assertj.core.api.Assertions.assertThat(actors)
			.containsExactly("CLIENT", "PROVIDER", "PROVIDER", "PROVIDER");
		call(owner, get(base + "/counts")).andExpect(jsonPath("$.COMPLETED").value(1));
	}

	@Test
	void unapprovedProvidersAndRejectionsAreHandled() throws Exception {
		String owner = register("Garage Pending");
		String pendingOrg = createProvider(owner, false);
		String approvedOrg = createProvider(owner, true);
		String vidange = catalogServiceId("Vidange");
		for (String org : List.of(pendingOrg, approvedOrg)) {
			call(owner, post("/organizations/" + org + "/services")
				.content("{\"serviceId\":\"" + vidange + "\",\"atHome\":false}"));
		}
		String client = register("Client Refus");
		String vehicle = createVehicle(client);
		call(client,
				post("/service-requests").content(request(pendingOrg, vidange, vehicle, "AT_PROVIDER", null, TOMORROW)))
			.andExpect(jsonPath("$.code").value("SERVICE_REQUEST_PROVIDER_UNAVAILABLE"));

		String first = JsonPath
			.read(body(
					call(client,
							post("/service-requests")
								.content(request(approvedOrg, vidange, vehicle, "AT_PROVIDER", null, TOMORROW)))),
					"$.id");
		String base = "/organizations/" + approvedOrg + "/service-requests/";
		call(owner, post(base + first + "/reject").content("{\"reason\":\"\"}")).andExpect(status().isBadRequest());
		call(owner, post(base + first + "/reject").content("{\"reason\":\"Complet ce jour-là\"}"))
			.andExpect(jsonPath("$.rejectionReason").value("Complet ce jour-là"));

		String second = JsonPath
			.read(body(
					call(client,
							post("/service-requests")
								.content(request(approvedOrg, vidange, vehicle, "AT_PROVIDER", null, TOMORROW)))),
					"$.id");
		call(client, post("/service-requests/" + second + "/cancel").content("{\"reason\":\"Plus besoin\"}"))
			.andExpect(jsonPath("$.status").value("CANCELLED"));
		call(client, get("/service-requests?status=CANCELLED")).andExpect(jsonPath("$.page.totalElements").value(1));
	}

	@Test
	void providerQuotesAndTheClientAcceptsOrDeclines() throws Exception {
		String owner = register("Garage Devis");
		String orgId = createProvider(owner, true);
		String freinage = catalogServiceId("Freinage");
		call(owner, post("/organizations/" + orgId + "/services")
			.content("{\"serviceId\":\"" + freinage + "\",\"atHome\":false}")).andExpect(status().isCreated());
		String client = register("Client Devis");
		String vehicle = createVehicle(client);
		String requestId = JsonPath.read(body(call(client,
				post("/service-requests").content(request(orgId, freinage, vehicle, "AT_PROVIDER", null, TOMORROW)))),
				"$.id");
		String quote = "/organizations/" + orgId + "/service-requests/" + requestId + "/quote";
		String mine = "/service-requests/" + requestId;

		call(client, post(mine + "/quote/accept")).andExpect(status().isConflict())
			.andExpect(jsonPath("$.code").value("QUOTE_NOT_PENDING"));
		call(client, post(quote).content("{\"amount\":\"120.500\"}")).andExpect(status().isForbidden());
		call(owner, post(quote).content("{\"amount\":\"-1\"}")).andExpect(status().isBadRequest());
		call(owner, post(quote).content("{\"amount\":\"120.500\",\"note\":\"Plaquettes avant\"}"))
			.andExpect(jsonPath("$.quote.amount").value("120.500"))
			.andExpect(jsonPath("$.quote.status").value("SENT"));
		call(client, post(mine + "/quote/decline")).andExpect(jsonPath("$.quote.status").value("DECLINED"))
			.andExpect(jsonPath("$.status").value("PENDING"));
		call(owner, post(quote).content("{\"amount\":\"99.000\"}")).andExpect(jsonPath("$.quote.status").value("SENT"));
		call(client, post(mine + "/quote/accept")).andExpect(jsonPath("$.status").value("CONFIRMED"))
			.andExpect(jsonPath("$.quote.status").value("ACCEPTED"))
			.andExpect(jsonPath("$.quote.amount").value("99.000"));
		call(owner, post(quote).content("{\"amount\":\"80.000\"}")).andExpect(status().isConflict())
			.andExpect(jsonPath("$.code").value("QUOTE_NOT_ALLOWED"));
		call(client, get(mine + "/history")).andExpect(jsonPath("$[1].note").value("Devis accepté"));
		call(owner, get("/organizations/" + orgId + "/service-requests/insights?weeks=4"))
			.andExpect(jsonPath("$.weeks.length()").value(4))
			.andExpect(jsonPath("$.weeks[3].created").value(1))
			.andExpect(jsonPath("$.received").value(1))
			.andExpect(jsonPath("$.acceptRate").value(1.0))
			.andExpect(jsonPath("$.acceptedQuotes").value("99.000"))
			.andExpect(jsonPath("$.topServices[0].name").value("Freinage"));
		call(client, get("/organizations/" + orgId + "/service-requests/insights")).andExpect(status().isForbidden());
	}

	@Test
	void clientAndGarageChatOnARequestUntilItIsClosed() throws Exception {
		String owner = register("Garage Chat");
		String orgId = createProvider(owner, true);
		String vidange = catalogServiceId("Vidange");
		call(owner, post("/organizations/" + orgId + "/services")
			.content("{\"serviceId\":\"" + vidange + "\",\"atHome\":false}")).andExpect(status().isCreated());
		String client = register("Client Chat");
		String vehicle = createVehicle(client);
		String requestId = JsonPath.read(body(call(client,
				post("/service-requests").content(request(orgId, vidange, vehicle, "AT_PROVIDER", null, TOMORROW)))),
				"$.id");
		String mine = "/service-requests/" + requestId + "/messages";
		String theirs = "/organizations/" + orgId + "/service-requests/" + requestId + "/messages";

		call(client, post(mine).content("{\"body\":\"  \"}")).andExpect(status().isBadRequest());
		call(register("Curieux Chat"), get(mine)).andExpect(status().isNotFound());
		call(client, post(mine).content("{\"body\":\"Bonjour, 9h ça vous va ?\"}")).andExpect(status().isCreated())
			.andExpect(jsonPath("$.side").value("CLIENT"))
			.andExpect(jsonPath("$.mine").value(true));
		call(owner, post(theirs).content("{\"body\":\"Oui, à demain.\"}")).andExpect(status().isCreated());

		call(owner, get(theirs)).andExpect(jsonPath("$.length()").value(2))
			.andExpect(jsonPath("$[0].authorName").value("Client Chat"))
			.andExpect(jsonPath("$[0].mine").value(false))
			.andExpect(jsonPath("$[1].mine").value(true));
		call(client, get(mine)).andExpect(jsonPath("$[1].side").value("PROVIDER"))
			.andExpect(jsonPath("$[1].authorName").doesNotExist())
			.andExpect(jsonPath("$[1].body").value("Oui, à demain."));

		call(client, post("/service-requests/" + requestId + "/cancel")).andExpect(status().isOk());
		call(owner, post(theirs).content("{\"body\":\"Dommage\"}")).andExpect(status().isConflict())
			.andExpect(jsonPath("$.code").value("SERVICE_REQUEST_CHAT_CLOSED"));
	}

	@Test
	void clientsBookFreeSlotsOnly() throws Exception {
		String owner = register("Garage Creneaux");
		String orgId = createProvider(owner, true);
		String vidange = catalogServiceId("Vidange");
		call(owner, post("/organizations/" + orgId + "/services")
			.content("{\"serviceId\":\"" + vidange + "\",\"atHome\":false}")).andExpect(status().isCreated());
		String days = "\"mon\":\"09:00-11:00\",\"tue\":\"09:00-11:00\",\"wed\":\"09:00-11:00\",\"thu\":\"09:00-11:00\","
				+ "\"fri\":\"09:00-11:00\",\"sat\":\"09:00-11:00\",\"sun\":\"09:00-11:00\"";
		call(owner,
				put("/organizations/" + orgId + "/schedule")
					.content("{\"workingHours\":{\"mon\":\"9h-11h\"},\"slotMinutes\":60,\"slotCapacity\":1}"))
			.andExpect(status().isBadRequest())
			.andExpect(jsonPath("$.code").value("ORGANIZATION_SCHEDULE_INVALID"));
		call(owner,
				put("/organizations/" + orgId + "/schedule")
					.content("{\"workingHours\":{" + days + "},\"slotMinutes\":60,\"slotCapacity\":1}"))
			.andExpect(jsonPath("$.slotCapacity").value(1));

		String slots = "/providers/" + orgId + "/slots?date=" + TOMORROW;
		mvc.perform(get(slots))
			.andExpect(jsonPath("$.length()").value(2))
			.andExpect(jsonPath("$[0].time").value("09:00:00"))
			.andExpect(jsonPath("$[0].remaining").value(1));

		String client = register("Client Creneau");
		String vehicle = createVehicle(client);
		String booking = request(orgId, vidange, vehicle, "AT_PROVIDER", null, TOMORROW);
		call(client, post("/service-requests").content(booking.replace("}", ",\"desiredTime\":\"09:00\"}")))
			.andExpect(status().isCreated());
		mvc.perform(get(slots)).andExpect(jsonPath("$[0].remaining").value(0));
		call(client, post("/service-requests").content(booking.replace("}", ",\"desiredTime\":\"09:00\"}")))
			.andExpect(status().isConflict())
			.andExpect(jsonPath("$.code").value("SERVICE_REQUEST_SLOT_UNAVAILABLE"));
		call(client, post("/service-requests").content(booking.replace("}", ",\"desiredTime\":\"12:00\"}")))
			.andExpect(jsonPath("$.code").value("SERVICE_REQUEST_SLOT_UNAVAILABLE"));
		call(client, post("/service-requests").content(booking.replace("}", ",\"desiredTime\":\"10:00\"}")))
			.andExpect(status().isCreated());
	}

	@Test
	void garageGivesJobsToTeamMembers() throws Exception {
		String owner = register("Garage Equipe");
		String orgId = createProvider(owner, true);
		String vidange = catalogServiceId("Freinage");
		call(owner, post("/organizations/" + orgId + "/services")
			.content("{\"serviceId\":\"" + vidange + "\",\"atHome\":false}")).andExpect(status().isCreated());
		String client = register("Client Equipe");
		String requestId = JsonPath.read(
				body(call(client,
						post("/service-requests")
							.content(request(orgId, vidange, createVehicle(client), "AT_PROVIDER", null, TOMORROW)))),
				"$.id");

		String techEmail = UUID.randomUUID() + "@example.com";
		String tech = registerAs(techEmail, "Tech Equipe");
		String techId = JsonPath.read(body(call(tech, get("/me"))), "$.id");
		String outsider = register("Pas Membre");
		String outsiderId = JsonPath.read(body(call(outsider, get("/me"))), "$.id");
		call(owner,
				post("/organizations/" + orgId + "/members")
					.content("{\"email\":\"" + techEmail + "\",\"roleKey\":\"PROVIDER_TECHNICIAN\"}"))
			.andExpect(status().isCreated());

		String base = "/organizations/" + orgId + "/service-requests";
		String assignee = base + "/" + requestId + "/assignee";
		call(owner, put(assignee).content("{\"userId\":\"" + outsiderId + "\"}")).andExpect(status().isBadRequest());
		call(owner, put(assignee).content("{\"userId\":\"" + techId + "\"}"))
			.andExpect(jsonPath("$.assignee.id").value(techId))
			.andExpect(jsonPath("$.assignee.fullName").value("Tech Equipe"));
		// A technician cannot hand out jobs, but sees the ones given to them.
		call(tech, put(assignee).content("{\"userId\":null}")).andExpect(status().isForbidden());
		call(tech, get(base + "?assignedToMe=true")).andExpect(jsonPath("$.page.totalElements").value(1))
			.andExpect(jsonPath("$.content[0].id").value(requestId));
		call(owner, get(base + "?assignedToMe=true")).andExpect(jsonPath("$.page.totalElements").value(0));
		call(client, get("/service-requests/" + requestId)).andExpect(jsonPath("$.assignee").value(nullValue()));

		String notifications = "[]";
		for (int i = 0; i < 50 && !notifications.contains("SERVICE_REQUEST_ASSIGNED"); i++) {
			Thread.sleep(100);
			notifications = body(call(tech, get("/notifications")));
		}
		assertThat(notifications).contains("SERVICE_REQUEST_ASSIGNED");

		call(owner, put(assignee).content("{\"userId\":null}")).andExpect(jsonPath("$.assignee").value(nullValue()));
		call(owner, post(base + "/" + requestId + "/reject").content("{\"reason\":\"Complet\"}"))
			.andExpect(status().isOk());
		call(owner, put(assignee).content("{\"userId\":\"" + techId + "\"}"))
			.andExpect(jsonPath("$.code").value("SERVICE_REQUEST_STATUS_INVALID"));
	}

	@Test
	void garageBooksWalkInsThatHoldSlotsButHaveNoAppCustomer() throws Exception {
		String owner = register("Garage Comptoir");
		String orgId = createProvider(owner, true);
		String freinage = catalogServiceId("Freinage");
		call(owner, post("/organizations/" + orgId + "/services")
			.content("{\"serviceId\":\"" + freinage + "\",\"atHome\":false}")).andExpect(status().isCreated());
		// Default hours are Monday to Saturday, one car per hour.
		LocalDate day = TOMORROW.getDayOfWeek() == java.time.DayOfWeek.SUNDAY ? TOMORROW.plusDays(1) : TOMORROW;
		String base = "/organizations/" + orgId + "/service-requests";
		String walkIn = "{\"serviceId\":\"" + freinage + "\",\"desiredDate\":\"" + day
				+ "\",\"desiredTime\":\"10:00\",\"customerName\":\"Hedi B.\",\"customerPhone\":\"22111222\","
				+ "\"vehicle\":\"Kia Rio\",\"plate\":\"200 TU 1\"}";

		call(owner,
				post(base + "/walk-ins").content(
						"{\"serviceId\":\"" + freinage + "\",\"desiredDate\":\"" + day + "\",\"vehicle\":\"Kia Rio\"}"))
			.andExpect(status().isBadRequest());
		String client = register("Client Comptoir");
		call(client, post(base + "/walk-ins").content(walkIn)).andExpect(status().isForbidden());
		String walkInId = JsonPath
			.read(body(call(owner, post(base + "/walk-ins").content(walkIn)).andExpect(status().isCreated())
				.andExpect(jsonPath("$.walkIn").value(true))
				.andExpect(jsonPath("$.status").value("CONFIRMED"))
				.andExpect(jsonPath("$.customer.fullName").value("Hedi B."))
				.andExpect(jsonPath("$.customer.phone").value("22111222"))
				.andExpect(jsonPath("$.vehicle.brand").value("Kia Rio"))
				.andExpect(jsonPath("$.vehicle.plate").value("200 TU 1"))), "$.id");

		// The walk-in holds its slot: an app booking at the same hour is refused.
		String clientBooking = "{\"organizationId\":\"" + orgId + "\",\"serviceId\":\"" + freinage
				+ "\",\"vehicleId\":\"" + createVehicle(client) + "\",\"desiredDate\":\"" + day
				+ "\",\"desiredTime\":\"10:00\",\"locationType\":\"AT_PROVIDER\"}";
		call(client, post("/service-requests").content(clientBooking)).andExpect(status().isConflict())
			.andExpect(jsonPath("$.code").value("SERVICE_REQUEST_SLOT_UNAVAILABLE"));

		call(owner, post(base + "/" + walkInId + "/messages").content("{\"body\":\"Bonjour\"}"))
			.andExpect(jsonPath("$.code").value("SERVICE_REQUEST_CHAT_CLOSED"));
		call(owner, post(base + "/" + walkInId + "/start")).andExpect(jsonPath("$.status").value("IN_PROGRESS"));
		call(owner, post(base + "/" + walkInId + "/complete").content("{\"result\":\"Plaquettes changées\"}"))
			.andExpect(jsonPath("$.status").value("COMPLETED"));
		call(owner, get(base + "/" + walkInId + "/history")).andExpect(jsonPath("$.length()").value(3));

		// A no-show is cancelled by the garage; client bookings stay the client's to
		// cancel.
		String noShow = JsonPath.read(body(call(owner,
				post(base + "/walk-ins").content(walkIn.replace("10:00", "11:00").replace("Hedi B.", "Sonia M.")))),
				"$.id");
		call(owner, post(base + "/" + noShow + "/cancel").content("{\"reason\":\"Pas venue\"}"))
			.andExpect(jsonPath("$.status").value("CANCELLED"));
		String appBooking = JsonPath.read(
				body(call(client, post("/service-requests").content(clientBooking.replace("10:00", "12:00")))), "$.id");
		call(owner, post(base + "/" + appBooking + "/cancel")).andExpect(status().isConflict());
		call(client, get("/service-requests")).andExpect(jsonPath("$.page.totalElements").value(1));
	}

	@Test
	void bookingAndGarageSignUpWaitForAConfirmedEmail() throws Exception {
		String owner = register("Garage Confirme");
		String orgId = createProvider(owner, true);
		String vidange = catalogServiceId("Vidange");
		call(owner, post("/organizations/" + orgId + "/services")
			.content("{\"serviceId\":\"" + vidange + "\",\"atHome\":false}")).andExpect(status().isCreated());

		// Signed up but the e-mail is not confirmed yet: adding a car is fine, booking or
		// registering a garage is not.
		String signUp = body(mvc.perform(post("/auth/c/register").contentType(MediaType.APPLICATION_JSON)
			.content("{\"email\":\"" + UUID.randomUUID()
					+ "@example.com\",\"password\":\"Secret@1234\",\"fullName\":\"Pas Confirme\"}")));
		String client = "Bearer " + JsonPath.read(signUp, "$.accessToken");
		String vehicle = createVehicle(client);
		String booking = request(orgId, vidange, vehicle, "AT_PROVIDER", null, TOMORROW);
		call(client, post("/service-requests").content(booking)).andExpect(status().isForbidden())
			.andExpect(jsonPath("$.code").value("EMAIL_NOT_VERIFIED"));
		call(client, post("/organizations").content(
				"{\"name\":\"Garage Pressé\",\"type\":\"PROVIDER\",\"phone\":\"71000000\",\"governorate\":\"Tunis\",\"city\":\"Tunis\"}"))
			.andExpect(status().isForbidden())
			.andExpect(jsonPath("$.code").value("EMAIL_NOT_VERIFIED"));

		TestAccounts.confirmEmail(jdbc, signUp);
		call(client, post("/service-requests").content(booking)).andExpect(status().isCreated());
	}

	private String registerAs(String email, String name) throws Exception {
		String body = body(mvc.perform(post("/auth/c/register").contentType(MediaType.APPLICATION_JSON)
			.content("{\"email\":\"" + email + "\",\"password\":\"Secret@1234\",\"fullName\":\"" + name + "\"}")));
		TestAccounts.confirmEmail(jdbc, body);
		return "Bearer " + JsonPath.read(body, "$.accessToken");
	}

	private static String request(String org, String service, String vehicle, String location, String address,
			LocalDate date) {
		return "{\"organizationId\":\"" + org + "\",\"serviceId\":\"" + service + "\",\"vehicleId\":\"" + vehicle
				+ "\",\"desiredDate\":\"" + date + "\",\"locationType\":\"" + location + "\""
				+ (address == null ? "" : ",\"location\":\"" + address + "\"") + "}";
	}

	private String createProvider(String owner, boolean approve) throws Exception {
		String org = body(call(owner, post("/organizations").content("{\"name\":\"Garage "
				+ UUID.randomUUID().toString().substring(0, 6)
				+ "\",\"type\":\"PROVIDER\",\"phone\":\"71000000\",\"governorate\":\"Tunis\",\"city\":\"La Marsa\"}")));
		String orgId = JsonPath.read(org, "$.organization.id");
		if (approve) {
			call(admin(), post("/admin/organizations/" + orgId + "/approve")).andExpect(status().isOk());
		}
		return orgId;
	}

	private String createVehicle(String token) throws Exception {
		return JsonPath.read(body(call(token, post("/vehicles").content(
				"{\"brand\":\"Peugeot\",\"model\":\"208\",\"year\":2021,\"fuelType\":\"ESSENCE\",\"mileage\":80000}"))),
				"$.id");
	}

	private String catalogServiceId(String name) throws Exception {
		List<String> ids = JsonPath.read(body(mvc.perform(get("/catalog/services"))),
				"$[?(@.name == '" + name + "')].id");
		return ids.getFirst();
	}

	private ResultActions call(String token, MockHttpServletRequestBuilder request) throws Exception {
		return mvc.perform(request.header("Authorization", token).contentType(MediaType.APPLICATION_JSON));
	}

	private static String body(ResultActions result) throws Exception {
		return result.andReturn().getResponse().getContentAsString();
	}

	private String register(String name) throws Exception {
		String body = body(mvc.perform(post("/auth/c/register").contentType(MediaType.APPLICATION_JSON)
			.content("{\"email\":\"" + UUID.randomUUID() + "@example.com\",\"password\":\"Secret@1234\",\"fullName\":\""
					+ name + "\"}")));
		TestAccounts.confirmEmail(jdbc, body);
		return "Bearer " + JsonPath.read(body, "$.accessToken");
	}

	private String admin() throws Exception {
		String body = body(mvc.perform(post("/auth/c/login").contentType(MediaType.APPLICATION_JSON)
			.content("{\"email\":\"admin@autocare.tn\",\"password\":\"Admin@123456\",\"scope\":\"backoffice\"}")));
		return "Bearer " + JsonPath.read(body, "$.accessToken");
	}

}
