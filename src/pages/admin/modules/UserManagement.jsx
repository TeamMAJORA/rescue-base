import {
    useEffect,
    useMemo,
    useRef,
    useState
} from "react";
import { askConfirm } from "../../../utils/dialogs";
import LoadingState from "../../../components/system/LoadingState";
import { notifyError, notifySuccess } from "../../../utils/dialogs";
import FilterSheet from "../../../components/system/FilterSheet";

const API = import.meta.env.VITE_BACKEND_URL;

const initialAddForm = {
    firstName: "",
    lastName: "",
    username: "",
    email: "",
    password: "",
    role: "adopter",
};

const initialEditForm = {
    firstName: "",
    lastName: "",
    username: "",
    role: "adopter",
    status: "active",
    verified: false,
};

const roles = [
    { value: "admin", label: "Admin" },
    { value: "adopter", label: "Adopter" },
    { value: "foster", label: "Foster" },
    { value: "volunteer", label: "Volunteer" },
    { value: "staff", label: "Staff" },
];

export default function UserManagement() {
    const token = localStorage.getItem("token");
    const [users, setUsers] = useState([]);
    const [loading, setLoading] = useState(true);
    const [message, setMessage] = useState("");
    const [showAddForm, setShowAddForm] = useState(false);
    const [addForm, setAddForm] = useState(initialAddForm);
    const [addingUser, setAddingUser] = useState(false);
    const [editingUser, setEditingUser] = useState(null);
    const [editForm, setEditForm] = useState(initialEditForm);
    const [reviewingApplication, setReviewingApplication] = useState(null);
    const [rejectionReason, setRejectionReason] = useState("");
    const [reviewing, setReviewing] = useState(false);
    // Row "⋯" menu: which user it is for, and where it sits on screen (fixed, so the table can't clip it)
    const [openMenuUserId, setOpenMenuUserId] = useState(null);
    const [openMenuPosition, setOpenMenuPosition] = useState({ top: 0, right: 0 });
    const roleSelectRef = useRef(null);
    const totalUsers = users.length;

    const activeUsers = useMemo(() => {
        return users.filter(
            (user) => user.status !== "disabled"
        ).length;
    }, [users]);

    const pendingApplications = useMemo(() => {
        return users.filter(
            (user) =>
                user.roleApplication?.status === "pending"
        );
    }, [users]);

    async function fetchUsers() {
        try {
            setLoading(true);
            setMessage("");

            const response = await fetch(`${API}/api/users`, {
                headers: {
                    Authorization: `Bearer ${token}`,
                    "ngrok-skip-browser-warning": "true",
                },
            });

            const data = await response.json();

            if (!response.ok || !data.success) {
                setMessage(
                    data.message || "Failed to fetch users."
                );
                return;
            }

            notifySuccess("Users fetched successfully.");
            setUsers(data.users || []);
        } catch (error) {
            console.error("Fetch users error:", error);
            setMessage(
                "Server error while fetching users."
            );
        } finally {
            setLoading(false);
        }
    }

    function handleAddFormChange(e) {
        const { name, value } = e.target;

        setAddForm((previous) => ({
            ...previous,
            [name]: value,
        }));
    }

    function handleEditFormChange(e) {
        const { name, value } = e.target;

        setEditForm((previous) => ({
            ...previous,
            [name]: value,
        }));
    }

    function handleVerifiedChange(e) {
        setEditForm((previous) => ({
            ...previous,
            verified: e.target.value === "true",
        }));
    }

    function handleChangeRole(user) {
        handleEditUser(user);
        // Wait for the popup to render, then jump to the Role field
        window.setTimeout(() => roleSelectRef.current?.focus(), 50);
    }

    function handleEditUser(user) {
        setEditingUser(user);

        setEditForm({
            firstName: user.firstName || "",
            lastName: user.lastName || "",
            username: user.username || "",
            role: user.role || "adopter",
            status: user.status || "active",
            verified: Boolean(user.verified),
        });

        setShowAddForm(false);
        setMessage("");
    }

    async function handleDeactivateUser(user) {
        const confirmed = await askConfirm({ title: `Deactivate ${user.username || user.name || "this user"}?`, confirmLabel: "Deactivate", danger: true });

        if (!confirmed) return false;

        try {
            setMessage("");

            const response = await fetch(
                `${API}/api/users/${user._id}/deactivate`,
                {
                    method: "PATCH",
                    headers: {
                        Authorization: `Bearer ${token}`,
                        "ngrok-skip-browser-warning": "true",
                    },
                }
            );

            const data = await response.json();

            if (!response.ok || !data.success) {
                setMessage(
                    data.message || "Failed to deactivate user."
                );
                notifyError("Failed to deactivate user.");
                return false;
            }

            await fetchUsers();
            notifySuccess("User deactivated successfully.");
            return true;
        } catch (error) {
            console.error("Deactivate user error:", error);
            setMessage(
                "Server error while deactivating user."
            );
            return false;
        }
    }

    function handleCancelEdit() {
        setEditingUser(null);
        setEditForm(initialEditForm);
        setMessage("");
    }

    function handleCancelAdd() {
        setShowAddForm(false);
        setAddForm(initialAddForm);
        setMessage("");
    }

    async function handleAddUser(e) {
        e.preventDefault();

        if (addingUser) return;

        try {
            setAddingUser(true);
            setMessage("");

            const response = await fetch(`${API}/api/users`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${token}`,
                    "ngrok-skip-browser-warning": "true",
                },
                body: JSON.stringify(addForm),
            });

            const data = await response.json();

            if (!response.ok || !data.success) {
                setMessage(
                    data.message || "Failed to create user."
                );
                return;
            }

            setAddForm(initialAddForm);
            setShowAddForm(false);

            await fetchUsers();
            notifySuccess("User created successfully.");
        } catch (error) {
            console.error("Add user error:", error);
            setMessage(
                "Server error while creating user."
            );
            notifyError("Failed to create user.");
        } finally {
            setAddingUser(false);
        }
    }

    // Names are only sent when changed: accounts made at login have none yet, and that's allowed
    function changedEditFields() {
        const fields = { ...editForm };
        if (fields.firstName === (editingUser.firstName || "")) delete fields.firstName;
        if (fields.lastName === (editingUser.lastName || "")) delete fields.lastName;
        return fields;
    }

    async function handleUpdateUser(e) {
        e.preventDefault();

        if (!editingUser) return;

        try {
            setMessage("");

            const response = await fetch(
                `${API}/api/users/${editingUser._id}`,
                {
                    method: "PATCH",
                    headers: {
                        "Content-Type": "application/json",
                        Authorization: `Bearer ${token}`,
                        "ngrok-skip-browser-warning": "true",
                    },
                    body: JSON.stringify(changedEditFields()),
                }
            );

            const data = await response.json();

            if (!response.ok || !data.success) {
                setMessage(
                    data.message || "Failed to update user."
                );
                return;
            }

            setEditingUser(null);
            setEditForm(initialEditForm);

            await fetchUsers();
            setMessage("User updated successfully.");
            notifySuccess("User updated successfully.");
        } catch (error) {
            console.error("Update user error:", error);
            setMessage(
                "Server error while updating user."
            );
            notifyError("Failed to update user.");
        }
    }

    async function handleReviewApplication(decision) {
        if (!reviewingApplication || reviewing) return;

        if (
            decision === "rejected" &&
            !rejectionReason.trim()
        ) {
            setMessage("Please provide a rejection reason.");
            return;
        }

        const applicantName =
            reviewingApplication.username ||
            reviewingApplication.name ||
            "this user";

        const confirmed = await askConfirm({ title: `Are you sure you want to ${decision} ${applicantName}'s role application?`, confirmLabel: decision.charAt(0).toUpperCase() + decision.slice(1), danger: decision === "rejected" });

        if (!confirmed) return;

        try {
            setReviewing(true);
            setMessage("");

            const response = await fetch(
                `${API}/api/users/${reviewingApplication._id}/role-application`,
                {
                    method: "PATCH",
                    headers: {
                        "Content-Type": "application/json",
                        Authorization: `Bearer ${token}`,
                        "ngrok-skip-browser-warning": "true",
                    },
                    body: JSON.stringify({
                        decision,
                        rejectionReason:
                            decision === "rejected"
                                ? rejectionReason.trim()
                                : "",
                    }),
                }
            );

            const data = await response.json();

            if (!response.ok || !data.success) {
                setMessage(
                    data.message ||
                    "Failed to review role application."
                );
                return;
            }


            setReviewingApplication(null);
            setRejectionReason("");

            await fetchUsers();
            setMessage(
                decision === "approved"
                    ? "Role application approved successfully."
                    : "Role application rejected successfully."
            );
            notifySuccess(
                decision === "approved"
                    ? "Role application approved successfully."
                    : "Role application rejected successfully."
            );
        } catch (error) {
            console.error("Review role application error:", error);

            setMessage(
                "Server error while reviewing role application."
            );
        } finally {
            setReviewing(false);
        }
    }

    async function handleReactivateUser(user) {
        const confirmed = await askConfirm({
            title: `Reactivate ${user.username || user.name || "this user"}?`,
            message: "They will be able to log in again.",
            confirmLabel: "Reactivate",
        });

        if (!confirmed) return false;

        try {
            setMessage("");

            const response = await fetch(`${API}/api/users/${user._id}`, {
                method: "PATCH",
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${token}`,
                    "ngrok-skip-browser-warning": "true",
                },
                body: JSON.stringify({ status: "active" }),
            });

            const data = await response.json();

            if (!response.ok || !data.success) {
                setMessage(data.message || "Failed to reactivate user.");
                return false;
            }

            await fetchUsers();
            setMessage("User reactivated.");
            notifySuccess("User reactivated successfully.");
            return true;
        } catch (error) {
            console.error("Reactivate user error:", error);
            setMessage("Server error while reactivating user.");
            notifyError("Failed to reactivate user.");
            return false;
        }
    }

    useEffect(() => {
        fetchUsers(); // eslint-disable-line react-hooks/set-state-in-effect -- load data on mount
    }, []); // eslint-disable-line react-hooks/exhaustive-deps

    // Close the "⋯" menu on any outside click, scroll or resize
    useEffect(() => {
        if (!openMenuUserId) return undefined;
        const close = () => setOpenMenuUserId(null);
        document.addEventListener("click", close);
        window.addEventListener("scroll", close, true);
        window.addEventListener("resize", close);
        return () => {
            document.removeEventListener("click", close);
            window.removeEventListener("scroll", close, true);
            window.removeEventListener("resize", close);
        };
    }, [openMenuUserId]);

    // ----- Search and filters -----
    const [search, setSearch] = useState("");
    const [roleFilter, setRoleFilter] = useState("all");
    const [statusFilter, setStatusFilter] = useState("all");

    const savedUser = (() => {
        try {
            return JSON.parse(localStorage.getItem("rescuebase_user") || "{}");
        } catch {
            return {};
        }
    })();
    const myEmail = String(savedUser.email || "").trim().toLowerCase();

    const deactivatedUsers = totalUsers - activeUsers;

    const roleCounts = users.reduce((counts, user) => {
        const role = user.role || "adopter";
        counts[role] = (counts[role] || 0) + 1;
        return counts;
    }, {});

    const visibleUsers = users.filter((user) => {
        const name = String(user.username || user.name || "").toLowerCase();
        const email = String(user.email || "").toLowerCase();
        const term = search.trim().toLowerCase();
        const isDisabled = user.status === "disabled";

        if (term && !name.includes(term) && !email.includes(term)) return false;
        if (roleFilter !== "all" && (user.role || "adopter") !== roleFilter) return false;
        if (statusFilter === "active" && isDisabled) return false;
        if (statusFilter === "disabled" && !isDisabled) return false;
        return true;
    });

    function initials(user) {
        return (
            String(user.username || user.name || user.email || "?")
                .trim()
                .split(/\s+/)
                .slice(0, 2)
                .map((part) => part[0])
                .join("")
                .toUpperCase() || "?"
        );
    }

    // Green for success, red for problems
    const messageTone = /success|created|updated|deactivated|reactivated|approved|rejected success/i.test(message)
        && !/fail|error|can't|cannot|only/i.test(message)
        ? "success"
        : "error";

    const roleLabel = (value) =>
        roles.find((role) => role.value === value)?.label || value || "Adopter";

    return (
        <section className="um-page">
            {/* Stats */}
            <div className="um-strip">
                <div className="um-strip-total">
                    <b>{totalUsers}</b>
                    <small>Total users</small>
                </div>
                <div>
                    <small>Active</small>
                    <b>{activeUsers}</b>
                </div>
                <div>
                    <small>Deactivated</small>
                    <b>{deactivatedUsers}</b>
                </div>
                <div>
                    <small>Adopters</small>
                    <b>{roleCounts.adopter || 0}</b>
                </div>
            </div>

            {message && !showAddForm && !editingUser && (
                <p className={`gs-alert ${messageTone} um-message`}>{message}</p>
            )}

            {/* Role applications */}
            <section className="gs-card um-apps">
                <div className="um-apps-head">
                    <div>
                        <h3>Role applications</h3>
                        <p>Adopters asking to become a foster, volunteer or staff.</p>
                    </div>

                    <span className={`um-count ${pendingApplications.length ? "has" : ""}`}>
                        {pendingApplications.length
                            ? `${pendingApplications.length} waiting`
                            : "None waiting"}
                    </span>
                </div>

                {pendingApplications.map((user) => {
                    const isOpen = reviewingApplication?._id === user._id;

                    return (
                        <article className="um-app" key={user._id}>
                            <div className="um-who">
                                <span className="um-avatar">{initials(user)}</span>
                                <div>
                                    <b>{user.username || user.name || "Unnamed user"}</b>
                                    <span>
                                        {user.email} · wants to be{" "}
                                        <strong>{roleLabel(user.roleApplication?.targetRole)}</strong>
                                    </span>
                                    <p>{user.roleApplication?.reason || "No reason given."}</p>
                                </div>
                            </div>

                            {isOpen ? (
                                <div className="um-app-review">
                                    <label className="afr-reason">
                                        <span>
                                            Reason for rejection <em>(only needed to reject)</em>
                                        </span>
                                        <textarea
                                            rows="2"
                                            value={rejectionReason}
                                            onChange={(e) => setRejectionReason(e.target.value)}
                                        />
                                    </label>

                                    <div className="um-actions">
                                        <button
                                            type="button"
                                            className="gs-btn ghost"
                                            onClick={() => {
                                                setReviewingApplication(null);
                                                setRejectionReason("");
                                            }}
                                        >
                                            Cancel
                                        </button>
                                        <button
                                            type="button"
                                            className="gs-btn um-danger"
                                            disabled={reviewing}
                                            onClick={() => handleReviewApplication("rejected")}
                                        >
                                            Reject
                                        </button>
                                        <button
                                            type="button"
                                            className="gs-btn primary"
                                            disabled={reviewing}
                                            onClick={() => handleReviewApplication("approved")}
                                        >
                                            Approve
                                        </button>
                                    </div>
                                </div>
                            ) : (
                                <div className="um-actions">
                                    <button
                                        type="button"
                                        className="gs-btn primary"
                                        onClick={() => {
                                            setReviewingApplication(user);
                                            setRejectionReason("");
                                        }}
                                    >
                                        Review
                                    </button>
                                </div>
                            )}
                        </article>
                    );
                })}
            </section>

            {/* All users */}
            <section className="gs-card">
                <div className="um-list-head">
                    <h3>All users</h3>

                    <button
                        type="button"
                        className="gs-btn"
                        onClick={() => {
                            setShowAddForm(true);
                            setEditingUser(null);
                            setMessage("");
                        }}
                    >
                        + Add user
                    </button>
                </div>

                <div className="um-tools">
                    <input aria-label="Search name or email"
                        type="search"
                        className="um-search"
                        placeholder="Search name or email"
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                    />

                    <FilterSheet activeCount={(roleFilter !== "all") + (statusFilter !== "all")} onReset={() => { setRoleFilter("all"); setStatusFilter("all"); }} resultLabel={`Show ${visibleUsers.length} ${visibleUsers.length === 1 ? "user" : "users"}`}>
                        <div className="um-role-tabs" role="tablist" aria-label="Filter by role">
                            {[{ value: "all", label: "All", count: totalUsers }, ...roles.map((role) => ({ ...role, count: roleCounts[role.value] || 0 }))].map((tab) => (
                                <button
                                    key={tab.value}
                                    type="button"
                                    role="tab"
                                    aria-selected={roleFilter === tab.value}
                                    className={roleFilter === tab.value ? "is-on" : ""}
                                    onClick={() => setRoleFilter(tab.value)}
                                >
                                    {tab.label} <span>{tab.count}</span>
                                </button>
                            ))}
                        </div>

                        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} aria-label="Status">
                            <option value="all">All statuses</option>
                            <option value="active">Active</option>
                            <option value="disabled">Deactivated</option>
                        </select>
                    </FilterSheet>
                </div>

                {loading ? (
                    <LoadingState label="Loading users…" />
                ) : visibleUsers.length === 0 ? (
                    <p className="rp-empty">No users match your search.</p>
                ) : (
                    <div className="um-table-wrap">
                        <table className="um-table">
                            <thead>
                                <tr>
                                    <th>User</th>
                                    <th>Role</th>
                                    <th>Status</th>
                                    <th>Email status</th>
                                    <th className="um-right"><span className="um-sr">Actions</span></th>
                                </tr>
                            </thead>
                            <tbody>
                                {visibleUsers.map((user) => {
                                    const isDisabled = user.status === "disabled";
                                    const isMe = myEmail && String(user.email || "").toLowerCase() === myEmail;

                                    return (
                                        <tr
                                            key={user._id}
                                            className={`um-row${isDisabled ? " is-off" : ""}`}
                                            tabIndex={0}
                                            onClick={() => handleEditUser(user)}
                                            onKeyDown={(event) => {
                                                if (event.key === "Enter") handleEditUser(user);
                                            }}
                                        >
                                            <td>
                                                <div className="um-who">
                                                    <span className="um-avatar">{initials(user)}</span>
                                                    <div>
                                                        <b>
                                                            {user.username || user.name || "Unnamed user"}
                                                            {isMe && <span className="um-you">You</span>}
                                                        </b>
                                                        <span>{user.email}</span>
                                                    </div>
                                                </div>
                                            </td>
                                            <td>
                                                <span className={`um-role r-${user.role || "adopter"}`}>
                                                    {roleLabel(user.role)}
                                                </span>
                                            </td>
                                            <td>
                                                <span className={`um-status ${isDisabled ? "off" : user.status === "pending" ? "pending" : "on"}`}>
                                                    <i />
                                                    {isDisabled ? "Deactivated" : user.status === "pending" ? "Pending" : "Active"}
                                                </span>
                                            </td>
                                            <td>
                                                <span className={user.verified ? "um-verified" : "um-unverified"}>
                                                    {user.verified ? "Verified" : "Not verified"}
                                                </span>
                                            </td>
                                            <td>
                                                {!isMe && (
                                                    <div className="um-actions um-right" onClick={(event) => event.stopPropagation()}>
                                                        <button
                                                            type="button"
                                                            className="um-more"
                                                            aria-label={`More actions for ${user.username || user.name || "this user"}`}
                                                            aria-expanded={openMenuUserId === user._id}
                                                            onClick={(event) => {
                                                                event.stopPropagation();
                                                                const rect = event.currentTarget.getBoundingClientRect();
                                                                setOpenMenuPosition({ top: rect.bottom + 4, right: window.innerWidth - rect.right });
                                                                setOpenMenuUserId(openMenuUserId === user._id ? null : user._id);
                                                            }}
                                                        >
                                                            <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                                                                <circle cx="5" cy="12" r="2" />
                                                                <circle cx="12" cy="12" r="2" />
                                                                <circle cx="19" cy="12" r="2" />
                                                            </svg>
                                                        </button>

                                                        {openMenuUserId === user._id && (
                                                            <div
                                                                className="um-menu"
                                                                role="menu"
                                                                style={{ top: openMenuPosition.top, right: openMenuPosition.right }}
                                                            >
                                                                <button type="button" role="menuitem" onClick={() => { setOpenMenuUserId(null); handleEditUser(user); }}>
                                                                    Edit details
                                                                </button>
                                                                <button type="button" role="menuitem" onClick={() => { setOpenMenuUserId(null); handleChangeRole(user); }}>
                                                                    Change role
                                                                </button>
                                                                {isDisabled ? (
                                                                    <button type="button" role="menuitem" className="is-ok" onClick={() => { setOpenMenuUserId(null); handleReactivateUser(user); }}>
                                                                        Reactivate
                                                                    </button>
                                                                ) : (
                                                                    <button type="button" role="menuitem" className="is-danger" onClick={() => { setOpenMenuUserId(null); handleDeactivateUser(user); }}>
                                                                        Deactivate
                                                                    </button>
                                                                )}
                                                            </div>
                                                        )}
                                                    </div>
                                                )}
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                )}
            </section>

            {/* Add user pop-up */}
            {showAddForm && (
                <div className="ao-confirm-backdrop" onClick={handleCancelAdd}>
                    <form className="um-modal" onSubmit={handleAddUser} onClick={(e) => e.stopPropagation()}>
                        <h3>Add user</h3>

                        <div className="um-name-row">
                            <label className="gs-field">
                                First name
                                <input name="firstName" value={addForm.firstName} autoComplete="off" onChange={handleAddFormChange} required />
                            </label>
                            <label className="gs-field">
                                Last name
                                <input name="lastName" value={addForm.lastName} autoComplete="off" onChange={handleAddFormChange} required />
                            </label>
                        </div>

                        <label className="gs-field">
                            Username
                            <input name="username" value={addForm.username} autoComplete="off" onChange={handleAddFormChange} required />
                        </label>

                        <label className="gs-field">
                            Email
                            <input type="email" name="email" value={addForm.email} autoComplete="off" onChange={handleAddFormChange} required />
                        </label>

                        <label className="gs-field">
                            Password
                            <input type="password" name="password" value={addForm.password} onChange={handleAddFormChange} required />
                        </label>

                        <label className="gs-field">
                            Role
                            <select name="role" value={addForm.role} onChange={handleAddFormChange}>
                                {roles.map((role) => (
                                    <option key={role.value} value={role.value}>
                                        {role.label}
                                    </option>
                                ))}
                            </select>
                        </label>

                        {message && <p className={`gs-alert ${messageTone}`}>{message}</p>}

                        <div className="um-actions um-right">
                            <button type="button" className="gs-btn ghost" onClick={handleCancelAdd}>
                                Cancel
                            </button>
                            <button type="submit" className="gs-btn primary" disabled={addingUser}>
                                {addingUser ? "Adding…" : "Add user"}
                            </button>
                        </div>
                    </form>
                </div>
            )}

            {/* Edit user pop-up */}
            {editingUser && (
                <div className="ao-confirm-backdrop" onClick={handleCancelEdit}>
                    <form className="um-modal" onSubmit={handleUpdateUser} onClick={(e) => e.stopPropagation()}>
                        <h3>Edit user</h3>
                        <p className="um-modal-sub">{editingUser.email}</p>

                        <div className="um-name-row">
                            <label className="gs-field">
                                First name
                                <input name="firstName" value={editForm.firstName} autoComplete="off" onChange={handleEditFormChange} />
                            </label>
                            <label className="gs-field">
                                Last name
                                <input name="lastName" value={editForm.lastName} autoComplete="off" onChange={handleEditFormChange} />
                            </label>
                        </div>

                        <label className="gs-field">
                            Username
                            <input name="username" value={editForm.username} autoComplete="off" onChange={handleEditFormChange} required />
                        </label>

                        <label className="gs-field">
                            Role
                            <select
                                ref={roleSelectRef}
                                name="role"
                                value={editForm.role}
                                onChange={handleEditFormChange}
                                disabled={Boolean(myEmail) && String(editingUser.email || "").toLowerCase() === myEmail}
                            >
                                {roles.map((role) => (
                                    <option key={role.value} value={role.value}>
                                        {role.label}
                                    </option>
                                ))}
                            </select>
                        </label>

                        {Boolean(myEmail) && String(editingUser.email || "").toLowerCase() === myEmail && (
                            <small className="um-self-note">You can&apos;t change your own role. Ask another admin.</small>
                        )}

                        <label className="gs-field">
                            Status
                            <select name="status" value={editForm.status} onChange={handleEditFormChange}>
                                <option value="active">Active</option>
                                <option value="pending">Pending</option>
                                <option value="disabled">Deactivated</option>
                            </select>
                        </label>

                        <label className="gs-field">
                            Email verified
                            <select value={String(editForm.verified)} onChange={handleVerifiedChange}>
                                <option value="true">Verified</option>
                                <option value="false">Not verified</option>
                            </select>
                        </label>

                        {message && <p className={`gs-alert ${messageTone}`}>{message}</p>}

                        <div className="um-actions um-right">
                            {!(Boolean(myEmail) && String(editingUser.email || "").toLowerCase() === myEmail) && (
                                editingUser.status === "disabled" ? (
                                    <button
                                        type="button"
                                        className="gs-btn um-ok um-modal-left"
                                        onClick={async () => {
                                            const done = await handleReactivateUser(editingUser);
                                            if (done) {
                                                setEditingUser(null);
                                                setEditForm(initialEditForm);
                                            }
                                        }}
                                    >
                                        Reactivate
                                    </button>
                                ) : (
                                    <button
                                        type="button"
                                        className="gs-btn um-danger um-modal-left"
                                        onClick={async () => {
                                            const done = await handleDeactivateUser(editingUser);
                                            if (done) {
                                                setEditingUser(null);
                                                setEditForm(initialEditForm);
                                            }
                                        }}
                                    >
                                        Deactivate
                                    </button>
                                )
                            )}
                            <button type="button" className="gs-btn ghost" onClick={handleCancelEdit}>
                                Cancel
                            </button>
                            <button type="submit" className="gs-btn primary">
                                Save changes
                            </button>
                        </div>
                    </form>
                </div>
            )}
        </section>
    );
}
