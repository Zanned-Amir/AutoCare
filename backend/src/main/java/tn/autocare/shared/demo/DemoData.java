package tn.autocare.shared.demo;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;
import java.util.Optional;

/**
 * Example accounts and businesses for pre-prod and dev (autocare.demo.enabled). One list
 * read by the seeders of the auth, organization and provider modules, each creating its
 * own part. Everyone signs in with autocare.demo.password.
 */
public final class DemoData {

	public record DemoAccount(String email, String fullName, String phone) {
	}

	/** {@code service}: catalog service name; {@code price} in TND, null = on quote. */
	public record DemoOffer(String service, boolean atHome, BigDecimal price) {
	}

	public record DemoBusiness(DemoAccount owner, String name, String description, String phone, String governorate,
			String city, String address, String serviceZone, double latitude, double longitude,
			Map<String, String> hours, List<DemoOffer> offers) {
	}

	public static final DemoAccount ADMIN = new DemoAccount("admin@demo.autocare.tn", "Admin Démo", null);

	public static final List<DemoAccount> CLIENTS = List.of(
			new DemoAccount("client@demo.autocare.tn", "Sami Ben Ali", "+216 22 111 222"),
			new DemoAccount("cliente@demo.autocare.tn", "Amira Trabelsi", "+216 98 333 444"));

	private static final Map<String, String> WEEK = Map.of("mon", "08:00-12:30,14:00-18:00", "tue",
			"08:00-12:30,14:00-18:00", "wed", "08:00-12:30,14:00-18:00", "thu", "08:00-12:30,14:00-18:00", "fri",
			"08:00-12:00,14:30-18:00", "sat", "08:00-13:00");

	private static final Map<String, String> LONG_WEEK = Map.of("mon", "07:30-19:00", "tue", "07:30-19:00", "wed",
			"07:30-19:00", "thu", "07:30-19:00", "fri", "07:30-19:00", "sat", "07:30-19:00", "sun", "09:00-13:00");

	public static final List<DemoBusiness> BUSINESSES = List.of(
			new DemoBusiness(new DemoAccount("garage.ennour@demo.autocare.tn", "Karim Ennour", "+216 71 200 300"),
					"Garage Ennour",
					"Mécanique générale toutes marques depuis 2005 : vidange, freinage, suspension. Devis gratuit.",
					"+216 71 200 300", "Tunis", "Tunis", "45 avenue de la Liberté, Lafayette", "Grand Tunis", 36.8156,
					10.1797, WEEK,
					List.of(new DemoOffer("Vidange", false, new BigDecimal("85.000")),
							new DemoOffer("Freinage", false, new BigDecimal("120.000")),
							new DemoOffer("Suspension", false, null))),
			new DemoBusiness(new DemoAccount("pneus.ariana@demo.autocare.tn", "Hichem Jaziri", "+216 70 455 120"),
					"Ariana Pneus Express", "Montage, équilibrage et réparation de pneus, sur place ou à domicile.",
					"+216 70 455 120", "Ariana", "Ariana Ville", "12 rue Mongi Slim", "Ariana, La Soukra, Ennasr",
					36.8665, 10.1647, LONG_WEEK,
					List.of(new DemoOffer("Pneumatiques", true, new BigDecimal("25.000")),
							new DemoOffer("Batterie", true, new BigDecimal("180.000")))),
			new DemoBusiness(new DemoAccount("clim.benarous@demo.autocare.tn", "Walid Hammami", "+216 79 300 811"),
					"Clim Auto Ben Arous",
					"Spécialiste climatisation et refroidissement : recharge, fuites, radiateur.", "+216 79 300 811",
					"Ben Arous", "Mégrine", "Zone industrielle, route de Radès", "Ben Arous, Radès", 36.7685, 10.2321,
					WEEK,
					List.of(new DemoOffer("Climatisation", false, new BigDecimal("90.000")),
							new DemoOffer("Refroidissement", false, null))),
			new DemoBusiness(new DemoAccount("sahel.auto@demo.autocare.tn", "Mehdi Sassi", "+216 73 225 640"),
					"Sahel Auto Service", "Atelier complet à Sousse : diagnostic électronique, électricité, freinage.",
					"+216 73 225 640", "Sousse", "Sousse", "8 boulevard du 14 Janvier", "Sousse, Hammam Sousse",
					35.8288, 10.6405, WEEK,
					List.of(new DemoOffer("Electricite", false, new BigDecimal("60.000")),
							new DemoOffer("Freinage", false, new BigDecimal("110.000")),
							new DemoOffer("Vidange", false, new BigDecimal("80.000")))),
			new DemoBusiness(new DemoAccount("sfax.mecanique@demo.autocare.tn", "Nizar Kammoun", "+216 74 410 902"),
					"Sfax Mécanique Pro",
					"Mécanique et suspension pour particuliers et flottes, véhicules utilitaires.", "+216 74 410 902",
					"Sfax", "Sfax", "Route de Tunis km 3", "Sfax et environs", 34.7615, 10.7523, WEEK,
					List.of(new DemoOffer("Suspension", false, new BigDecimal("150.000")),
							new DemoOffer("Vidange", false, new BigDecimal("75.000")),
							new DemoOffer("Refroidissement", false, null))),
			new DemoBusiness(new DemoAccount("batterie.nabeul@demo.autocare.tn", "Yassine Gharbi", "+216 72 287 515"),
					"Cap Bon Batteries",
					"Dépannage batterie 7j/7 à domicile dans tout le Cap Bon, test gratuit de la batterie.",
					"+216 72 287 515", "Nabeul", "Nabeul", "Avenue Habib Bourguiba", "Nabeul, Hammamet, Korba", 36.4513,
					10.7357, LONG_WEEK, List.of(new DemoOffer("Batterie", true, new BigDecimal("170.000")),
							new DemoOffer("Electricite", true, null))));

