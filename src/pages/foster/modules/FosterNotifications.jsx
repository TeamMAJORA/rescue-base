import { useEffect } from "react";
import { markAllNotificationsRead } from "../../../utils/savedNotifications";
import NotificationPanel from "../../../components/notifications/NotificationPanel";

export default function FosterNotifications({
    open,
    notifications,
    onClose,
    setActivePage,
    onOpenAdopterPage,
    refresh,
}) {
    useEffect(() => {
        function close(e) {
            if (e.key === "Escape") {
                onClose();
            }
        }
        window.addEventListener("keydown", close);

        return () =>
            window.removeEventListener("keydown", close);
    }, [onClose]);

    if (!open) return null;

    async function handleMarkAllRead() {
        await markAllNotificationsRead().catch((error) =>
            console.error("Mark all notifications read error:", error)
        );

        await refresh?.();
    }

    async function handleNotification(notification) {
        const token = localStorage.getItem("token");

        try {
            if (!notification.read && token) {
                const response = await fetch(
                    `${import.meta.env.VITE_BACKEND_URL}/api/notifications/${notification._id}/read`,
                    {
                        method: "PATCH",
                        headers: {
                            Authorization: `Bearer ${token}`,
                            "ngrok-skip-browser-warning": "true",
                        },
                    }
                );

                if (!response.ok) {
                    console.error("Failed to mark notification as read.");
                }
            }
        } catch (error) {
            console.error(
                "Mark notification as read error:",
                error
            );
        }

        await refresh?.();

        switch (notification.type) {
            case "application_update":
                setActivePage("application");
                break;

            case "foster_update":
            case "vaccination": // a foster pet's shot is due
                setActivePage("assignment");
                break;

            // These pages are on the Adopter dashboard
            case "lost_found_update":
                onOpenAdopterPage?.("lost-found");
                break;

            case "donation":
            case "donation_update":
                onOpenAdopterPage?.("donation-history");
                break;

            case "feedback_reply":
                onOpenAdopterPage?.("feedback");
                break;

            default:
                setActivePage("dashboard");
                break;
        }

        onClose();
    }
    
    return (
        <div className="foster-notification-overlay" onClick={onClose}>
            <div onClick={(event) => event.stopPropagation()}>
                <NotificationPanel
                    className="is-static"
                    items={notifications.map((notification) => ({ ...notification, id: notification._id }))}
                    unreadCount={notifications.filter((notification) => !notification.read).length}
                    onItemClick={handleNotification}
                    onMarkAllRead={handleMarkAllRead}
                />
            </div>
        </div>
    );
}