package tn.autocare.shared.publicid;

import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.convert.converter.Converter;
import org.springframework.format.FormatterRegistry;
import org.springframework.http.converter.HttpMessageConverters;
import org.springframework.http.converter.json.JacksonJsonHttpMessageConverter;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

import lombok.RequiredArgsConstructor;
import tools.jackson.databind.json.JsonMapper;

/**
 * Applies {@link PublicIds} at the edge of the API only: request and response bodies,
 * path variables and query parameters. Redis, Kafka and the AI service keep the real ids.
 * Every {@code Long} in a path or a query is an id.
 */
@Configuration
@EnableConfigurationProperties(PublicIdProperties.class)
@RequiredArgsConstructor
class PublicIdWebConfig implements WebMvcConfigurer {

	private final PublicIds publicIds;

	private final JsonMapper jsonMapper;

	@Override
	public void configureMessageConverters(HttpMessageConverters.ServerBuilder builder) {
		JsonMapper webMapper = jsonMapper.rebuild().addModule(new PublicIdModule(publicIds)).build();
		builder.withJsonConverter(new JacksonJsonHttpMessageConverter(webMapper));
	}

	@Override
	public void addFormatters(FormatterRegistry registry) {
		registry.addConverter(String.class, Long.class, (Converter<String, Long>) this::toId);
	}

	private Long toId(String text) {
		return text.isBlank() ? null : publicIds.decode(text.trim());
	}

}
