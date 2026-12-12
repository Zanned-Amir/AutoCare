package tn.autocare.provider.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.util.Map;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import tn.autocare.catalog.api.CatalogFacade;
import tn.autocare.organization.api.OrganizationFacade;
import tn.autocare.organization.api.OrganizationStatus;
import tn.autocare.organization.api.OrganizationSummary;
import tn.autocare.organization.api.OrganizationType;
import tn.autocare.provider.dto.OfferProviderServiceRequest;
import tn.autocare.provider.dto.ProviderServiceResponse;
import tn.autocare.provider.entity.ProviderService;
import tn.autocare.provider.repository.ProviderServiceRepository;
import tn.autocare.shared.exception.AppException;
import tn.autocare.shared.exception.ErrorCode;

/** Unit test: the rules for offering a service, with every collaborator mocked. */
@ExtendWith(MockitoExtension.class)
class ProviderOfferServiceTest {

	private static final long ORG = 7L;

	private static final long VIDANGE = 1L;

	@Mock
	ProviderServiceRepository repository;

	@Mock
	ProviderProfileService profileService;

	@Mock
	OrganizationFacade organizationFacade;

	@Mock
	CatalogFacade catalogFacade;

	@Mock
	ServiceNames serviceNames;

	@InjectMocks
	ProviderOfferService offerService;

	private void organizationOfType(OrganizationType type) {
		when(organizationFacade.getOrganization(ORG)).thenReturn(
				new OrganizationSummary(ORG, "Garage", type, OrganizationStatus.APPROVED, 1L, "Tunis", "Tunis"));
	}

	@Test
	void offersACatalogServiceAndReindexesTheProfile() {
		organizationOfType(OrganizationType.PROVIDER);
		when(catalogFacade.existsActiveAutoService(VIDANGE)).thenReturn(true);
		when(repository.existsByOrganizationIdAndServiceId(ORG, VIDANGE)).thenReturn(false);
		when(repository.save(any(ProviderService.class))).thenAnswer(call -> call.getArgument(0));
		when(serviceNames.activeServiceNames()).thenReturn(Map.of(VIDANGE, "Vidange"));

		ProviderServiceResponse response = offerService.offerProviderService(ORG,
				new OfferProviderServiceRequest(VIDANGE, true, new BigDecimal("85.000")));

		assertThat(response.serviceName()).isEqualTo("Vidange");
		assertThat(response.atHome()).isTrue();
		assertThat(response.indicativePrice()).isEqualByComparingTo("85");
		verify(profileService).reindexProfile(ORG);
	}

	@Test
	void sellersCannotOfferServices() {
		organizationOfType(OrganizationType.SELLER);

		assertThatThrownBy(
				() -> offerService.offerProviderService(ORG, new OfferProviderServiceRequest(VIDANGE, false, null)))
			.isInstanceOfSatisfying(AppException.class,
					ex -> assertThat(ex.getCode()).isEqualTo(ErrorCode.ORGANIZATION_NOT_PROVIDER));
		verify(repository, never()).save(any());
	}

	@Test
	void rejectsAServiceOutsideTheCatalog() {
		organizationOfType(OrganizationType.PROVIDER);
		when(catalogFacade.existsActiveAutoService(VIDANGE)).thenReturn(false);

		assertThatThrownBy(
				() -> offerService.offerProviderService(ORG, new OfferProviderServiceRequest(VIDANGE, false, null)))
			.isInstanceOfSatisfying(AppException.class,
					ex -> assertThat(ex.getCode()).isEqualTo(ErrorCode.PROVIDER_SERVICE_UNAVAILABLE));
	}

	@Test
	void rejectsAServiceOfferedTwice() {
		organizationOfType(OrganizationType.PROVIDER);
		when(catalogFacade.existsActiveAutoService(VIDANGE)).thenReturn(true);
		when(repository.existsByOrganizationIdAndServiceId(ORG, VIDANGE)).thenReturn(true);

		assertThatThrownBy(
				() -> offerService.offerProviderService(ORG, new OfferProviderServiceRequest(VIDANGE, false, null)))
			.isInstanceOfSatisfying(AppException.class,
					ex -> assertThat(ex.getCode()).isEqualTo(ErrorCode.PROVIDER_SERVICE_ALREADY_OFFERED));
		verify(profileService, never()).reindexProfile(any());
	}

}
