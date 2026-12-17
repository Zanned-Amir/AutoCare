package tn.autocare.auth.config;

import java.time.Instant;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnBooleanProperty;
import org.springframework.core.annotation.Order;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import tn.autocare.auth.api.RoleNames;
import tn.autocare.auth.entity.User;
import tn.autocare.auth.repository.UserRepository;
import tn.autocare.auth.service.AuthService;
import tn.autocare.shared.demo.DemoData;
import tn.autocare.shared.demo.DemoData.DemoAccount;
import tn.autocare.shared.i18n.SupportedLocales;

/**
 * Demo accounts (admin, clients, business owners), verified and ready to sign in. Runs
 * before the organization seeder. Accounts that already exist get the configured password
 * again, so changing AUTOCARE_DEMO_PASSWORD and restarting sets the new one everywhere.
 */
@Slf4j
@Component
@Order(10)
@ConditionalOnBooleanProperty("autocare.demo.enabled")
@RequiredArgsConstructor
class DemoAccountsSeeder implements ApplicationRunner {

	private final UserRepository userRepository;

	private final AuthService authService;

	private final PasswordEncoder passwordEncoder;

	@Value("${autocare.demo.password}")
	private String password;

	@Override
	@Transactional
	public void run(ApplicationArguments args) {
		String hash = passwordEncoder.encode(password);
		createAccount(DemoData.ADMIN, hash, true);
		DemoData.CLIENTS.forEach(client -> createAccount(client, hash, false));
		DemoData.BUSINESSES.forEach(business -> createAccount(business.owner(), hash, false));
	}

	private void createAccount(DemoAccount account, String hash, boolean admin) {
		User existing = userRepository.findByEmailIgnoreCase(account.email()).orElse(null);
		if (existing != null) {
			existing.changePassword(hash);
			return;
		}
		User user = User.register(account.email(), hash, account.fullName(), account.phone(), SupportedLocales.FRENCH);
		user.markEmailVerified();
		if (account.phone() != null) {
			user.markPhoneVerified();
		}
		user.finishOnboarding(false, Instant.now());
		user = userRepository.save(user);
		authService.assignRole(user.getId(), RoleNames.USER);
		if (admin) {
			authService.assignRole(user.getId(), RoleNames.ADMIN);
		}
		log.info("Seeded demo account {}", account.email());
	}

}
