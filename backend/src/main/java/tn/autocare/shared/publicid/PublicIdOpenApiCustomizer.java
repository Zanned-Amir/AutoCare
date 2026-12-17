package tn.autocare.shared.publicid;

import java.util.Map;

import org.springdoc.core.customizers.GlobalOpenApiCustomizer;
import org.springframework.stereotype.Component;

import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.media.Schema;
import io.swagger.v3.oas.models.media.StringSchema;

/** The docs show ids as the text the API really sends and accepts. */
@Component
class PublicIdOpenApiCustomizer implements GlobalOpenApiCustomizer {

	@Override
	public void customise(OpenAPI api) {
		if (api.getPaths() != null) {
			api.getPaths()
				.values()
				.stream()
				.flatMap(path -> path.readOperations().stream())
				.filter(operation -> operation.getParameters() != null)
				.flatMap(operation -> operation.getParameters().stream())
				.filter(parameter -> parameter.getName() != null && parameter.getSchema() != null)
				.forEach(parameter -> parameter.setSchema(idSchema(parameter.getName(), parameter.getSchema())));
		}
		if (api.getComponents() != null && api.getComponents().getSchemas() != null) {
			api.getComponents().getSchemas().values().forEach(PublicIdOpenApiCustomizer::fixProperties);
		}
	}

	@SuppressWarnings({ "rawtypes", "unchecked" })
	private static void fixProperties(Schema schema) {
		Map<String, Schema> properties = schema.getProperties();
		if (properties != null) {
			properties.replaceAll(PublicIdOpenApiCustomizer::idSchema);
		}
	}

	@SuppressWarnings({ "rawtypes", "unchecked" })
	private static Schema idSchema(String name, Schema schema) {
		if (!PublicIds.isIdName(name)) {
			return schema;
		}
		if (schema.getItems() != null && "int64".equals(schema.getItems().getFormat())) {
			schema.setItems(new StringSchema());
			return schema;
		}
		return "int64".equals(schema.getFormat()) ? new StringSchema() : schema;
	}

}
