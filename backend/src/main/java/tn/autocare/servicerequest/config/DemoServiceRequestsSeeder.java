package tn.autocare.servicerequest.config;

import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZoneId;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;

import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnBooleanProperty;
import org.springframework.core.annotation.Order;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Component;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import tn.autocare.auth.api.AuthFacade;
import tn.autocare.auth.api.UserSummary;
import tn.autocare.catalog.api.AutoServiceDto;
import tn.autocare.catalog.api.CatalogFacade;
import tn.autocare.organization.api.OrganizationFacade;
import tn.autocare.organization.api.OrganizationSummary;
import tn.autocare.provider.api.ProviderFacade;
import tn.autocare.servicerequest.api.LocationType;
import tn.autocare.servicerequest.dto.CompleteServiceRequestRequest;
import tn.autocare.servicerequest.dto.CreateServiceRequestRequest;
import tn.autocare.servicerequest.dto.SendQuoteRequest;
import tn.autocare.servicerequest.dto.SlotResponse;
import tn.autocare.servicerequest.repository.ServiceRequestRepository;
import tn.autocare.servicerequest.service.ProviderRequestService;
import tn.autocare.servicerequest.service.ServiceRequestService;
import tn.autocare.servicerequest.service.SlotService;
import tn.autocare.shared.demo.DemoData;
import tn.autocare.shared.demo.DemoData.DemoBooking;
import tn.autocare.shared.demo.DemoData.DemoVehicle;
import tn.autocare.vehicle.api.VehicleDto;
import tn.autocare.vehicle.api.VehicleFacade;

/**
 * Demo mode only: bookings in every status, so the client app and the garage app have
 * something to show. They go through the same services as real bookings (history, quote,
 * notifications). A client who already has a booking is skipped, so restarts change
 * nothing. On a fresh database the garages' services are added after this runs (they come
 * from an event), so the bookings are created at the next start.
 */
@Slf4j
@Component
@Order(40)
@ConditionalOnBooleanProperty("autocare.demo.enabled")
@RequiredArgsConstructor
class DemoServiceRequestsSeeder implements ApplicationRunner {

	private static final ZoneId TUNIS = ZoneId.of("Africa/Tunis");

	/** How far to look for an open day when the wanted one is closed. */
	private static final int SEARCH_DAYS = 7;

	private final AuthFacade authFacade;

	private final OrganizationFacade organizationFacade;

	private final CatalogFacade catalogFacade;

	private final ProviderFacade providerFacade;

	private final VehicleFacade vehicleFacade;

	private final ServiceRequestService requestService;

	private final ProviderRequestService providerRequestService;

	private final SlotService slotService;

	private final ServiceRequestRepository requestRepository;

	/**
	 * Slots already given out in this run, per garage and day, to spread the bookings.
	 */
	private final Map<String, Integer> usedSlots = new HashMap<>();

	@Override
	public void run(ApplicationArguments args) {
		Map<String, Long> services = new HashMap<>();
		for (AutoServiceDto service : catalogFacade.listActiveAutoServices()) {
			services.put(service.name(), service.id());
		}
		Map<String, OrganizationSummary> garages = findDemoGarages();

		for (DemoData.DemoAccount client : DemoData.CLIENTS) {
			Optional<UserSummary> user = authFacade.findUserByEmail(client.email());
			if (user.isEmpty() || !requestRepository.findAllByUserId(user.get().id(), Pageable.ofSize(1)).isEmpty()) {
				continue;
			}
			List<DemoBooking> bookings = DemoData.BOOKINGS.stream()
				.filter(booking -> booking.clientEmail().equals(client.email()))
				.toList();
			if (!allOffered(bookings, garages, services)) {
				log.info("Demo bookings of {} postponed: the garages' services are not ready yet", client.email());
				continue;
			}
			List<VehicleDto> vehicles = vehicleFacade.listVehiclesOwnedBy(user.get().id());
			for (DemoBooking booking : bookings) {
				Optional<VehicleDto> vehicle = findVehicle(client.email(), booking.vehicle(), vehicles);
				if (vehicle.isEmpty()) {
					log.warn("Demo booking skipped: {} has no demo vehicle #{}", client.email(), booking.vehicle());
					continue;
				}
				OrganizationSummary garage = garages.get(booking.business());
				create(user.get().id(), garage, services.get(booking.service()), vehicle.get().id(), booking);
			}
			log.info("Seeded demo bookings of {}", client.email());
		}
	}

