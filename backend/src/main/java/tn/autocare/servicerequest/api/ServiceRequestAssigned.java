package tn.autocare.servicerequest.api;

/** A garage member was given the job: they are told (unless they took it themselves). */
public record ServiceRequestAssigned(Long serviceRequestId, Long organizationId, Long serviceId, Long assigneeId,
		Long assignedBy) {
}
