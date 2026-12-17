package tn.autocare.shared.publicid;

/** The text is not an id that this API handed out. Answered like a missing record. */
public class InvalidPublicIdException extends IllegalArgumentException {

	InvalidPublicIdException() {
		super("Not a valid id");
	}

}
