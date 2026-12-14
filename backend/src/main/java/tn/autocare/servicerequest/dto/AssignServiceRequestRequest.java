package tn.autocare.servicerequest.dto;

/** {@code userId} of an active member of the garage, or null to unassign. */
public record AssignServiceRequestRequest(Long userId) {
}
