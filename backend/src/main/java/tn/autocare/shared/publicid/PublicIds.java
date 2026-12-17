package tn.autocare.shared.publicid;

import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.util.Base64;
import java.util.HashMap;
import java.util.Map;
import java.util.regex.Pattern;

import javax.crypto.Cipher;
import javax.crypto.Mac;
import javax.crypto.SecretKey;
import javax.crypto.spec.SecretKeySpec;

import org.springframework.stereotype.Component;

import tn.autocare.shared.security.JwtProperties;

/**
 * Database ids are sequential, so 12 tells that 11 and 13 exist. Outside the API an id is
 * a 22-character text instead: one AES block holding a fixed marker and the id. Without
 * the key nobody can compute the next one, and a made-up text fails the marker check (one
 * chance in 2^64).
 * <p>
 * The same id always gives the same text, so links stay valid. This hides ids, it does
 * not grant access: every endpoint still checks the owner or the permission.
 */
@Component
public class PublicIds {

	private static final Pattern ID_NAME = Pattern.compile("ids?|.+Ids?|.+By");

	private static final long MARKER = 0x4175746F43617265L;

	private static final int TEXT_LENGTH = 22;

	private final SecretKey key;

	PublicIds(PublicIdProperties properties, JwtProperties jwt) {
		String secret = properties.secret() == null || properties.secret().isBlank() ? jwt.secret()
				: properties.secret();
		this.key = deriveKey(secret);
	}

	/**
	 * Does a number with this property name hold a record id ("id", "userId", "fileIds")?
	 */
	public static boolean isIdName(String name) {
		return ID_NAME.matcher(name).matches();
	}

	public String encode(long id) {
		byte[] block = ByteBuffer.allocate(16).putLong(MARKER).putLong(id).array();
		return Base64.getUrlEncoder().withoutPadding().encodeToString(crypt(Cipher.ENCRYPT_MODE, block));
	}

	public long decode(String text) {
		if (text.length() != TEXT_LENGTH) {
			throw new InvalidPublicIdException();
		}
		byte[] block;
		try {
			block = Base64.getUrlDecoder().decode(text);
		}
		catch (IllegalArgumentException ex) {
			throw new InvalidPublicIdException();
		}
		ByteBuffer plain = ByteBuffer.wrap(crypt(Cipher.DECRYPT_MODE, block));
		long marker = plain.getLong();
		long id = plain.getLong();
		// encode() again: base64 ignores the last spare bits, one id must have one text.
		if (marker != MARKER || !encode(id).equals(text)) {
			throw new InvalidPublicIdException();
		}
		return id;
	}

	/** A copy of a free-form map where the numbers under an id name are encoded. */
	public Map<String, Object> encodeIdsIn(Map<String, Object> values) {
		Map<String, Object> copy = new HashMap<>(values);
		copy.replaceAll(
				(name, value) -> value instanceof Number number && isIdName(name) ? encode(number.longValue()) : value);
		return copy;
	}

	// ECB on purpose: exactly one block, and equal ids must give equal texts.
	private byte[] crypt(int mode, byte[] block) {
		try {
			Cipher cipher = Cipher.getInstance("AES/ECB/NoPadding");
			cipher.init(mode, key);
			return cipher.doFinal(block);
		}
		catch (GeneralSecurityException ex) {
			throw new IllegalStateException(ex);
		}
	}

	private static SecretKey deriveKey(String secret) {
		try {
			Mac mac = Mac.getInstance("HmacSHA256");
			mac.init(new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
			return new SecretKeySpec(mac.doFinal("autocare-public-ids-v1".getBytes(StandardCharsets.UTF_8)), "AES");
		}
		catch (GeneralSecurityException ex) {
			throw new IllegalStateException(ex);
		}
	}

}
