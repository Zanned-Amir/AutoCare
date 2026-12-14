package tn.autocare.servicerequest.dto;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;

import com.fasterxml.jackson.annotation.JsonFormat;

import tn.autocare.servicerequest.api.LocationType;
import tn.autocare.servicerequest.api.QuoteStatus;
import tn.autocare.servicerequest.api.RequestStatus;

/**
 * {@code customer} and {@code assignee} are only filled for the provider; the client
 * already knows who they are. {@code quote} is empty until the provider sends one. A
 * {@code walkIn} was booked by the garage for someone without the app: customer and
 * vehicle are what the garage typed.
 */
public record ServiceRequestResponse(Long id, boolean walkIn, RequestStatus status, LocalDate desiredDate,
		LocalTime desiredTime, LocationType locationType, String location, String note, String rejectionReason,
		String cancellationReason, ServiceInfo service, OrganizationInfo organization, VehicleInfo vehicle,
		CustomerInfo customer, DiagnosticInfo diagnostic, QuoteInfo quote, AssigneeInfo assignee, Instant createdAt,
		Instant updatedAt, Instant completedAt) {

	public record ServiceInfo(Long id, String name) {
	}

	public record OrganizationInfo(Long id, String name, String governorate, String city) {
	}

	/**
	 * On a walk-in: no id, {@code brand} holds what the garage typed, the rest may be
	 * null.
	 */
	public record VehicleInfo(Long id, String brand, String model, Integer year, Integer mileage, String plate) {
	}

	public record CustomerInfo(Long id, String fullName, String phone, String email) {
	}

	public record DiagnosticInfo(Long id, String possibleCause) {
	}

	/** The garage member doing the job; provider side only. */
	public record AssigneeInfo(Long id, String fullName) {
	}

	/** {@code amount} is a decimal string (TND, 3 decimals). */
	public record QuoteInfo(@JsonFormat(shape = JsonFormat.Shape.STRING) BigDecimal amount, String currency,
			String note, QuoteStatus status, Instant sentAt) {
	}

}