	private Map<String, OrganizationSummary> findDemoGarages() {
		Map<String, OrganizationSummary> garages = new HashMap<>();
		for (DemoData.DemoBusiness business : DemoData.BUSINESSES) {
			authFacade.findUserByEmail(business.owner().email())
				.flatMap(owner -> organizationFacade.listOrganizationsOwnedBy(owner.id())
					.stream()
					.filter(org -> org.name().equals(business.name()))
					.findFirst())
				.ifPresent(org -> garages.put(business.name(), org));
		}
		return garages;
	}

	private boolean allOffered(List<DemoBooking> bookings, Map<String, OrganizationSummary> garages,
			Map<String, Long> services) {
		return bookings.stream().allMatch(booking -> {
			OrganizationSummary garage = garages.get(booking.business());
			Long serviceId = services.get(booking.service());
			return garage != null && serviceId != null
					&& providerFacade.isServiceOffered(garage.id(), serviceId, booking.homeAddress() != null);
		});
	}

	/** The n-th demo car of this client, matched on its plate. */
	private Optional<VehicleDto> findVehicle(String email, int index, List<VehicleDto> vehicles) {
		List<DemoVehicle> demo = DemoData.VEHICLES.stream().filter(v -> v.ownerEmail().equals(email)).toList();
		if (index >= demo.size()) {
			return Optional.empty();
		}
		String plate = normalize(demo.get(index).plate());
		return vehicles.stream().filter(v -> plate.equals(normalize(v.plate()))).findFirst();
	}

	private static String normalize(String plate) {
		return plate == null ? "" : plate.replace(" ", "").toUpperCase();
	}

	private void create(Long clientId, OrganizationSummary garage, Long serviceId, Long vehicleId,
			DemoBooking booking) {
		LocalDate date = LocalDate.now(TUNIS).plusDays(booking.daysAhead());
		LocalTime time = nextFreeSlot(garage.id(), date);
		// A closed day moves to the next open one; today stays today (without a time if
		// it is
		// too late for a slot), since a booking cannot be in the past.
		for (int i = 1; time == null && booking.daysAhead() > 0 && i <= SEARCH_DAYS; i++) {
			time = nextFreeSlot(garage.id(), date.plusDays(i));
			if (time != null) {
				date = date.plusDays(i);
			}
		}
		boolean atHome = booking.homeAddress() != null;
		Long id = requestService.createServiceRequest(clientId,
				new CreateServiceRequestRequest(garage.id(), serviceId, vehicleId, null, date, time,
						atHome ? LocationType.HOME : LocationType.AT_PROVIDER, booking.homeAddress(), booking.note()))
			.id();

		Long ownerId = garage.ownerId();
		switch (booking.stage()) {
			case PENDING -> {
			}
			case QUOTED -> providerRequestService.sendServiceRequestQuote(garage.id(), id,
					new SendQuoteRequest(booking.amount(), booking.text()));
			case CONFIRMED -> providerRequestService.confirmServiceRequest(garage.id(), id, ownerId);
			case IN_PROGRESS -> {
				providerRequestService.confirmServiceRequest(garage.id(), id, ownerId);
				providerRequestService.startServiceRequest(garage.id(), id, ownerId);
			}
			case COMPLETED -> {
				providerRequestService.confirmServiceRequest(garage.id(), id, ownerId);
				providerRequestService.startServiceRequest(garage.id(), id, ownerId);
				int mileage = vehicleFacade.getVehicle(vehicleId).mileage();
				providerRequestService.completeServiceRequest(garage.id(), id, ownerId,
						new CompleteServiceRequestRequest(mileage + 120, booking.text(), null));
			}
			case REJECTED -> providerRequestService.rejectServiceRequest(garage.id(), id, ownerId,
					Objects.requireNonNull(booking.text()));
			case CANCELLED -> requestService.cancelServiceRequest(clientId, id, booking.text());
		}
	}

	/** A free slot of that day, a different one for each demo booking of the garage. */
	private LocalTime nextFreeSlot(Long garageId, LocalDate date) {
		List<LocalTime> free = slotService.listAvailableSlots(garageId, date)
			.stream()
			.filter(slot -> slot.remaining() > 0)
			.map(SlotResponse::time)
			.toList();
		if (free.isEmpty()) {
			return null;
		}
		String key = garageId + "/" + date;
		int used = usedSlots.merge(key, 1, Integer::sum) - 1;
		// Spread over the day: the next booking of the same day a few slots later.
		return free.get(Math.min(used * 3, free.size() - 1));
	}

}
