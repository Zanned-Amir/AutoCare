package tn.autocare.servicerequest.dto;

import java.time.LocalDate;
import java.time.LocalTime;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/** A customer who came in or called: the garage books the job itself (confirmed). */
public record CreateWalkInRequest(@NotNull Long serviceId, @NotNull LocalDate desiredDate, LocalTime desiredTime,
		@NotBlank @Size(max = 120) String customerName, @Size(max = 30) String customerPhone,
		@NotBlank @Size(max = 120) String vehicle, @Size(max = 20) String plate, @Size(max = 1000) String note) {
}
