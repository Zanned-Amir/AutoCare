package tn.autocare.shared.publicid;

import tools.jackson.core.JsonGenerator;
import tools.jackson.core.JsonParser;
import tools.jackson.core.JsonToken;
import tools.jackson.databind.BeanProperty;
import tools.jackson.databind.DeserializationContext;
import tools.jackson.databind.KeyDeserializer;
import tools.jackson.databind.SerializationContext;
import tools.jackson.databind.ValueDeserializer;
import tools.jackson.databind.ValueSerializer;
import tools.jackson.databind.module.SimpleModule;

/**
 * Encodes ids in the JSON of the API: {@code Long} properties with an id name (see
 * {@link PublicIds#isIdName}), lists of them, and the keys of {@code Map<Long, ...>}.
 * Other numbers (counts, sizes) stay numbers.
 */
class PublicIdModule extends SimpleModule {

	PublicIdModule(PublicIds publicIds) {
		super("public-ids");
		addSerializer(Long.class, new LongSerializer(publicIds, false));
		addSerializer(Long.TYPE, new LongSerializer(publicIds, false));
		addDeserializer(Long.class, new LongDeserializer(publicIds, false));
		addDeserializer(Long.TYPE, new LongDeserializer(publicIds, false));
		addKeySerializer(Long.class, new LongKeySerializer(publicIds));
		addKeyDeserializer(Long.class, new LongKeyDeserializer(publicIds));
	}

	private static boolean isId(BeanProperty property) {
		return property != null && PublicIds.isIdName(property.getName())
				&& property.getAnnotation(ExternalId.class) == null;
	}

	private static final class LongSerializer extends ValueSerializer<Long> {

		private final PublicIds publicIds;

		private final boolean id;

		private LongSerializer(PublicIds publicIds, boolean id) {
			this.publicIds = publicIds;
			this.id = id;
		}

		@Override
		public ValueSerializer<?> createContextual(SerializationContext context, BeanProperty property) {
			return new LongSerializer(publicIds, isId(property));
		}

		@Override
		public void serialize(Long value, JsonGenerator generator, SerializationContext context) {
			if (id) {
				generator.writeString(publicIds.encode(value));
			}
			else {
				generator.writeNumber(value.longValue());
			}
		}

	}

	private static final class LongDeserializer extends ValueDeserializer<Long> {

		private final PublicIds publicIds;

		private final boolean id;

		private LongDeserializer(PublicIds publicIds, boolean id) {
			this.publicIds = publicIds;
			this.id = id;
		}

		@Override
		public ValueDeserializer<?> createContextual(DeserializationContext context, BeanProperty property) {
			return new LongDeserializer(publicIds, isId(property));
		}

		@Override
		public Long deserialize(JsonParser parser, DeserializationContext context) {
			if (!id) {
				return parser.getLongValue();
			}
			if (!parser.hasToken(JsonToken.VALUE_STRING)) {
				return context.reportInputMismatch(Long.class, "Not a valid id");
			}
			String text = parser.getString();
			if (text.isBlank()) {
				return null;
			}
			try {
				return publicIds.decode(text);
			}
			catch (InvalidPublicIdException ex) {
				return context.reportInputMismatch(Long.class, ex.getMessage());
			}
		}

	}

	private static final class LongKeySerializer extends ValueSerializer<Long> {

		private final PublicIds publicIds;

		private LongKeySerializer(PublicIds publicIds) {
			this.publicIds = publicIds;
		}

		@Override
		public void serialize(Long value, JsonGenerator generator, SerializationContext context) {
			generator.writeName(publicIds.encode(value));
		}

	}

	private static final class LongKeyDeserializer extends KeyDeserializer {

		private final PublicIds publicIds;

		private LongKeyDeserializer(PublicIds publicIds) {
			this.publicIds = publicIds;
		}

		@Override
		public Object deserializeKey(String key, DeserializationContext context) {
			try {
				return publicIds.decode(key);
			}
			catch (InvalidPublicIdException ex) {
				return context.reportInputMismatch(Long.class, ex.getMessage());
			}
		}

	}

}
