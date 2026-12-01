package tn.autocare.provider.event;

import java.util.Map;
import java.util.stream.Collectors;

import org.springframework.boot.autoconfigure.condition.ConditionalOnBooleanProperty;
import org.springframework.modulith.events.ApplicationModuleListener;
import org.springframework.stereotype.Component;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import tn.autocare.catalog.api.AutoServiceDto;
import tn.autocare.catalog.api.CatalogFacade;
import tn.autocare.organization.api.OrganizationApproved;
import tn.autocare.organization.api.OrganizationFacade;
import tn.autocare.provider.dto.OfferProviderServiceRequest;
import tn.autocare.provider.repository.ProviderServiceRepository;
import tn.autocare.provider.service.ProviderOfferService;
import tn.autocare.shared.demo.DemoData;
import tn.autocare.shared.demo.DemoData.DemoOffer;

/**
 * Demo mode only: when a demo business is approved, it starts offering its example
 * services. Other businesses are ignored.
 */
@Slf4j
@Component
@ConditionalOnBooleanProperty("autocare.demo.enabled")
@RequiredArgsConstructor
class DemoServicesListener {

	private final OrganizationFacade organizationFacade;

	private final CatalogFacade catalogFacade;

	private final ProviderOfferService offerService;

	private final ProviderServiceRepository providerServiceRepository;

	@ApplicationModuleListener
	void on(OrganizationApproved event) {
		String name = organizationFacade.getOrganization(event.organizationId()).name();
		DemoData.findBusiness(name).ifPresent(business -> {
			Map<String, Long> catalog = catalogFacade.listActiveAutoServices()
				.stream()
				.collect(Collectors.toMap(AutoServiceDto::name, AutoServiceDto::id, (a, b) -> a));
			for (DemoOffer offer : business.offers()) {
				Long serviceId = catalog.get(offer.service());
				if (serviceId != null && !providerServiceRepository
					.existsByOrganizationIdAndServiceId(event.organizationId(), serviceId)) {
					offerService.offerProviderService(event.organizationId(),
							new OfferProviderServiceRequest(serviceId, offer.atHome(), offer.price()));
				}
			}
			log.info("Seeded demo services of {}", name);
		});
	}

}
