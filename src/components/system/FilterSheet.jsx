import { useState } from "react";
import useCloseOnEscape from "../../hooks/useCloseOnEscape";
import "../../styles/components/FilterSheet.css";

// Filter dropdowns and chips: inline on desktop (this wrapper takes no space there),
// a "Filters" button that opens a bottom sheet on phones.
// Keep the search box outside this component so it stays visible on phones.
export default function FilterSheet({ activeCount = 0, onReset, resultLabel = "Done", title = "Filters", children }) {
    const [isOpen, setIsOpen] = useState(false);
    const closeSheet = () => setIsOpen(false);

    useCloseOnEscape(isOpen, closeSheet);

    return (
        <>
            <button type="button" className="fsheet-toggle" aria-expanded={isOpen} onClick={() => setIsOpen(true)}>
                <span>{title}</span>
                {activeCount > 0 && <b>{activeCount} on</b>}
            </button>

            {isOpen && <div className="fsheet-backdrop" onClick={closeSheet} aria-hidden="true" />}

            <div className={`fsheet${isOpen ? " is-open" : ""}`} role={isOpen ? "dialog" : undefined} aria-label={isOpen ? title : undefined}>
                <div className="fsheet-head">
                    <b>{title}</b>
                    {onReset && (
                        <button type="button" onClick={onReset}>
                            Reset
                        </button>
                    )}
                </div>

                {children}

                <button type="button" className="fsheet-done" onClick={closeSheet}>
                    {resultLabel}
                </button>
            </div>
        </>
    );
}
