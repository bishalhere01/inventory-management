import { useState, useEffect } from "react";
import { useStore } from "../store";
import {
  Plus,
  Search,
  Trash2,
  Tags,
  Pencil,
  Tag,
  Save,
  X,
  Calendar,
  User
} from "lucide-react";
import AlertModal from "../components/AlertModal";

export default function CategoryMaster() {
  const { getAuthHeaders, API_URL } = useStore();
  
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isEditMode, setIsEditMode] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [newCategory, setNewCategory] = useState("");

  const [alertInfo, setAlertInfo] = useState({
    open: false,
    title: "",
    message: "",
    type: "info",
  });
  
  const [confirmDialog, setConfirmDialog] = useState({
    open: false,
    title: "",
    message: "",
    onConfirm: null,
  });

  const fetchCategories = async () => {
    try {
      setLoading(true);
      const res = await fetch(`${API_URL}/categories`, {
        headers: getAuthHeaders(),
      });
      if (res.ok) {
        const data = await res.json();
        setCategories(data);
      }
    } catch (err) {
      console.error("Failed to fetch categories", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCategories();
  }, []);

  const handleSaveCategory = async (e) => {
    e.preventDefault();
    if (!newCategory.trim()) return;

    // Frontend duplicate check (excluding current item if editing)
    const isDuplicate = categories.some(
        c => c.name.toLowerCase() === newCategory.trim().toLowerCase() && 
             (!isEditMode || c._id !== editingId)
    );

    if (isDuplicate) {
        setAlertInfo({
            open: true,
            title: "Error",
            message: "Category already exists.",
            type: "error",
        });
        return;
    }

    try {
      const method = isEditMode ? "PUT" : "POST";
      const url = isEditMode 
        ? `${API_URL}/categories/${editingId}`
        : `${API_URL}/categories`;

      const res = await fetch(url, {
        method,
        headers: {
          "Content-Type": "application/json",
          ...getAuthHeaders(),
        },
        body: JSON.stringify({ name: newCategory.trim() }),
      });

      if (res.ok) {
        fetchCategories();
        closeModal();
        setAlertInfo({
          open: true,
          title: "Success",
          message: isEditMode ? "Category updated." : "Category added.",
          type: "success",
        });
      } else {
        const data = await res.json();
        setAlertInfo({
          open: true,
          title: "Error",
          message: data.message || "Operation failed.",
          type: "error",
        });
      }
    } catch (err) {
      setAlertInfo({
        open: true,
        title: "Error",
        message: "Network error occurred.",
        type: "error",
      });
    }
  };

  const handleEditClick = (category) => {
      setIsEditMode(true);
      setEditingId(category._id);
      setNewCategory(category.name);
      setIsModalOpen(true);
  };

  const closeModal = () => {
      setIsModalOpen(false);
      setIsEditMode(false);
      setNewCategory("");
      setEditingId(null);
  };

  const handleDeleteClick = (category) => {
    setConfirmDialog({
      open: true,
      title: "Confirm Deletion",
      message: `Are you sure you want to delete '${category.name}'?`,
      onConfirm: () => executeDelete(category._id),
    });
  };

  const executeDelete = async (id) => {
    setConfirmDialog((prev) => ({ ...prev, open: false }));
    try {
      const res = await fetch(`${API_URL}/categories/${id}`, {
        method: "DELETE",
        headers: getAuthHeaders(),
      });

      if (res.ok) {
        fetchCategories();
        setAlertInfo({
          open: true,
          title: "Deleted",
          message: "Category deleted.",
          type: "success",
        });
      } else {
        const data = await res.json();
        setAlertInfo({
          open: true,
          title: "Error",
          message: data.message || "Failed to delete.",
          type: "error",
        });
      }
    } catch (err) {
      setAlertInfo({
        open: true,
        title: "Error",
        message: "Failed to delete category.",
        type: "error",
      });
    }
  };

  const filteredCategories = categories.filter((c) =>
    c.name.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="text-gray-900 bg-gray-50">
      <AlertModal
        isOpen={alertInfo.open}
        type={alertInfo.type}
        title={alertInfo.title}
        message={alertInfo.message}
        onClose={() => setAlertInfo({ ...alertInfo, open: false })}
      />

      <AlertModal
        isOpen={confirmDialog.open}
        type="confirm"
        title={confirmDialog.title}
        message={confirmDialog.message}
        confirmText="Delete"
        cancelText="Cancel"
        onClose={() => setConfirmDialog((prev) => ({ ...prev, open: false }))}
        onConfirm={confirmDialog.onConfirm}
      />

      {/* Header */}
      <div className="flex flex-row items-center justify-between gap-3 mb-1">
        <div>
          <h1 className="text-lg font-semibold text-gray-900">Category Master</h1>
          <p className="text-gray-600 text-xs">
            Manage product categories
            {/* <span className="ml-1 px-1.5 py-0.5 bg-primary-100 text-primary-700 rounded text-xs font-semibold">
              {filteredCategories.length} Categories
            </span> */}
          </p>
        </div>

        <button
          onClick={() => {
              setIsEditMode(false);
              setNewCategory("");
              setIsModalOpen(true);
          }}
          className="flex items-center justify-center gap-1.5 px-3 py-1 bg-brand-red text-white rounded-lg hover:bg-red-700 transition-colors text-sm font-semibold"
        >
          <Plus className="w-3.5 h-3.5" />
          Add Category
        </button>
      </div>

       {/* Table Card */}
      <div className="bg-white border border-gray-200 rounded-lg shadow-xs overflow-hidden">
        <div className="p-1 mb-0 flex flex-col md:flex-row gap-4 items-center justify-between bg-gray-50">
          <div className="flex gap-2 w-full md:w-auto">
            <div className="relative w-full md:w-80 group">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 group-focus-within:text-brand-red transition-colors" />
              <input
                type="text"
                placeholder="Search categories..."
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

        <div className="overflow-x-auto max-h-[calc(100vh-250px)] overflow-y-auto">
            <table className="w-full text-xs border-collapse">
                <thead className="bg-gray-200 border-b border-gray-200 text-gray-700 sticky top-0 z-10">
                    <tr>
                        <th className="px-3 py-2 font-bold tracking-wide whitespace-nowrap w-10 text-center">#</th>
                        <th className="px-3 py-2 text-left font-bold tracking-wide whitespace-nowrap">Category Name</th>
                        <th className="px-3 py-2 font-bold tracking-wide whitespace-nowrap w-44 text-left">Created At</th>
                        <th className="px-3 py-2 font-bold tracking-wide whitespace-nowrap w-32 text-left">Created By</th>
                        <th className="px-3 py-2 font-bold tracking-wide whitespace-nowrap w-20 text-center">Actions</th>
                    </tr>
                </thead>
                <tbody className="bg-white">
                    {filteredCategories.length === 0 ? (
                         <tr>
                            <td colSpan="5" className="px-3 py-6 text-center">
                              <div className="flex flex-col items-center gap-1.5">
                                <div className="p-1.5 bg-gray-50 rounded-full">
                                  <Search size={20} className="text-gray-300" />
                                </div>
                                <p className="text-xs font-medium text-gray-400">
                                  {loading ? "Loading..." : "No categories found"}
                                </p>
                              </div>
                            </td>
                        </tr>
                    ) : (
                        filteredCategories.map((cat, index) => (
                            <tr key={cat._id} className="border-b border-gray-200 hover:bg-gray-50 transition-colors">
                                <td className="border-r border-gray-200 px-3 py-1 text-center text-gray-500 align-middle">{index + 1}</td>
                                <td className="border-r border-gray-200 px-3 py-1 font-medium text-gray-900 align-middle">{cat.name}</td>
                                <td className="border-r border-gray-200 px-3 py-1 text-gray-600 text-left align-middle">
                                    {cat.createdAt ? new Date(cat.createdAt).toLocaleString("en-IN", {
                                        day: "2-digit",
                                        month: "short",
                                        year: "numeric",
                                        hour: "2-digit",
                                        minute: "2-digit"
                                    }) : "-"}
                                </td>
                                <td className="border-r border-gray-200 px-3 py-1 text-gray-600 text-left align-middle">
                                    {cat.createdBy?.name || "System"}
                                </td>
                                <td className="border-r border-gray-200 px-3 py-1 text-center align-middle">
                                    <div className="flex items-center justify-center gap-1">
                                      <button
                                          onClick={() => handleEditClick(cat)}
                                          className="p-1 text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded transition-all"
                                          title="Edit"
                                      >
                                          <Pencil className="w-3.5 h-3.5" />
                                      </button>
                                      <button
                                          onClick={() => handleDeleteClick(cat)}
                                          className="p-1 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded transition-all"
                                          title="Delete"
                                      >
                                          <Trash2 className="w-3.5 h-3.5" />
                                      </button>
                                    </div>
                                </td>
                            </tr>
                        ))
                    )}
                </tbody>
            </table>
        </div>
      </div>

      {/* Add Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="absolute inset-0 backdrop-blur-xs bg-black/50 transition-opacity"
            onClick={closeModal}
          ></div>

          <div className="relative w-full max-w-sm bg-white rounded-xl shadow-2xl overflow-hidden">
            <div className="px-4 py-3 border-b border-gray-100 flex items-center justify-between bg-gray-200">
              <h3 className="text-sm font-semibold text-gray-900">{isEditMode ? 'Edit Category' : 'Add Category'}</h3>
              <button
                onClick={closeModal}
                className="text-gray-400 hover:text-gray-600 hover:bg-gray-100 p-1.5 rounded-lg transition-colors"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSaveCategory} className="p-4 space-y-4">
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">
                  Category Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  autoFocus
                  value={newCategory}
                  onChange={(e) => setNewCategory(e.target.value)}
                  placeholder="e.g. Sweets"
                  className="block w-full text-xs rounded-md border border-gray-300 bg-white px-3 py-1.5 text-gray-900 focus:border-primary-500 focus:ring-1 focus:ring-primary-500 focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={closeModal}
                  className="px-3 py-1.5 text-xs font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-3 py-1.5 text-xs font-medium text-white bg-brand-red rounded-md hover:bg-red-700 transition-colors flex items-center gap-1.5"
                >
                  <Save className="w-3.5 h-3.5" /> {isEditMode ? 'Update' : 'Save'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
