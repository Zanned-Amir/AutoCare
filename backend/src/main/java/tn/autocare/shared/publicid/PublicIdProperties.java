package tn.autocare.shared.publicid;

import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * {@code secret} encrypts the record ids that leave the API. Empty: a key is derived from
 * the JWT secret. Changing it changes every link that contains an id.
 */
@ConfigurationProperties(prefix = "autocare.security.public-id")
public record PublicIdProperties(String secret) {
}
