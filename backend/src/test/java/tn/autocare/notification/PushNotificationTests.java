package tn.autocare.notification;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.Mockito.after;
import static org.mockito.Mockito.reset;
import static org.mockito.Mockito.timeout;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.List;
import java.util.Set;
import java.util.UUID;

import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

import com.jayway.jsonpath.JsonPath;

import tn.autocare.TestcontainersConfiguration;
import tn.autocare.notification.repository.PushDeviceRepository;
import tn.autocare.notification.service.ExpoPushClient;
import tn.autocare.notification.service.NotificationDraft;
import tn.autocare.notification.service.NotificationService;
import tn.autocare.shared.publicid.PublicIds;

/** Phones register an Expo push token and get each new notification in their language. */
@SpringBootTest
@AutoConfigureMockMvc
@Import(TestcontainersConfiguration.class)
@TestPropertySource(properties = "autocare.push.enabled=true")
class PushNotificationTests {

	@Autowired
	PublicIds publicIds;

	@Autowired
	MockMvc mvc;

	@Autowired
	NotificationService notificationService;

	@Autowired
	PushDeviceRepository deviceRepository;

	@MockitoBean
	ExpoPushClient expo;

	@Test
	void pushesNewNotificationsToTheRegisteredPhoneInItsLanguage() throws Exception {
		String user = register();
		Long userId = userId(user);
		String token = "ExponentPushToken[" + UUID.randomUUID().toString().replace("-", "") + "]";

		call(user, post("/notifications/devices").content("{\"token\":\"not-a-token\",\"platform\":\"android\"}"))
			.andExpect(status().isBadRequest());
		call(user,
				post("/notifications/devices")
					.content("{\"token\":\"" + token + "\",\"platform\":\"android\",\"locale\":\"en\"}"))
			.andExpect(status().isNoContent());
		// Registering again (every app start) keeps one row.
		call(user,
				post("/notifications/devices")
					.content("{\"token\":\"" + token + "\",\"platform\":\"android\",\"locale\":\"en\"}"))
			.andExpect(status().isNoContent());
		assertThat(deviceRepository.findAllByUserId(userId)).hasSize(1);

		when(expo.send(anyList())).thenAnswer(inv -> List.of(new ExpoPushClient.Ticket(token, true, null)));
		notify(userId, "Garage Test");

		@SuppressWarnings("unchecked")
		ArgumentCaptor<List<ExpoPushClient.Message>> sent = ArgumentCaptor.forClass(List.class);
		verify(expo, timeout(5000)).send(sent.capture());
		ExpoPushClient.Message message = sent.getValue().get(0);
		assertThat(message.to()).isEqualTo(token);
		assertThat(message.title()).isEqualTo("Your business is approved");
		assertThat(message.body()).isEqualTo("Garage Test now appears in the search.");
		assertThat(message.data()).containsEntry("type", "ORGANIZATION_APPROVED");

		// Signed out on that phone: nothing more is sent to it.
		reset(expo);
		call(user, post("/notifications/devices/unregister").content("{\"token\":\"" + token + "\"}"))
			.andExpect(status().isNoContent());
		notify(userId, "Garage Test");
		verify(expo, after(1000).never()).send(anyList());
	}

	@Test
	void forgetsPhonesThatNoLongerAcceptNotifications() throws Exception {
		String user = register();
		Long userId = userId(user);
		String token = "ExponentPushToken[" + UUID.randomUUID().toString().replace("-", "") + "]";
		call(user, post("/notifications/devices").content("{\"token\":\"" + token + "\",\"platform\":\"ios\"}"))
			.andExpect(status().isNoContent());

		when(expo.send(anyList()))
			.thenAnswer(inv -> List.of(new ExpoPushClient.Ticket(token, false, "DeviceNotRegistered")));
		notify(userId, "Garage Test");

		verify(expo, timeout(5000)).send(anyList());
		long deadline = System.currentTimeMillis() + 5000;
		while (!deviceRepository.findAllByUserId(userId).isEmpty() && System.currentTimeMillis() < deadline) {
			Thread.sleep(100);
		}
		assertThat(deviceRepository.findAllByUserId(userId)).isEmpty();
	}

	private void notify(Long userId, String garage) {
		notificationService.sendNotification(NotificationDraft.translated("ORGANIZATION_APPROVED", List.of(garage),
				null, null, null, Set.of(userId)));
	}

	private Long userId(String token) throws Exception {
		return publicIds.decode(JsonPath.read(body(call(token, get("/me"))), "$.id"));
	}

	private ResultActions call(String token, MockHttpServletRequestBuilder request) throws Exception {
		return mvc.perform(request.header("Authorization", token).contentType(MediaType.APPLICATION_JSON));
	}

	private static String body(ResultActions result) throws Exception {
		return result.andReturn().getResponse().getContentAsString();
	}

	private String register() throws Exception {
		String body = body(mvc.perform(post("/auth/c/register").contentType(MediaType.APPLICATION_JSON)
			.content("{\"email\":\"" + UUID.randomUUID()
					+ "@example.com\",\"password\":\"Secret@1234\",\"fullName\":\"Push Test\"}")));
		return "Bearer " + JsonPath.read(body, "$.accessToken");
	}

}
