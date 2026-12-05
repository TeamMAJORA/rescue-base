import { lazy, Suspense, useEffect, useRef, useState } from "react";
import LoadingState from "../system/LoadingState";

// Leaflet is heavy, so the map code only downloads once the section is near the screen
const PublicGISMap = lazy(() =>
    import("../system/PublicGISMap").catch(() => ({ default: MapCodeFailedToLoad }))
);

function MapCodeFailedToLoad({ onUnavailable }) {
    useEffect(() => onUnavailable(), [onUnavailable]);
    return null;
}

// Report types shown on the map, with the same pin icons as the map itself
const TYPE_FILTERS = [
    { key: "stray", label: "Strays", icon: "/gis/stray-marker.svg" },
    { key: "lost", label: "Lost", icon: "/gis/lost-pet-marker.svg" },
    { key: "found", label: "Found", icon: "/gis/found-pet-marker.svg" },
    { key: "shelter", label: "Shelters", icon: "/gis/shelter-pin.svg" },
    { key: "clinic", label: "Clinics", icon: "/gis/clinic-pin.svg" },
];

const TIME_FILTERS = [
    { days: 30, label: "30 days" },
    { days: null, label: "All time" },
];

const REPORT_ACTIONS = ["Report a lost pet", "Report a found pet", "Report a stray"];

export default function GISSection({ onSignup }) {
    const sectionRef = useRef(null);
    const [isNearScreen, setIsNearScreen] = useState(false);
    const [isMapUnavailable, setIsMapUnavailable] = useState(false);
    const [types, setTypes] = useState(TYPE_FILTERS.map((filter) => filter.key));
    const [dogs, setDogs] = useState(true);
    const [cats, setCats] = useState(true);
    const [days, setDays] = useState(30);
    // How many of each kind the map has (after the Dogs/Cats and time filters); null until it loads
    const [counts, setCounts] = useState(null);

    useEffect(() => {
        const section = sectionRef.current;
        if (!section || !("IntersectionObserver" in window)) {
            setIsNearScreen(true);
            return undefined;
        }

        const observer = new IntersectionObserver(
            ([entry]) => {
                if (!entry.isIntersecting) return;
                setIsNearScreen(true);
                observer.disconnect();
            },
            { rootMargin: "400px 0px" }
        );
        observer.observe(section);
        return () => observer.disconnect();
    }, []);

    // Shown on the map right now; 0 means the filters hide everything
    const shownPlaces = counts
        ? (types.includes("shelter") ? counts.shelter : 0) + (types.includes("clinic") ? counts.clinic : 0)
        : 0;
    const isMapEmpty = counts !== null && counts.shownReports + shownPlaces === 0;

    function showEverything() {
        setTypes(TYPE_FILTERS.map((filter) => filter.key));
        setDogs(true);
        setCats(true);
        setDays(null);
    }

    function toggleType(key) {
        setTypes((current) =>
            current.includes(key) ? current.filter((type) => type !== key) : [...current, key]
        );
    }

    return (
        <section
            className={`gis-section${isMapUnavailable ? " is-map-unavailable" : ""}`}
            id="lost-found-map"
            ref={sectionRef}
        >
            <div className="gis-heading">
                <h2>Lost a pet, found one, or spotted a stray?</h2>
                <p>See recent reports near you and add your own.</p>
            </div>

            <div className="gis-report-actions">
                {REPORT_ACTIONS.map((label) => (
                    <button key={label} type="button" className="gis-report-btn" onClick={onSignup}>
                        {label}
                    </button>
                ))}
            </div>

            {isMapUnavailable ? (
                <p className="gis-unavailable">
                    The map isn't available right now. You can still report a pet using the buttons above.
                </p>
            ) : (
                <>
                    <div className="gis-filters">
                        {/* One row of chips; on a phone it scrolls sideways instead of wrapping */}
                        <div className="gis-filter-group gis-type-filters" role="group" aria-label="What to show">
                            {TYPE_FILTERS.map((filter) => (
                                <button
                                    key={filter.key}
                                    type="button"
                                    className={`gis-filter ${types.includes(filter.key) ? "gis-filter-active" : ""}`}
                                    aria-pressed={types.includes(filter.key)}
                                    disabled={counts !== null && counts[filter.key] === 0}
                                    onClick={() => toggleType(filter.key)}
                                >
                                    <img src={filter.icon} alt="" aria-hidden="true" />
                                    {filter.label}
                                    {counts && <span className="gis-filter-count">{counts[filter.key]}</span>}
                                </button>
                            ))}
                        </div>

                        <div className="gis-filter-options">
                        <div className="gis-filter-group gis-animal-filters" role="group" aria-label="Animals">
                            <button
                                type="button"
                                className={`gis-filter ${dogs ? "gis-filter-active" : ""}`}
                                aria-pressed={dogs}
                                onClick={() => setDogs((value) => !value)}
                            >
                                Dogs
                            </button>
                            <button
                                type="button"
                                className={`gis-filter ${cats ? "gis-filter-active" : ""}`}
                                aria-pressed={cats}
                                onClick={() => setCats((value) => !value)}
                            >
                                Cats
                            </button>
                        </div>

                        <div className="gis-time-toggle" role="group" aria-label="Time range">
                            {TIME_FILTERS.map((filter) => (
                                <button
                                    key={filter.label}
                                    type="button"
                                    className={days === filter.days ? "is-active" : ""}
                                    aria-pressed={days === filter.days}
                                    onClick={() => setDays(filter.days)}
                                >
                                    {filter.label}
                                </button>
                            ))}
                        </div>
                        </div>
                    </div>

                    <div className="gis-map-container">
                        {isNearScreen && (
                            <Suspense fallback={<div className="public-gis-message"><LoadingState label="Loading map…" inline /></div>}>
                                <PublicGISMap
                                    landingMode
                                    filters={{ types, dogs, cats, days }}
                                    onCounts={setCounts}
                                    onUnavailable={() => setIsMapUnavailable(true)}
                                />
                            </Suspense>
                        )}

                        {isMapEmpty && (
                            <div className="gis-map-empty">
                                <div>
                                    Nothing to show with these filters.
                                    <button type="button" onClick={showEverything}>Show everything</button>
                                </div>
                            </div>
                        )}
                    </div>

                </>
            )}
        </section>
    );
}
