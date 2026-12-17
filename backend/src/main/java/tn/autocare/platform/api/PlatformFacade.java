package tn.autocare.platform.api;

public interface PlatformFacade {

	boolean isPlatformFeatureEnabled(PlatformFeature feature);

	/** FEATURE_DISABLED (503) while an admin has paused the feature. */
	void requirePlatformFeature(PlatformFeature feature);

}
