
import { useCallback, useEffect, useMemo, useState } from "react";
import "../../../styles/admin/IntakeForecast.css";
import { formatDateTime, formatMonth } from "../../../utils/formatDate";
import LoadingState from "../../../components/system/LoadingState";
import Icon from "../../../components/system/Icon";
import { notify, notifyError } from "../../../utils/dialogs";

const API = (import.meta.env.VITE_BACKEND_URL || "").replace(/\/+$/, "");

function formatNumber(value, digits = 0) {
    if (typeof value !== "number" || !Number.isFinite(value)) return "—";

    return value.toLocaleString(undefined, {
        minimumFractionDigits: digits,
        maximumFractionDigits: digits,
    });
}

// In testing, most forecasts landed within 3 animals of the real count
const USUAL_RANGE = 3;

// Shown under the forecast so staff treat it as a guide
const FORECAST_LIMITS = [
    "The model was trained on monthly counts; an incomplete current month may reduce forecast reliability.",
    "Predictions are estimates, not guaranteed counts.",
];

// "2026-11" -> chart / table month labels
function monthLabel(key, options = { short: true }) {
    return key ? formatMonth(`${key}-01T00:00:00`, options) : "—";
}

// Top of the y-axis: 4 whole-number steps (3 -> 4, 7 -> 8, 13 -> 16)
function niceMax(value) {
    if (value <= 4) return 4;
    const step = Math.ceil(value / 4);
    return step * 4;
}

function ForecastChart({ history, target }) {
    const [hover, setHover] = useState(null);

    const columns = [
        ...history.map((month) => ({
            key: month.month,
            label: monthLabel(month.month),
            full: monthLabel(month.month, { short: false }),
            intake: Number(month.intake) || 0,
            adoptions: Number(month.adoptions) || 0,
        })),
        {
            key: "forecast",
            label: monthLabel(target?.month),
            full: target?.label || "Next month",
            forecast: Number(target?.roundedPredictedIntake) || 0,
            raw: Number(target?.predictedIntake),
            isForecast: true,
        },
    ];

    const top = niceMax(
        Math.max(0, ...columns.map((c) => Math.max(c.intake || 0, c.adoptions || 0, c.forecast || 0)))
    );
    const ticks = Array.from({ length: 5 }, (_, i) => (top / 4) * i);
    const pct = (value) => `${(value / top) * 100}%`;

    if (history.length === 0) {
        return <p className="if2-muted">No monthly history yet.</p>;
    }

    return (
        <div className="if2-chart" onMouseLeave={() => setHover(null)}>
            <div className="if2-plot">
                {ticks.map((tick) => (
                    <div className="if2-gridline" key={tick} style={{ bottom: pct(tick) }}>
                        <span>{tick}</span>
                    </div>
                ))}

                <div className="if2-cols">
                    {columns.map((col, index) => (
                        <div
                            key={col.key}
                            className={`if2-col${col.isForecast ? " is-forecast" : ""}`}
                            role="img"
                            tabIndex={0}
                            onMouseEnter={() => setHover(index)}
                            onFocus={() => setHover(index)}
                            onBlur={() => setHover(null)}
                            aria-label={
                                col.isForecast
                                    ? `${col.full}: forecast ${col.forecast} animals`
                                    : `${col.full}: ${col.intake} intakes, ${col.adoptions} adoptions`
                            }
                        >
                            <div className="if2-bars">
                                {col.isForecast ? (
                                    <div className="if2-bar is-forecast" style={{ height: pct(col.forecast) }} />
                                ) : (
                                    <>
                                        <div className="if2-bar is-intake" style={{ height: pct(col.intake) }} />
                                        <div className="if2-bar is-adoption" style={{ height: pct(col.adoptions) }} />
                                    </>
                                )}

                                {hover === index && (
                                    <div className={`if2-tip${index >= columns.length - 3 ? " is-left" : ""}`}>
                                        <b>{col.full}</b>
                                        {col.isForecast ? (
                                            <>
                                                Forecast: {col.forecast} animals
                                                {Number.isFinite(col.raw) && <small>LSTM output {col.raw.toFixed(2)}</small>}
                                            </>
                                        ) : (
                                            <>
                                                {col.intake} intakes · {col.adoptions} adoptions
                                            </>
                                        )}
                                    </div>
                                )}
                            </div>
                        </div>
                    ))}
                </div>
            </div>

            <div className="if2-months">
                {columns.map((col) => (
                    <span key={col.key} className={col.isForecast ? "is-forecast" : ""}>
                        {col.label}
                        {col.isForecast && <small>forecast</small>}
                    </span>
                ))}
            </div>
        </div>
    );
}

