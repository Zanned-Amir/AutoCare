package tn.autocare.vehicle.service;

import java.util.List;
import java.util.Optional;

import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import lombok.RequiredArgsConstructor;
import tn.autocare.shared.exception.AppException;
import tn.autocare.vehicle.api.VehicleDto;
import tn.autocare.vehicle.api.VehicleFacade;
import tn.autocare.vehicle.api.VehicleSaved;
import tn.autocare.vehicle.entity.Vehicle;
import tn.autocare.vehicle.mapper.VehicleMapper;
import tn.autocare.vehicle.repository.VehicleRepository;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
class VehicleFacadeImpl implements VehicleFacade {

	private final VehicleRepository vehicleRepository;

	private final VehicleMapper vehicleMapper;

	private final ApplicationEventPublisher events;

	@Override
	public Optional<VehicleDto> findVehicle(Long vehicleId) {
		return vehicleRepository.findById(vehicleId).map(vehicleMapper::toDto);
	}

	@Override
	public VehicleDto getVehicle(Long vehicleId) {
		return findVehicle(vehicleId).orElseThrow(() -> AppException.notFound("Vehicle", vehicleId));
	}

	@Override
	public boolean isVehicleOwnedBy(Long vehicleId, Long userId) {
		return vehicleRepository.existsByIdAndOwnerId(vehicleId, userId);
	}

	@Override
	public List<VehicleDto> listVehiclesOwnedBy(Long ownerId) {
		return vehicleRepository.findAllByOwnerIdOrderByCreatedAtDesc(ownerId)
			.stream()
			.map(vehicleMapper::toDto)
			.toList();
	}

	@Override
	@Transactional
	public void updateVehicleMileage(Long vehicleId, int mileage) {
		Vehicle vehicle = vehicleRepository.findById(vehicleId)
			.orElseThrow(() -> AppException.notFound("Vehicle", vehicleId));
		vehicle.updateMileage(mileage);
		events.publishEvent(VehicleSaved.of(vehicleMapper.toDto(vehicle)));
	}

}
