/*
This helper was added because "Find my location on the map" requests would seem to silently fail, as if they were a frontend application code bug.

I used AI to create exhaustive failure checks (usually checking if navigator.geolocation is available + whether the connection is over https
 */

const HTTPS_LOCATION_MESSAGE =
	"Location access requires HTTPS on this browser. Open this site over HTTPS and try again.";

const isLocalHostname = (hostname: string): boolean => {
	return (
		hostname === "localhost" ||
		hostname === "127.0.0.1" ||
		hostname.endsWith(".localhost")
	);
};

export const getGeolocationSetupErrorMessage = (): string | null => {
	if (
		typeof window !== "undefined" &&
		window.location.protocol === "http:" &&
		!window.isSecureContext &&
		!isLocalHostname(window.location.hostname)
	) {
		return HTTPS_LOCATION_MESSAGE;
	}

	if (typeof navigator === "undefined" || !navigator.geolocation) {
		return "Geolocation is not supported by this browser.";
	}

	return null;
};

export const getGeolocationPositionErrorMessage = (
	error: GeolocationPositionError,
): string => {
	switch (error.code) {
		case error.PERMISSION_DENIED:
			return "Location permission denied.";
		case error.POSITION_UNAVAILABLE:
			return "Location information unavailable.";
		case error.TIMEOUT:
			return "Location request timed out.";
		default:
			return "Unable to get your location.";
	}
};
