import { useState, useEffect } from "react";
import { useStore } from "../store";
import {
  Plus,
  Search,
  X,
  Pencil,
  Trash2,
  ChevronLeft,
  ChevronRight,
  Filter,
  Calendar,
} from "lucide-react";
import Pagination from "../components/Pagination";

export default function UserMaster() {
  const { users, setUsers, addUser, getAuthHeaders, API_URL } = useStore();
  
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 20;

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isEditMode, setIsEditMode] = useState(false);
  const [editingUserId, setEditingUserId] = useState(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [formData, setFormData] = useState({
    name: "",
    username: "",
    mobile: "",
    email: "",
    password: "",
    role: "user",
  });

  const fetchUsers = async () => {
    try {
      const res = await fetch(`${API_URL}/auth/users`, {
        headers: getAuthHeaders(),
      });
      if (res.ok) setUsers(await res.json());
    } catch (err) {
      console.error("Failed to fetch users", err);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, []);

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (isEditMode && editingUserId) {
      // Update existing user
      try {
        const res = await fetch(`${API_URL}/auth/users/${editingUserId}`, {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            ...getAuthHeaders(),
          },
          body: JSON.stringify(formData),
        });
        if (res.ok) {
          fetchUsers();
        }
      } catch (err) {
        console.error("Failed to update user", err);
      }
    } else {
      // Add new user
      const success = await addUser(formData);
      if (success) fetchUsers();
    }

    closeModal();
  };

  const handleEdit = (user) => {
    setIsEditMode(true);
    setEditingUserId(user._id || user.id);
    setFormData({
      name: user.name || "",
      username: user.username || "",
      mobile: user.mobile || "",
      email: user.email || "",
      password: "", // Don't populate password
      role: user.role || "user",
    });
    setIsModalOpen(true);
  };

  const handleDelete = async (userId) => {
    if (
      !window.confirm(
        "Are you sure you want to delete this user? This action cannot be undone.",
      )
    ) {
      return;
    }

    try {
      const res = await fetch(`${API_URL}/auth/users/${userId}`, {
        method: "DELETE",
        headers: getAuthHeaders(),
      });
      if (res.ok) {
        fetchUsers();
      } else {
        const data = await res.json();
        alert(data.message || "Failed to delete user");
      }
    } catch (err) {
      console.error("Failed to delete user", err);
    }
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setIsEditMode(false);
    setEditingUserId(null);
    setFormData({
      name: "",
      username: "",
      mobile: "",
      email: "",
      password: "",
      role: "user",
    });
  };

  const handleAddNew = () => {
    setIsEditMode(false);
    setEditingUserId(null);
    setFormData({
      name: "",
      username: "",
      mobile: "",
      email: "",
      password: "",
      role: "user",
    });
    setIsModalOpen(true);
  };

  // Format date helper
  const formatDate = (dateString) => {
    if (!dateString) return "-";
    const date = new Date(dateString);
    return date.toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  // Filter users based on search
  const filteredUsers = users.filter(
    (user) =>
      user.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      user.email?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      user.role?.toLowerCase().includes(searchTerm.toLowerCase()),
  );

  return (
    <div className="text-gray-900 bg-gray-50">
      {/* Header Area */}
      <div className="flex flex-row items-center justify-between gap-3 mb-1">
        <div>
          <h1 className="text-lg font-semibold text-gray-900">User Management</h1>
          <p className="text-gray-600 text-xs">
            Manage access and permissions for your team
            {/* <span className="ml-1 px-1.5 py-0.5 bg-primary-100 text-primary-700 rounded text-xs font-semibold">
              {filteredUsers.length} Users
            </span> */}
          </p>
        </div>

        <button
          onClick={handleAddNew}
          className="flex items-center justify-center gap-1.5 px-3 py-1 bg-brand-red text-white rounded-lg hover:bg-red-700 transition-colors text-sm font-semibold"
        >
          <Plus className="w-3.5 h-3.5" />
          Add User
        </button>
      </div>

      {/* Main Content Card */}
      <div className="bg-white border border-gray-200 rounded-lg shadow-xs overflow-hidden">
        {/* Search */}
        <div className="p-1 flex flex-col md:flex-row gap-4 items-center justify-between bg-gray-50">
          <div className="flex gap-2 w-full md:w-auto">
            <div className="relative w-full md:w-80 group">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 group-focus-within:text-brand-red transition-colors" />
              <input
                type="text"
                placeholder="Search by name, email, or role..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-10 pr-4 py-1 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-brand-red focus:ring-1 focus:ring-brand-red transition-all placeholder:text-slate-400"
              />
            </div>
            <button
              onClick={() => setSearchTerm("")}
              disabled={!searchTerm}
              className={`px-3 py-1 text-sm font-semibold rounded-lg border transition-colors flex items-center justify-center ${
                searchTerm
                  ? "text-slate-500 hover:text-slate-700 bg-slate-200 hover:bg-slate-200 border-slate-200 cursor-pointer"
                  : "text-slate-800 bg-slate-300 border-slate-100 cursor-not-allowed"
              }`}
            >
              Reset
            </button>
          </div>
        </div>

        {/* Table */}
        <div className="overflow-x-auto max-h-[calc(100vh-250px)] overflow-y-auto">
          <table className="w-full text-xs border-collapse">
            <thead className="bg-gray-200 border-b border-gray-200 text-gray-700 sticky top-0 z-10">
              <tr>
                <th className="px-3 py-2 text-left font-bold tracking-wide whitespace-nowrap w-12 text-center">
                  #
                </th>
                <th className="px-3 py-2 text-left font-bold tracking-wide whitespace-nowrap min-w-[150px]">
                  User Details
                </th>
                <th className="px-3 py-2 text-left font-bold tracking-wide whitespace-nowrap">Role</th>
                <th className="px-3 py-2 text-left font-bold tracking-wide whitespace-nowrap">
                  Workspace(s)
                </th>
                <th className="px-3 py-2 text-left font-bold tracking-wide whitespace-nowrap">
                  Created at
                </th>
                <th className="px-3 py-2 text-center font-bold tracking-wide whitespace-nowrap">Status</th>
                <th className="px-3 py-2 text-right font-bold tracking-wide whitespace-nowrap">Actions</th>
              </tr>
            </thead>
            <tbody className="bg-white">
              {filteredUsers.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage).map((user, index) => {
                 const actualIndex = (currentPage - 1) * itemsPerPage + index;
                 return (
                <tr
                  key={user._id || user.id}
                  className="border-b border-gray-200 hover:bg-gray-50 transition-colors"
                >
                  <td className="border-r border-slate-200 px-3 py-1 text-center text-gray-500 align-middle">
                    {actualIndex + 1}
                  </td>
                  <td className="border-r border-slate-200 whitespace-nowrap px-3 py-1 align-middle">
                    <div className="flex items-center gap-2">
                      <div className="w-6 h-6 rounded-full bg-gray-100 border border-gray-200 text-gray-600 flex items-center justify-center font-semibold text-[10px] flex-shrink-0">
                        {user.name?.charAt(0) || "U"}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="font-medium text-gray-900 leading-tight truncate">
                          {user.name}
                        </div>
                        <div className="text-[10px] text-gray-500 flex flex-wrap items-center gap-1 mt-0.5">
                          <span className="truncate">{user.email}</span>
                          {user.mobile && (
                            <>
                              <span className="w-0.5 h-0.5 rounded-full bg-gray-300 flex-shrink-0"></span>
                              <span className="truncate">{user.mobile}</span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className="border-r border-slate-200 whitespace-nowrap px-3 py-1 align-middle">
                    <span
                      className={`inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium capitalize ${
                        user.role === "admin"
                          ? "bg-purple-100 text-purple-700"
                          : user.role === "manager"
                            ? "bg-blue-100 text-blue-700"
                            : user.role === "qr-scan"
                              ? "bg-orange-100 text-orange-700"
                              : "bg-gray-100 text-gray-600"
                      }`}
                    >
                      {user.role || "user"}
                    </span>
                  </td>
                  <td className="border-r border-slate-200 whitespace-nowrap px-3 py-1 align-middle">
                    {user.workspaces && user.workspaces.length > 0 ? (
                      <div className="flex flex-wrap whitespace-nowrap gap-1">
                        {user.workspaces.map((workspace, idx) => (
                          <span
                            key={idx}
                            className="inline-flex items-center whitespace-nowrap px-1.5 py-0.5 rounded text-[10px] font-medium bg-indigo-100 text-indigo-700"
                          >
                            {workspace.name || workspace}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <span className="text-gray-400 text-[10px]">No workspace</span>
                    )}
                  </td>
                  <td className="border-r border-slate-200 whitespace-nowrap px-3 py-1 text-gray-600 align-middle">
                    {formatDate(user.createdAt)}
                  </td>
                  <td className="border-r border-slate-200 px-3 py-1 text-center align-middle">
                    <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium bg-green-100 text-green-700">
                      <span className="w-1 h-1 rounded-full bg-green-500 mr-1 animate-pulse"></span>
                      Active
                    </span>
                  </td>
                  <td className="px-3 py-1 text-right align-middle">
                    <div className="flex items-center justify-end gap-1">
                      <button
                        onClick={() => handleEdit(user)}
                        className="p-1 text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded transition-all"
                        title="Edit User"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => handleDelete(user._id || user.id)}
                        className="p-1 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded transition-all"
                        title="Delete User"
                      >
                         <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              )})}
            </tbody>
          </table>
        </div>
        <Pagination 
            currentPage={currentPage}
            totalPages={Math.ceil(filteredUsers.length / itemsPerPage)}
            onPageChange={setCurrentPage}
            itemsPerPage={itemsPerPage}
            totalItems={filteredUsers.length}
        />
      </div>

      {/* Add/Edit User Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-black/50 transition-opacity"
            onClick={closeModal}
          ></div>

          <div className="relative w-full max-w-lg bg-white rounded-xl shadow-2xl overflow-hidden">
            <div className="px-4 py-3 border-b border-gray-100 flex items-center justify-between bg-gray-50/50">
              <div>
                <h3 className="text-sm font-semibold text-gray-900">
                  {isEditMode ? "Edit User" : "Add New User"}
                </h3>
                <p className="text-[10px] text-gray-500 mt-0.5">
                  {isEditMode
                    ? "Update user details."
                    : "Create a new account for system access."}
                </p>
              </div>
              <button
                onClick={closeModal}
                className="text-gray-400 hover:text-gray-600 hover:bg-gray-100 p-1.5 rounded-lg transition-colors"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-4 space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <InputGroup
                  label="Full Name"
                  name="name"
                  value={formData.name}
                  onChange={handleInputChange}
                  placeholder="John Doe"
                  autoFocus
                />
                <InputGroup
                  label="Username"
                  name="username"
                  value={formData.username}
                  onChange={handleInputChange}
                  placeholder="johndoe123"
                  required={false}
                />
                <InputGroup
                  label="Mobile Number"
                  name="mobile"
                  value={formData.mobile}
                  onChange={handleInputChange}
                  placeholder="+91 98765 43210"
                  type="tel"
                  required={false}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <InputGroup
                  label="Email Address"
                  name="email"
                  value={formData.email}
                  onChange={handleInputChange}
                  placeholder="john@company.com"
                  type="email"
                />
                <InputGroup
                  label={
                    isEditMode
                      ? "New Password (leave blank to keep current)"
                      : "Password"
                  }
                  name="password"
                  value={formData.password}
                  onChange={handleInputChange}
                  placeholder="••••••••"
                  type="password"
                  required={!isEditMode}
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">
                  Role <span className="text-red-500">*</span>
                </label>
                <select
                  name="role"
                  value={formData.role}
                  onChange={handleInputChange}
                  className="block w-full text-xs rounded-md border border-gray-300 bg-white px-3 py-1.5 text-gray-900 focus:border-primary-500 focus:ring-1 focus:ring-primary-500 focus:outline-none"
                >
                  <option value="user">User</option>
                  <option value="manager">Manager</option>
                  <option value="admin">Admin</option>
                  <option value="qr-scan">QR Scan</option>
                </select>
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={closeModal}
                  className="px-3 py-1.5 text-xs font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-3 py-1.5 text-xs font-medium text-white bg-brand-red rounded-md hover:bg-red-700 transition-colors"
                >
                  {isEditMode ? "Update User" : "Create Account"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

function InputGroup({ label, required = true, ...props }) {
  return (
    <div>
      <label className="block text-xs font-medium text-gray-700 mb-1">
        {label} {required && <span className="text-red-500">*</span>}
      </label>
      <input
        required={required}
        className="block w-full text-xs rounded-md border border-gray-300 bg-white px-3 py-1.5 text-gray-900 placeholder:text-gray-400 focus:border-primary-500 focus:ring-1 focus:ring-primary-500 focus:outline-none"
        {...props}
      />
    </div>
  );
}
