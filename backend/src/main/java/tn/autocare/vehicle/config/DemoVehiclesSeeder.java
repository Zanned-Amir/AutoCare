package tn.autocare.vehicle.config;

import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnBooleanProperty;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import tn.autocare.auth.api.AuthFacade;
import tn.autocare.shared.demo.DemoData;
import tn.autocare.shared.demo.DemoData.DemoVehicle;
import tn.autocare.vehicle.api.FuelType;
import tn.autocare.vehicle.dto.CreateVehicleRequest;
import tn.autocare.vehicle.repository.VehicleRepository;
import tn.autocare.vehicle.service.VehicleService;

/**
 * Demo mode only: the demo clients' cars. A client who already has a car is skipped, so
 * restarts change nothing.
 */
@Slf4j
@Component
@Order(30)
@ConditionalOnBooleanProperty("autocare.demo.enabled")
@RequiredArgsConstructor
class DemoVehiclesSeeder implements ApplicationRunner {

	private final AuthFacade authFacade;

	private final VehicleService vehicleService;

	private final VehicleRepository vehicleRepository;

	@Override
	@Transactional
	public void run(ApplicationArguments args) {
		for (DemoVehicle vehicle : DemoData.VEHICLES) {
			authFacade.findUserByEmail(vehicle.ownerEmail())
				.filter(owner -> !hasSeededCars(owner.id(), vehicle.ownerEmail()))
				.ifPresent(owner -> {
					vehicleService.createVehicle(owner.id(),
							new CreateVehicleRequest(vehicle.brand(), vehicle.model(), vehicle.year(),
									FuelType.valueOf(vehicle.fuel()), null, vehicle.mileage(), vehicle.plate(), null));
					log.info("Seeded demo vehicle {} {} of {}", vehicle.brand(), vehicle.model(), vehicle.ownerEmail());
				});
		}
	}

	/** True once the owner has as many cars as the demo list gives them (or more). */
	private boolean hasSeededCars(Long ownerId, String email) {
		long expected = DemoData.VEHICLES.stream().filter(v -> v.ownerEmail().equals(email)).count();
		return vehicleRepository.findAllByOwnerIdOrderByCreatedAtDesc(ownerId).size() >= expected;
	}

}
