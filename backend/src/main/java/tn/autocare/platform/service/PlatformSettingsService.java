package tn.autocare.platform.service;

import java.time.Duration;
import java.time.Instant;
import java.util.Collections;
import java.util.EnumMap;
import java.util.LinkedHashMap;
import java.util.Locale;
import java.util.Map;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import lombok.RequiredArgsConstructor;
import tn.autocare.platform.api.PlatformFacade;
import tn.autocare.platform.api.PlatformFeature;
import tn.autocare.platform.dto.DeveloperSettingsResponse;
import tn.autocare.platform.dto.GeneralSettingsResponse;
import tn.autocare.platform.dto.PlatformStatusResponse;
import tn.autocare.platform.dto.UpdateDeveloperSettingsRequest;
import tn.autocare.platform.dto.UpdateGeneralSettingsRequest;
import tn.autocare.platform.entity.DeveloperSettings;
import tn.autocare.platform.entity.GeneralSettings;
import tn.autocare.platform.repository.DeveloperSettingsRepository;
import tn.autocare.platform.repository.GeneralSettingsRepository;
import tn.autocare.shared.exception.AppException;
import tn.autocare.shared.exception.ErrorCode;
import tn.autocare.shared.mail.OutgoingMailGate;

@Service
@RequiredArgsConstructor
public class PlatformSettingsService implements PlatformFacade, OutgoingMailGate {

	/**
	 * Read on every request: kept in memory, so another API instance follows within this.
	 */
	private static final Duration SNAPSHOT_TTL = Duration.ofSeconds(5);

	private final GeneralSettingsRepository generalSettingsRepository;

	private final DeveloperSettingsRepository developerSettingsRepository;

	private volatile Snapshot snapshot;

	record Snapshot(boolean maintenance, String maintenanceMessage, Map<PlatformFeature, Boolean> features,
			Instant readAt) {
	}

	@Override
	public boolean isPlatformFeatureEnabled(PlatformFeature feature) {
		return currentSnapshot().features().get(feature);
	}

	@Override
	public void requirePlatformFeature(PlatformFeature feature) {
		if (!isPlatformFeatureEnabled(feature)) {
			throw new AppException(ErrorCode.FEATURE_DISABLED, feature.name() + " is paused by an administrator");
		}
	}

	@Override
	public boolean allowsOutgoingMail() {
		return isPlatformFeatureEnabled(PlatformFeature.EMAILS);
	}

	public boolean isMaintenanceMode() {
		return currentSnapshot().maintenance();
	}

	@Transactional(readOnly = true)
	public PlatformStatusResponse getPlatformStatus() {
		Snapshot current = currentSnapshot();
		Map<String, Boolean> features = new LinkedHashMap<>();
		current.features().forEach((feature, on) -> features.put(camelCase(feature), on));
		return new PlatformStatusResponse(current.maintenance(), current.maintenanceMessage(), features,
				getGeneralSettings());
	}

	@Transactional(readOnly = true)
	public GeneralSettingsResponse getGeneralSettings() {
		return GeneralSettingsResponse.from(loadGeneral());
	}

	@Transactional
	public GeneralSettingsResponse updateGeneralSettings(UpdateGeneralSettingsRequest request, Long adminId) {
		GeneralSettings settings = loadGeneral();
		settings.updateGeneralSettings(request, adminId);
		return GeneralSettingsResponse.from(settings);
	}

	@Transactional(readOnly = true)
	public DeveloperSettingsResponse getDeveloperSettings() {
		return DeveloperSettingsResponse.from(loadDeveloper());
	}

	@Transactional
	public DeveloperSettingsResponse updateDeveloperSettings(UpdateDeveloperSettingsRequest request, Long adminId) {
		DeveloperSettings settings = loadDeveloper();
		settings.updateDeveloperSettings(request, adminId);
		snapshot = toSnapshot(settings);
		return DeveloperSettingsResponse.from(settings);
	}

	private Snapshot currentSnapshot() {
		Snapshot current = snapshot;
		if (current == null || current.readAt().plus(SNAPSHOT_TTL).isBefore(Instant.now())) {
			current = toSnapshot(loadDeveloper());
			snapshot = current;
		}
		return current;
	}

	private static Snapshot toSnapshot(DeveloperSettings settings) {
		Map<PlatformFeature, Boolean> features = new EnumMap<>(PlatformFeature.class);
		for (PlatformFeature feature : PlatformFeature.values()) {
			features.put(feature, settings.isEnabled(feature));
		}
		return new Snapshot(settings.isMaintenanceMode(), settings.getMaintenanceMessage(),
				Collections.unmodifiableMap(features), Instant.now());
	}

	private GeneralSettings loadGeneral() {
		return generalSettingsRepository.findById(GeneralSettings.ID)
			.orElseThrow(() -> AppException.notFound("GeneralSettings", GeneralSettings.ID));
	}

	private DeveloperSettings loadDeveloper() {
		return developerSettingsRepository.findById(DeveloperSettings.ID)
			.orElseThrow(() -> AppException.notFound("DeveloperSettings", DeveloperSettings.ID));
	}

	/** GARAGE_SIGNUPS → garageSignups, as the apps read it. */
	static String camelCase(PlatformFeature feature) {
		String[] parts = feature.name().toLowerCase(Locale.ROOT).split("_");
		StringBuilder name = new StringBuilder(parts[0]);
		for (int i = 1; i < parts.length; i++) {
			name.append(Character.toUpperCase(parts[i].charAt(0))).append(parts[i].substring(1));
		}
		return name.toString();
	}

}
