// One notification dropdown for every role (Admin, Staff, Volunteer, Foster, Adopter)
import { useEffect, useRef } from "react";
import "../../styles/components/NotificationPanel.css";
import { formatDate } from "../../utils/formatDate";
import useCloseOnEscape from "../../hooks/useCloseOnEscape";

// Icon per notification type (reuses the sidebar icons; shown in one brown shade)
const ICON_BY_TYPE = {
    application_update: "/icons/sidebar/clipboard-brown.svg",
    role_application: "/icons/sidebar/role-brown.svg",
    adoption_update: "/icons/heart-brown.svg",
    interview: "/icons/sidebar/clipboard-brown.svg",
    foster_update: "/icons/sidebar/brown paw.svg",
    medical_update: "/icons/sidebar/medical-brown.svg",
    vaccination: "/icons/sidebar/medical-brown.svg",
    donation: "/icons/sidebar/donation-brown.svg",
    donation_update: "/icons/sidebar/donation-brown.svg",
    pet_available: "/icons/heart-brown.svg",
    rescue_update: "/icons/sidebar/LostnFound-brown.svg",
    lost_found_update: "/icons/sidebar/LostnFound-brown.svg",
    feedback_reply: "/icons/sidebar/Feedback-brown.svg",
};
const DEFAULT_ICON = "/icons/sidebar/notification-brown.svg";

function timeAgo(value) {
    const date = new Date(value);
    if (!value || Number.isNaN(date.getTime())) return "";

    const seconds = Math.max(0, Math.floor((Date.now() - date.getTime()) / 1000));
    if (seconds < 60) return "just now";

    const minutes = Math.floor(seconds / 60);
    if (minutes < 60) return `${minutes} minute${minutes === 1 ? "" : "s"} ago`;

    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours} hour${hours === 1 ? "" : "s"} ago`;

    const days = Math.floor(hours / 24);
    if (days < 7) return days === 1 ? "a day ago" : `${days} days ago`;

    return formatDate(date, { withYear: false });
}

// To-do reminders (pinned) first, then unread, then read; each group keeps its newest-first order
function sortPinnedThenUnread(items) {
    const rank = (item) => (item.pinned ? 0 : item.read ? 2 : 1);
    return [...items].sort((first, second) => rank(first) - rank(second));
}

// items: [{ id, title, message, read, pinned, type, createdAt }]
// unreadCount: how many can be marked read (summary reminders don't count)
// onClose: closes the panel on Escape or a tap outside it. Taps on the bell itself are ignored
// (the panel and its bell share one wrapper), so the bell can still toggle it.
export default function NotificationPanel({ items, unreadCount, onItemClick, onMarkAllRead, onClose, className = "" }) {
    const panelRef = useRef(null);

    useCloseOnEscape(Boolean(onClose), () => onClose?.());

    useEffect(() => {
        if (!onClose) return undefined;

        function closeOnOutsideTap(event) {
            const bellAndPanel = panelRef.current?.parentElement;
            if (bellAndPanel && !bellAndPanel.contains(event.target)) onClose();
        }

        document.addEventListener("pointerdown", closeOnOutsideTap);
        return () => document.removeEventListener("pointerdown", closeOnOutsideTap);
    }, [onClose]);

    return (
        <div ref={panelRef} className={`np-panel ${className}`} role="dialog" aria-label="Notifications">
            <div className="np-head">
                <span>Notifications</span>

                {unreadCount > 0 && onMarkAllRead && (
                    <button type="button" className="np-readall" onClick={onMarkAllRead}>
                        Mark all as read
                    </button>
                )}
            </div>

            <div className="np-list">
                {items.length === 0 ? (
                    <p className="np-empty">You're all caught up.</p>
                ) : (
                    sortPinnedThenUnread(items).map((item) => (
                        <button
                            key={item.id}
                            type="button"
                            className={`np-item ${item.read ? "" : "is-unread"}`}
                            onClick={() => onItemClick(item)}
                        >
                            <span
                                className="np-icon"
                                style={{ "--icon": `url("${ICON_BY_TYPE[item.type] || DEFAULT_ICON}")` }}
                                aria-hidden="true"
                            />

                            <span className="np-body">
                                <span className="np-text">
                                    <b>{item.title}</b> {item.message}
                                </span>
                                {item.createdAt && <small>{timeAgo(item.createdAt)}</small>}
                            </span>

                            {!item.read && <span className="np-dot" aria-label="Unread" />}
                        </button>
                    ))
                )}
            </div>
        </div>
    );
}