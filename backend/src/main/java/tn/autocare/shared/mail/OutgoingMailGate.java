package tn.autocare.shared.mail;

/** Lets a module pause every outgoing e-mail (backoffice switch). */
public interface OutgoingMailGate {

	boolean allowsOutgoingMail();

}