	/** {@code fuel}: a FuelType name (ESSENCE, DIESEL, HYBRID, ELECTRIC, LPG). */
	public record DemoVehicle(String ownerEmail, String brand, String model, int year, String fuel, int mileage,
			String plate) {
	}

	public static final List<DemoVehicle> VEHICLES = List.of(
			new DemoVehicle("client@demo.autocare.tn", "Peugeot", "208", 2019, "ESSENCE", 68_400, "215 TU 4821"),
			new DemoVehicle("cliente@demo.autocare.tn", "Kia", "Picanto", 2021, "ESSENCE", 31_200, "228 TU 1307"),
			new DemoVehicle("cliente@demo.autocare.tn", "Renault", "Clio", 2016, "DIESEL", 142_000, "189 TU 6650"));

	/**
	 * Where the demo booking ends up after the seeding. QUOTED = pending with a quote
	 * sent.
	 */
	public enum DemoStage {

		PENDING, QUOTED, CONFIRMED, IN_PROGRESS, COMPLETED, REJECTED, CANCELLED

	}

	/**
	 * {@code vehicle}: index among the client's demo vehicles. {@code daysAhead}: from
	 * today (bookings cannot be in the past). {@code homeAddress}: null = at the garage.
	 * {@code amount}: the quote for QUOTED. {@code text}: refusal or cancellation reason,
	 * or the work done for COMPLETED.
	 */
	public record DemoBooking(String clientEmail, int vehicle, String business, String service, int daysAhead,
			String homeAddress, String note, DemoStage stage, BigDecimal amount, String text) {
	}

	private static final String SAMI = "client@demo.autocare.tn";

	private static final String AMIRA = "cliente@demo.autocare.tn";

	/**
	 * Most of them at Garage Ennour, so its account shows every status in the Pro app.
	 */
	public static final List<DemoBooking> BOOKINGS = List.of(
			new DemoBooking(SAMI, 0, "Garage Ennour", "Vidange", 0, null, "Vidange complète avec filtre à huile.",
					DemoStage.COMPLETED, null, "Vidange 5W30, filtres à huile et à air remplacés."),
			new DemoBooking(AMIRA, 1, "Garage Ennour", "Freinage", 0, null,
					"Bruit au freinage à l'avant depuis une semaine.", DemoStage.IN_PROGRESS, null, null),
			new DemoBooking(SAMI, 0, "Garage Ennour", "Freinage", 1, null, "Plaquettes avant à vérifier.",
					DemoStage.CONFIRMED, null, null),
			new DemoBooking(AMIRA, 1, "Garage Ennour", "Suspension", 2, null,
					"La voiture tape sur les dos d'âne, côté droit.", DemoStage.QUOTED, new BigDecimal("240.000"),
					"Amortisseurs avant + biellettes, pièces et main-d'œuvre."),
			new DemoBooking(SAMI, 0, "Garage Ennour", "Vidange", 3, null, "Vidange avant un long trajet.",
					DemoStage.PENDING, null, null),
			new DemoBooking(AMIRA, 0, "Garage Ennour", "Vidange", 4, null, null, DemoStage.PENDING, null, null),
			new DemoBooking(SAMI, 0, "Ariana Pneus Express", "Pneumatiques", 2, "Rue du Lac Turkana, Les Berges du Lac",
					"Deux pneus avant à remplacer (195/55 R16).", DemoStage.CONFIRMED, null, null),
			new DemoBooking(AMIRA, 1, "Clim Auto Ben Arous", "Climatisation", 1, null, "La clim ne refroidit plus.",
					DemoStage.REJECTED, null, "Plus de créneau cette semaine, merci de choisir la semaine prochaine."),
			new DemoBooking(SAMI, 0, "Sahel Auto Service", "Electricite", 5, null, "Voyant batterie allumé.",
					DemoStage.CANCELLED, null, "Problème réglé entre-temps."));

	private DemoData() {
	}

	public static Optional<DemoBusiness> findBusiness(String name) {
		return BUSINESSES.stream().filter(business -> business.name().equals(name)).findFirst();
	}

}