export default function IntakeForecast() {
    const [forecast, setForecast] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    const loadForecast = useCallback(async () => {
        setLoading(true);
        setError("");

        try {
            const token = localStorage.getItem("token");

            if (!token) {
                throw new Error("Your login token was not found. Please sign in again.");
            }

            const response = await fetch(
                `${API}/api/analytics/intake-forecast`,
                {
                    method: "GET",
                    headers: {
                        Accept: "application/json",
                        Authorization: `Bearer ${token}`,
                        "ngrok-skip-browser-warning": "true",
                    },
                }
            );

            const data = await response.json().catch(() => null);

            if (!response.ok) {
                throw new Error(
                    data?.message ||
                    `Could not load the forecast (HTTP ${response.status}).`
                );
            }

            if (!data?.success || !data?.target) {
                throw new Error("The server returned an incomplete forecast.");
            }
            notify("Intake forecast loaded.");

            setForecast(data);
        } catch (err) {
            console.error("[Intake Forecast UI]", err);
            notifyError("Failed to load the intake forecast.");
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        loadForecast(); // eslint-disable-line react-hooks/set-state-in-effect -- load data on mount
    }, [loadForecast]);

    // Shelter space, to show the monthly average as a share of it (the card works without it)
    const [shelterCapacity, setShelterCapacity] = useState(null);

    useEffect(() => {
        fetch(`${API}/api/settings/capacity`, {
            headers: {
                Authorization: `Bearer ${localStorage.getItem("token")}`,
                "ngrok-skip-browser-warning": "true",
            },
        })
            .then((response) => (response.ok ? response.json() : null))
            .then((data) => setShelterCapacity(Number(data?.shelterCapacity) || null))
            .catch((error) => console.error("Shelter capacity error:", error));
    }, []);

    const history = useMemo(() => forecast?.history || [], [forecast]);
    const target = forecast?.target;
    const [showData, setShowData] = useState(true); // monthly table starts open
    // Accuracy note on the forecast number: shown on hover/keyboard focus, or toggled by a tap on phones
    const [isAccuracyNoteOpen, setIsAccuracyNoteOpen] = useState(false);

    const stats = useMemo(() => {
        const intakes = history.map((m) => Number(m.intake) || 0);
        const total = intakes.reduce((sum, n) => sum + n, 0);
        const max = Math.max(0, ...intakes);
        const busiest = max > 0 ? history[intakes.lastIndexOf(max)] : null;

        return {
            total,
            average: history.length ? total / history.length : 0,
            busiest: busiest ? monthLabel(busiest.month, { short: true, withYear: false }) : "—",
            busiestCount: max,
        };
    }, [history]);

    return (
        <section className="if2-page">
            <div className="if2-toprow">
                {forecast && !error ? (
                    <div className="if2-status">
                        <i aria-hidden="true" />
                        Model online
                        {forecast.generatedAt && (
                            <span>
                                · <span className="if2-updated-word">updated </span>
                                {formatDateTime(forecast.generatedAt)}
                            </span>
                        )}
                    </div>
                ) : (
                    <div />
                )}

                <button className="if2-refresh" type="button" onClick={loadForecast} disabled={loading} aria-label="Refresh forecast">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
                        <path d="M21 12a9 9 0 1 1-2.6-6.4M21 4v5h-5" />
                    </svg>
                    <span className="if2-refresh-label">{loading ? "Loading…" : "Refresh forecast"}</span>
                </button>
            </div>

            {error && (
                <div className="if2-error" role="alert">
                    <div>
                        <b>Unable to load the forecast</b>
                        <p>{error}</p>
                        <small>Check that the backend and the Python AI service are both running.</small>
                    </div>
                    <button type="button" onClick={loadForecast}>
                        Try again
                    </button>
                </div>
            )}

            {loading && !forecast ? (
                <LoadingState label="Loading the forecast…" />
            ) : (
                forecast && (
                    <>
                        <div className="um-strip if2-strip">
                            <div className="um-strip-total">
                                <b>{formatNumber(target?.roundedPredictedIntake)}</b>
                                <small>Animals expected in {target?.label || "next month"}</small>
                                <em>
                                    Usually between {Math.max(0, (target?.roundedPredictedIntake ?? 0) - USUAL_RANGE)} and{" "}
                                    {(target?.roundedPredictedIntake ?? 0) + USUAL_RANGE}
                                </em>
                                <span className={`if2-accuracy ${isAccuracyNoteOpen ? "is-open" : ""}`}>
                                    <button
                                        type="button"
                                        className="if2-accuracy-chip"
                                        aria-expanded={isAccuracyNoteOpen}
                                        aria-describedby="if2-accuracy-note"
                                        onClick={() => setIsAccuracyNoteOpen((isOpen) => !isOpen)}
                                        onBlur={() => setIsAccuracyNoteOpen(false)}
                                    >
                                        Estimate only
                                        <Icon name="info" />
                                    </button>
                                    <span className="if2-accuracy-note" id="if2-accuracy-note" role="tooltip">
                                        <strong>Not a perfect prediction.</strong>
                                        <ul>
                                            {FORECAST_LIMITS.map((limit) => (
                                                <li key={limit}>{limit}</li>
                                            ))}
                                        </ul>
                                    </span>
                                </span>
                            </div>
                            <div>
                                <small>Intakes, last {history.length} months</small>
                                <b>{stats.total}</b>
                            </div>
                            <div>
                                <small>Average per month</small>
                                <b>{formatNumber(stats.average, 1)}</b>
                                {shelterCapacity && (
                                    <em>about {Math.round((stats.average / shelterCapacity) * 100)}% of {shelterCapacity} spaces</em>
                                )}
                            </div>
                            <div>
                                <small>Busiest month</small>
                                <b>{stats.busiest}</b>
                                {stats.busiestCount > 0 && <em>{stats.busiestCount} intakes</em>}
                            </div>
                        </div>

                        <section className="if2-card">
                            <div className="if2-head">
                                <div>
                                    <h3>Intake history and forecast</h3>
                                    <p>Last {history.length} months of intakes and adoptions, then next month's forecast.</p>
                                </div>
                                <div className="if2-legend">
                                    <span><i className="is-intake" />Intakes</span>
                                    <span><i className="is-adoption" />Adoptions</span>
                                    <span><i className="is-forecast" />Forecast</span>
                                </div>
                            </div>

                            <ForecastChart history={history} target={target} />

                            <button type="button" className="if2-toggle" onClick={() => setShowData(!showData)} aria-expanded={showData}>
                                {showData ? "▾ Hide monthly data" : "▸ Show monthly data (intakes, adoptions, releases)"}
                            </button>

                            {showData && (
                                <div className="if2-table-wrap">
                                    <table className="if2-table">
                                        <thead>
                                            <tr>
                                                <th>Month</th>
                                                <th>Intakes</th>
                                                <th>Adoptions</th>
                                                <th>Releases</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {history.map((month) => (
                                                <tr key={month.month}>
                                                    <td>{monthLabel(month.month, { short: false })}</td>
                                                    <td>{formatNumber(month.intake)}</td>
                                                    <td>{formatNumber(month.adoptions)}</td>
                                                    <td>{formatNumber(month.releases)}</td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            )}

                            <p className="if2-foot">
                                Model: {forecast.model || "RESCUEBASE_LSTM_INTAKE"} · {history.length} months in, 1 month out
                            </p>
                        </section>
                    </>
                )
            )}
        </section>
    );
}
