package tn.autocare.notification.repository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

import tn.autocare.notification.entity.PushDevice;

public interface PushDeviceRepository extends JpaRepository<PushDevice, Long> {

	Optional<PushDevice> findByToken(String token);

	List<PushDevice> findAllByUserIdIn(Collection<Long> userIds);

	List<PushDevice> findAllByUserId(Long userId);

	@Modifying
	@Query("delete from PushDevice d where d.token = :token and d.userId = :userId")
	int deleteByTokenAndUserId(String token, Long userId);

	@Modifying
	@Query("delete from PushDevice d where d.token in :tokens")
	int deleteByTokenIn(Collection<String> tokens);

}
