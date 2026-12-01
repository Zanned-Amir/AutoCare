package tn.autocare.organization.config;

import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnBooleanProperty;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import tn.autocare.auth.api.AuthFacade;
import tn.autocare.auth.api.UserSummary;
import tn.autocare.organization.api.OrganizationType;
import tn.autocare.organization.dto.CreateOrganizationRequest;
import tn.autocare.organization.dto.UpdateOrganizationScheduleRequest;
import tn.autocare.organization.entity.MemberStatus;
import tn.autocare.organization.repository.OrganizationMemberRepository;
import tn.autocare.organization.service.OrganizationService;
import tn.autocare.shared.demo.DemoData;
import tn.autocare.shared.demo.DemoData.DemoBusiness;

/**
 * Demo businesses, approved at once. Approval publishes OrganizationApproved, which the
 * provider module answers by adding the business's services. An owner who already belongs
 * to an organization is skipped, so restarts change nothing.
 */
@Slf4j
@Component
@Order(20)
@ConditionalOnBooleanProperty("autocare.demo.enabled")
@RequiredArgsConstructor
class DemoOrganizationsSeeder implements ApplicationRunner {

	private final AuthFacade authFacade;

	private final OrganizationService organizationService;

	private final OrganizationMemberRepository memberRepository;

	@Override
	@Transactional
	public void run(ApplicationArguments args) {
		Long adminId = authFacade.findUserByEmail(DemoData.ADMIN.email()).map(UserSummary::id).orElse(null);
		if (adminId == null) {
			return;
		}
		for (DemoBusiness business : DemoData.BUSINESSES) {
			authFacade.findUserByEmail(business.owner().email())
				.filter(owner -> memberRepository.findAllByUserIdAndStatus(owner.id(), MemberStatus.ACTIVE).isEmpty())
				.ifPresent(owner -> createBusiness(adminId, owner.id(), business));
		}
	}

	private void createBusiness(Long adminId, Long ownerId, DemoBusiness business) {
		Long organizationId = organizationService
			.createOrganization(ownerId,
					new CreateOrganizationRequest(business.name(), OrganizationType.PROVIDER, business.description(),
							business.phone(), business.governorate(), business.city(), business.address(),
							business.serviceZone(), business.hours(), business.latitude(), business.longitude()))
			.organization()
			.id();
		organizationService.updateOrganizationSchedule(organizationId,
				new UpdateOrganizationScheduleRequest(business.hours(), 30, 2));
		organizationService.approveOrganization(adminId, organizationId);
		log.info("Seeded demo business {}", business.name());
	}

}
