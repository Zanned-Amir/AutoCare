package tn.autocare.organization.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.Map;
import java.util.Optional;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.context.ApplicationEventPublisher;

import tn.autocare.auth.api.AuthFacade;
import tn.autocare.organization.api.OrganizationApproved;
import tn.autocare.organization.api.OrganizationStatus;
import tn.autocare.organization.api.OrganizationType;
import tn.autocare.organization.dto.AdminCreateOrganizationRequest;
import tn.autocare.organization.dto.CreateOrganizationRequest;
import tn.autocare.organization.dto.UpdateOrganizationScheduleRequest;
import tn.autocare.organization.entity.Organization;
import tn.autocare.organization.entity.OrganizationDetails;
import tn.autocare.organization.mapper.OrganizationMapper;
import tn.autocare.organization.repository.OrganizationMemberRepository;
import tn.autocare.organization.repository.OrganizationRepository;
import tn.autocare.shared.exception.AppException;
import tn.autocare.shared.exception.ErrorCode;

/** Unit test: organization rules, repositories and events mocked. */
@ExtendWith(MockitoExtension.class)
class OrganizationServiceTest {

	@Mock
	OrganizationRepository organizationRepository;

	@Mock
	OrganizationMemberRepository memberRepository;

	@Mock
	OrganizationMapper organizationMapper;

	@Mock
	MemberPermissionCache memberPermissionCache;

	@Mock
	ApplicationEventPublisher events;

	@Mock
	AuthFacade authFacade;

	@InjectMocks
	OrganizationService organizationService;

	private static CreateOrganizationRequest garageIn(String governorate) {
		return new CreateOrganizationRequest("Garage Test", OrganizationType.PROVIDER, null, "+216 71 000 000",
				governorate, "Ville", null, null, Map.of(), null, null);
	}

	private static Organization pendingGarage() {
		return Organization.create(5L, OrganizationType.PROVIDER, new OrganizationDetails("Garage Test", null,
				"+216 71 000 000", "Tunis", "Tunis", null, null, Map.of(), null, null));
	}

	@Test
	void refusesAnUnknownGovernorate() {
		assertThatThrownBy(() -> organizationService.createOrganization(5L, garageIn("Atlantis")))
			.isInstanceOfSatisfying(AppException.class,
					ex -> assertThat(ex.getCode()).isEqualTo(ErrorCode.ORGANIZATION_GOVERNORATE_INVALID));
		verify(organizationRepository, never()).save(any());
	}

	@Test
	void adminCannotCreateAnOrganizationForAnUnknownEmail() {
		when(authFacade.findUserByEmail("nobody@example.com")).thenReturn(Optional.empty());

		assertThatThrownBy(() -> organizationService.createOrganizationForOwner(1L,
				new AdminCreateOrganizationRequest("nobody@example.com", true, garageIn("Tunis"))))
			.isInstanceOfSatisfying(AppException.class,
					ex -> assertThat(ex.getCode()).isEqualTo(ErrorCode.MEMBER_USER_NOT_FOUND));
	}

	@Test
	void approvingPublishesTheEventForTheOwner() {
		Organization garage = pendingGarage();
		when(organizationRepository.findById(9L)).thenReturn(Optional.of(garage));

		organizationService.approveOrganization(1L, 9L);

		assertThat(garage.getStatus()).isEqualTo(OrganizationStatus.APPROVED);
		ArgumentCaptor<Object> published = ArgumentCaptor.forClass(Object.class);
		verify(events, org.mockito.Mockito.atLeastOnce()).publishEvent(published.capture());
		assertThat(published.getAllValues())
			.anySatisfy(event -> assertThat(event).isInstanceOfSatisfying(OrganizationApproved.class, approved -> {
				assertThat(approved.ownerId()).isEqualTo(5L);
				assertThat(approved.approvedBy()).isEqualTo(1L);
			}));
	}

	@Test
	void cannotApproveTwice() {
		Organization garage = pendingGarage();
		garage.approve();
		when(organizationRepository.findById(9L)).thenReturn(Optional.of(garage));

		assertThatThrownBy(() -> organizationService.approveOrganization(1L, 9L)).isInstanceOfSatisfying(
				AppException.class, ex -> assertThat(ex.getCode()).isEqualTo(ErrorCode.ORGANIZATION_STATUS_INVALID));
	}

	@Test
	void rejectsOpeningHoursThatAreNotRanges() {
		when(organizationRepository.findById(9L)).thenReturn(Optional.of(pendingGarage()));

		assertThatThrownBy(() -> organizationService.updateOrganizationSchedule(9L,
				new UpdateOrganizationScheduleRequest(Map.of("mon", "all day"), 30, 2)))
			.isInstanceOfSatisfying(AppException.class,
					ex -> assertThat(ex.getCode()).isEqualTo(ErrorCode.ORGANIZATION_SCHEDULE_INVALID));
	}

	@Test
	void unknownOrganizationIsNotFound() {
		when(organizationRepository.findById(404L)).thenReturn(Optional.empty());

		assertThatThrownBy(() -> organizationService.getOrganization(404L)).isInstanceOfSatisfying(AppException.class,
				ex -> assertThat(ex.getCode()).isEqualTo(ErrorCode.RESOURCE_NOT_FOUND));
	}

}
