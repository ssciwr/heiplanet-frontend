import { Modal, Spin } from "antd";
import L from "leaflet";
import { Camera, FileText, Info, MapPin, Minus, Plus } from "lucide-react";
import { useEffect, useState } from "react";
import { AboutContent } from "../../../static/Footer.tsx";
import { errorStore } from "../../../stores/ErrorStore";
import type { Model } from "../../../types/model";
import {
	getGeolocationPositionErrorMessage,
	getGeolocationSetupErrorMessage,
} from "../../../utils/geolocation";
import ModelDetailsModal from "./ModelDetailsModal";

interface ScreenshotOptions {
	mimeType?: "image/png" | "image/jpeg" | "image/webp";
	quality?: number;
	width?: number;
	height?: number;
	pixelRatio?: number;
}

interface SimpleMapScreenshoterOptions {
	hidden?: boolean;
	preventDownload?: boolean;
	cropImageByInnerWH?: boolean;
	hideElementsWithSelectors?: string[];
	mimeType?: "image/png" | "image/jpeg" | "image/webp";
	screenName?: () => string;
	domtoimageOptions?: {
		quality?: number;
		bgcolor?: string;
		width?: number;
		height?: number;
		style?: Record<string, string>;
		filter?: (node: Node) => boolean;
		cacheBust?: boolean;
		imagePlaceholder?: string;
		pixelRatio?: number;
	};
}

// Type declaration for the screenshoter plugin
declare module "leaflet" {
	interface SimpleMapScreenshoter extends L.Control {
		takeScreen(
			format?: "blob" | "canvas" | "img",
			options?: ScreenshotOptions,
		): Promise<Blob | string | HTMLCanvasElement>;
	}

	function simpleMapScreenshoter(
		options?: SimpleMapScreenshoterOptions,
	): SimpleMapScreenshoter;
}

interface MobileSideButtonsProps {
	map: L.Map | null;
	modelMetadataLoading: boolean;
	models: Model[];
	selectedModel?: string;
	onModelSelect?: (modelId: string) => void;
}

