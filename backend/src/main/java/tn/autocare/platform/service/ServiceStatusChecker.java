package tn.autocare.platform.service;

import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

import org.springframework.beans.factory.ObjectProvider;
import org.springframework.core.env.Environment;
import org.springframework.data.redis.connection.RedisConnection;
import org.springframework.data.redis.connection.RedisConnectionFactory;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.JavaMailSenderImpl;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

import lombok.extern.slf4j.Slf4j;
import tn.autocare.platform.dto.ConfigurationItemResponse;
import tn.autocare.platform.dto.ServiceCheckResponse;
import tn.autocare.platform.dto.ServiceStatusResponse;
import tn.autocare.shared.storage.ObjectStorage;

/**
 * Checks, on demand, each service the API depends on, and which optional integrations the
 * server's environment turns on. Values of the settings never leave the server.
 */
@Slf4j
@Component
public class ServiceStatusChecker {

	private final JdbcTemplate jdbc;

	private final RedisConnectionFactory redis;

	private final ObjectStorage storage;

	private final ObjectProvider<JavaMailSender> mailSender;

	private final Environment env;

	private final RestClient http;

	ServiceStatusChecker(JdbcTemplate jdbc, RedisConnectionFactory redis, ObjectStorage storage,
			ObjectProvider<JavaMailSender> mailSender, Environment env, RestClient.Builder builder) {
		this.jdbc = jdbc;
		this.redis = redis;
		this.storage = storage;
		this.mailSender = mailSender;
		this.env = env;
		SimpleClientHttpRequestFactory requestFactory = new SimpleClientHttpRequestFactory();
		requestFactory.setConnectTimeout(Duration.ofSeconds(3));
		requestFactory.setReadTimeout(Duration.ofSeconds(5));
		this.http = builder.requestFactory(requestFactory).build();
	}

	public ServiceStatusResponse checkServices() {
		List<ServiceCheckResponse> services = new ArrayList<>();
		services.add(check("database", "Base de données (PostgreSQL)",
				() -> jdbc.queryForObject("select 1", Integer.class)));
		services.add(check("redis", "Cache (Redis)", () -> {
			try (RedisConnection connection = redis.getConnection()) {
				connection.ping();
			}
		}));
		services.add(check("storage", "Fichiers (MinIO / S3)", storage::checkObjectStorage));
		JavaMailSender sender = mailSender.getIfAvailable();
		services.add(sender instanceof JavaMailSenderImpl smtp ? check("smtp", "E-mail (SMTP)", smtp::testConnection)
				: off("smtp", "E-mail (SMTP)", "Aucun serveur SMTP configuré"));
		if (env.getProperty("autocare.assistant.enabled", Boolean.class, false)) {
			String url = env.getProperty("autocare.assistant.url", "");
			services.add(check("assistant", "Assistant IA (ai-service)",
					() -> http.get().uri(url + "/health").retrieve().toBodilessEntity()));
		}
		else {
			services.add(off("assistant", "Assistant IA (ai-service)", "ASSISTANT_ENABLED=false"));
		}
		return new ServiceStatusResponse(Instant.now(), services, configuration());
	}

	private List<ConfigurationItemResponse> configuration() {
		return List.of(
				item("google", "Connexion Google", "Connexion", "autocare.oauth.google.client-id",
						"GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET"),
				item("facebook", "Connexion Facebook", "Connexion", "autocare.oauth.facebook.client-id",
						"FACEBOOK_CLIENT_ID, FACEBOOK_CLIENT_SECRET"),
				item("github", "Connexion GitHub", "Connexion", "autocare.oauth.github.client-id",
						"GITHUB_CLIENT_ID, GITHUB_CLIENT_SECRET"),
				item("apple", "Connexion Apple", "Connexion", "autocare.oauth.apple.client-ids", "APPLE_CLIENT_IDS"),
				item("turnstile", "Anti-robot Turnstile", "Sécurité", "autocare.turnstile.secret-key",
						"TURNSTILE_SITE_KEY, TURNSTILE_SECRET_KEY"),
				new ConfigurationItemResponse("sms", "SMS (Twilio)", "Messages",
						"twilio".equalsIgnoreCase(env.getProperty("autocare.sms.provider", "log"))
								&& filled("autocare.sms.twilio.auth-token"),
						"SMS_PROVIDER=twilio, TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_FROM_NUMBER"),
				item("telegram", "Bot Telegram", "Messages", "autocare.telegram.bot-token",
						"TELEGRAM_BOT_TOKEN, TELEGRAM_BOT_USERNAME"),
				new ConfigurationItemResponse("push", "Notifications push (Expo)", "Messages",
						env.getProperty("autocare.push.enabled", Boolean.class, true),
						"PUSH_ENABLED, EXPO_ACCESS_TOKEN"),
				new ConfigurationItemResponse("assistant", "Assistant IA", "Services",
						env.getProperty("autocare.assistant.enabled", Boolean.class, false),
						"ASSISTANT_ENABLED, ASSISTANT_URL, ASSISTANT_INTERNAL_TOKEN"),
				new ConfigurationItemResponse("demo", "Comptes de démonstration", "Services",
						env.getProperty("autocare.demo.enabled", Boolean.class, false),
						"AUTOCARE_DEMO_ENABLED, AUTOCARE_DEMO_PASSWORD"));
	}

	private ConfigurationItemResponse item(String key, String label, String group, String property, String hint) {
		return new ConfigurationItemResponse(key, label, group, filled(property), hint);
	}

	private boolean filled(String property) {
		String value = env.getProperty(property);
		return value != null && !value.isBlank();
	}

	private static ServiceCheckResponse off(String key, String label, String detail) {
		return new ServiceCheckResponse(key, label, "OFF", null, detail);
	}

	private static ServiceCheckResponse check(String key, String label, Probe probe) {
		long start = System.nanoTime();
		try {
			probe.run();
			return new ServiceCheckResponse(key, label, "UP", (System.nanoTime() - start) / 1_000_000, null);
		}
		catch (Exception ex) {
			log.warn("Service check {} failed: {}", key, ex.getMessage());
			return new ServiceCheckResponse(key, label, "DOWN", (System.nanoTime() - start) / 1_000_000,
					ex.getClass().getSimpleName() + (ex.getMessage() == null ? "" : ": " + ex.getMessage()));
		}
	}

	@FunctionalInterface
	private interface Probe {

		void run() throws Exception;

	}

}
