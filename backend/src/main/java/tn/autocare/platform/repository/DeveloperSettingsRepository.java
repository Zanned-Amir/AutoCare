package tn.autocare.platform.repository;

import org.springframework.data.jpa.repository.JpaRepository;

import tn.autocare.platform.entity.DeveloperSettings;

public interface DeveloperSettingsRepository extends JpaRepository<DeveloperSettings, Short> {

}
