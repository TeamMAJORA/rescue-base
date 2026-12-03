import { useEffect } from "react";
import TimeField from "./TimeField";
import { toDayValue } from "../../utils/formatDate";

// "HH:mm" of this moment, the same format TimeField uses
function currentTimeValue() {
    const now = new Date();
    return `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
}

// Optional time that follows the clock (like the dashboard) until the person picks one.
// isLive: the parent keeps it, so the value sent on submit is always the time shown.
// A day other than today can't use "now": the field empties and stops following the clock.
export default function LiveTimeField({ day, value, onChange, isLive, onLiveChange, ariaLabel, floating = true }) {
    const isToday = !day || day === toDayValue();

    useEffect(() => {
        if (!isLive) return undefined;
        if (!isToday) {
            onLiveChange(false);
            onChange("");
            return undefined;
        }
        const tick = () => {
            const now = currentTimeValue();
            if (now !== value) onChange(now);
        };
        tick();
        const timer = setInterval(tick, 1000);
        return () => clearInterval(timer);
    }, [isLive, isToday, value, onChange, onLiveChange]);

    return (
        <div className="live-timefield">
            <TimeField
                value={value}
                onChange={(time) => {
                    onLiveChange(false);
                    onChange(time);
                }}
                ariaLabel={ariaLabel}
                placeholder="Optional"
                minuteStep={1}
                clearable
                defaultTime={currentTimeValue()}
                floating={floating}
            />
            {isLive ? (
                <span className="live-timefield-now" aria-label="Following the current time">Now</span>
            ) : (
                isToday && (
                    <button type="button" className="live-timefield-reset" onClick={() => onLiveChange(true)}>
                        Use current time
                    </button>
                )
            )}
        </div>
    );
}