const MobileSideButtons = ({
	map,
	modelMetadataLoading,
	models,
	selectedModel,
	onModelSelect,
}: MobileSideButtonsProps) => {
	const [isLocating, setIsLocating] = useState<boolean>(false);
	const [isSaving, setIsSaving] = useState<boolean>(false);
	const [showInfo, setShowInfo] = useState<boolean>(false);
	const [showScreenshotErrorModal, setShowScreenshotErrorModal] =
		useState<boolean>(false);
	const [showLocationModal, setShowLocationModal] = useState<boolean>(false);
	const [screenshoter, setScreenshoter] =
		useState<L.SimpleMapScreenshoter | null>(null);
	const [showModelDetails, setShowModelDetails] = useState<boolean>(false);

	useEffect(() => {
		console.log("Show info:", showInfo);
	}, [showInfo]);

	useEffect(() => {
		if (map && !screenshoter) {
			if (typeof L.simpleMapScreenshoter === "function") {
				const initializeScreenshoter = () => {
					try {
						const screenshotPlugin = L.simpleMapScreenshoter({
							hidden: true,
							preventDownload: true,
							cropImageByInnerWH: true,
							hideElementsWithSelectors: [], // css classes, not needed for now.
							mimeType: "image/png",
							screenName: () => `map-screenshot-${Date.now()}`,
						});

						screenshotPlugin.addTo(map);
						setScreenshoter(screenshotPlugin);
					} catch (error) {
						console.error("Error initializing screenshoter:", error);
					}
				};

				if (map.getContainer() && map.getSize().x > 0 && map.getSize().y > 0) {
					initializeScreenshoter();
				} else {
					// sensible pre-screenshot set up..
					map.once("load", initializeScreenshoter);
					map.once("resize", initializeScreenshoter);
				}

				return () => {
					if (screenshoter) {
						try {
							map.removeControl(screenshoter);
						} catch (error) {
							console.error("Error removing screenshoter:", error);
						}
					}
				};
			}
		}
	}, [map, screenshoter]);

	const handleZoomIn = () => {
		if (map) {
			map.zoomIn();
		}
	};

	const handleZoomOut = () => {
		if (map) {
			map.zoomOut();
		}
	};

	const handleLocationRequest = () => {
		const setupErrorMessage = getGeolocationSetupErrorMessage();
		if (setupErrorMessage) {
			errorStore.showError("Location Error", setupErrorMessage);
			return;
		}

		setIsLocating(true);
		setShowLocationModal(true);

		navigator.geolocation.getCurrentPosition(
			(position) => {
				const { latitude, longitude } = position.coords;
				if (map) {
					console.log("Setting map position to: ", latitude, longitude);
					map.flyTo([latitude, longitude], 9, {
						duration: 2,
						easeLinearity: 0.1,
					});
				}
				setIsLocating(false);
				setShowLocationModal(false);
			},
			(error) => {
				const errorMessage = getGeolocationPositionErrorMessage(error);
				console.error("Error getting location:", error);
				errorStore.showError("Location Error", errorMessage);
				setIsLocating(false);
				setShowLocationModal(false);
			},
			{
				enableHighAccuracy: true,
				timeout: 10000,
				maximumAge: 60000,
			},
		);
	};

	const handleSaveScreenshot = async () => {
		if (!map || !screenshoter) {
			console.error("Map or screenshoter not initialized");
			return;
		}

		setIsSaving(true);

		try {
			// Ensure the map has rendered before taking screenshot
			await new Promise((resolve) => setTimeout(resolve, 100));

			const blob = (await screenshoter.takeScreen("blob", {
				mimeType: "image/png",
			})) as Blob;
			const url = URL.createObjectURL(blob);
			const link = document.createElement("a");
			link.href = url;
			link.download = `map-screenshot-${Date.now()}.png`;
			link.click();

			URL.revokeObjectURL(url);

			console.log("Screenshot saved successfully");
		} catch {
			setShowScreenshotErrorModal(true);
		} finally {
			setIsSaving(false);
		}
	};

	const circularButtonSize = 18;

	// Get button styles - always purple
	const getButtonStyle = () => {
		return {
			backgroundColor: "#667eea",
			background: "#6d63c8",
		};
	};

	const modals = (
		<div>
			<Modal
				title=""
				open={showInfo}
				onCancel={() => setShowInfo(false)}
				footer={null}
				width={400}
			>
				<AboutContent />
			</Modal>

			<Modal
				title="Screenshot Error"
				open={showScreenshotErrorModal}
				onOk={() => setShowScreenshotErrorModal(false)}
				onCancel={() => setShowScreenshotErrorModal(false)}
				okText="OK"
				cancelButtonProps={{ style: { display: "none" } }}
			>
				<p>Error saving screenshot. Please reload the map and try again.</p>
			</Modal>

			<Modal
				title="Finding Your Location"
				open={showLocationModal}
				footer={null}
				closable={false}
				centered
				width={300}
			>
				<div style={{ textAlign: "center", padding: "20px 0" }}>
					<Spin size="large" />
					<p style={{ marginTop: "16px", marginBottom: 0 }}>Zooming to you!</p>
				</div>
			</Modal>

			<ModelDetailsModal
				isOpen={showModelDetails}
				onClose={() => setShowModelDetails(false)}
				models={models}
				selectedModelId={selectedModel || ""}
				onModelSelect={onModelSelect || (() => {})}
				showCurrentModelFirst={true}
			/>
		</div>
	);

	// Mobile: circular buttons split across both sides
	return (
		<>
			<div
				data-testid="mobile-side-buttons"
				className="mobile-side-buttons mobile-side-buttons-mobile mobile-side-buttons-right"
			>
				<button
					type="button"
					onClick={handleZoomIn}
					aria-label="Zoom in"
					title="Zoom in"
					className="btn-icon"
					style={getButtonStyle()}
				>
					<Plus size={circularButtonSize} />
				</button>

				<button
					type="button"
					onClick={handleZoomOut}
					aria-label="Zoom out"
					title="Zoom out"
					className="btn-icon"
					style={getButtonStyle()}
				>
					<Minus size={circularButtonSize} />
				</button>

				<button
					type="button"
					onClick={handleLocationRequest}
					disabled={isLocating}
					aria-label="Show my location"
					title="Show my location"
					className="btn-icon"
					style={getButtonStyle()}
				>
					<MapPin size={circularButtonSize} />
				</button>
			</div>

			<div
				data-testid="mobile-side-buttons-left"
				className="mobile-side-buttons mobile-side-buttons-mobile mobile-side-buttons-left"
			>
				<button
					type="button"
					onClick={handleSaveScreenshot}
					disabled={isSaving || !screenshoter}
					aria-label="Take screenshot"
					className="btn-icon"
					style={getButtonStyle()}
					title={
						!screenshoter ? "Screenshot plugin not loaded" : "Take screenshot"
					}
				>
					<Camera size={circularButtonSize} />
				</button>
				<button
					type="button"
					onClick={() => setShowInfo(true)}
					aria-label="About"
					title="About"
					className="btn-icon"
					style={getButtonStyle()}
				>
					<Info size={circularButtonSize} />
				</button>

				<button
					type="button"
					onClick={() => setShowModelDetails(true)}
					aria-label="Model info"
					title="Model info"
					className="btn-icon"
					disabled={
						modelMetadataLoading || !selectedModel || models.length === 0
					}
					style={getButtonStyle()}
				>
					<FileText size={circularButtonSize} />
				</button>
			</div>
			{modals}
		</>
	);
};

export default MobileSideButtons;
