import { useState, useEffect } from "react";
import { useStore } from "../store";
import {
  Plus,
  Search,
  X,
  Pencil,
  Trash2,
  User,
  Save,
  Truck,
  Phone,
  Mail,
  CreditCard,
  Building,
  Package,
  Check
} from "lucide-react";
import AlertModal from "../components/AlertModal";
import Pagination from "../components/Pagination";

export default function SupplierMaster() {
  const {
    suppliers,
    setSuppliers,
    rawMaterials,
    setRawMaterials,
    getAuthHeaders,
    getAuthHeadersWithWorkspace,
    currentWorkspace,
    API_URL,
    addSupplier,
    updateSupplier,
    deleteSupplier
  } = useStore();

  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 20;

  const [searchTerm, setSearchTerm] = useState("");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isEditMode, setIsEditMode] = useState(false);
  const [editingId, setEditingId] = useState(null);

  // Form State
  const [formData, setFormData] = useState({
    name: "",
    gstin: "",
    mobile: "",
    email: "",
    fssaiNo: "",
    accountNo: "",
    ifscCode: "",
    bankDetails: "",
    address: "",
    reEnteredAccountNo: ""
  });

  // Alert State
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

  // Item Mapping modal
  const [mappingModalOpen, setMappingModalOpen] = useState(false);
  const [mappingSupplier, setMappingSupplier] = useState(null);
  const [mappedItemIds, setMappedItemIds] = useState([]);
  const [mappingSaving, setMappingSaving] = useState(false);

  const fetchSuppliers = async () => {
    if (!currentWorkspace) return;
    try {
      const res = await fetch(`${API_URL}/suppliers?populate=items`, {
        headers: getAuthHeadersWithWorkspace(),
      });
      if (res.ok) {
        const data = await res.json();
        setSuppliers(data);
      }
    } catch (err) {
      console.error("Failed to fetch suppliers", err);
    }
  };

  const fetchRawMaterials = async () => {
    try {
      const res = await fetch(`${API_URL}/raw-materials`, {
        headers: getAuthHeadersWithWorkspace(),
      });
      if (res.ok) {
        const data = await res.json();
        setRawMaterials(data);
      }
    } catch (err) {
      console.error("Failed to fetch raw materials", err);
    }
  };

  useEffect(() => {
    if (currentWorkspace) {
      fetchSuppliers();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps  
  }, [currentWorkspace]);

  const openMappingModal = async (supplier) => {
    setMappingSupplier(supplier);
    setMappingModalOpen(true);
    if (!rawMaterials?.length) await fetchRawMaterials();
    try {
      const res = await fetch(`${API_URL}/suppliers/${supplier._id}/items`, {
        headers: getAuthHeadersWithWorkspace(),
      });
      if (res.ok) {
        const items = await res.json();
        setMappedItemIds(items.map((i) => i._id));
      } else {
        setMappedItemIds(supplier.itemMappings?.map((id) => (typeof id === "object" ? id._id : id)) || []);
      }
    } catch {
      setMappedItemIds(supplier.itemMappings?.map((id) => (typeof id === "object" ? id._id : id)) || []);
    }
  };

  const closeMappingModal = () => {
    setMappingModalOpen(false);
    setMappingSupplier(null);
    setMappedItemIds([]);
  };

  const toggleMappedItem = (rmId) => {
    setMappedItemIds((prev) =>
      prev.includes(rmId) ? prev.filter((id) => id !== rmId) : [...prev, rmId]
    );
  };

  const handleSaveItemMapping = async () => {
    if (!mappingSupplier) return;
    setMappingSaving(true);
    try {
      const res = await fetch(`${API_URL}/suppliers/${mappingSupplier._id}/items`, {
        method: "PUT",
        headers: getAuthHeadersWithWorkspace(),
        body: JSON.stringify({ itemIds: mappedItemIds }),
      });
      if (res.ok) {
        fetchSuppliers();
        closeMappingModal();
        setAlertInfo({
          open: true,
          title: "Success",
          message: "Item mapping saved successfully.",
          type: "success",
        });
      } else {
        const data = await res.json().catch(() => ({}));
        setAlertInfo({
          open: true,
          title: "Error",
          message: data.message || "Failed to save item mapping.",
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
    } finally {
      setMappingSaving(false);
    }
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async () => {
    // Validate
    if (!formData.name.trim() || !formData.gstin.trim() || !formData.mobile.trim()) {
      setAlertInfo({
        open: true,
        title: "Validation Error",
        message: "Please fill all mandatory fields (Name, GSTIN, Mobile).",
        type: "error",
      });
      return;
    }

    try {
      let result;
      
      if (formData.accountNo !== formData.reEnteredAccountNo) {
        setAlertInfo({
            open: true,
            title: "Validation Error",
            message: "Account numbers do not match. Please re-enter to confirm.",
            type: "error"
        });
        return;
      }
    
      const payload = { ...formData };
      delete payload.reEnteredAccountNo; // Don't send confirmation field to backend

      if (isEditMode) {
        result = await updateSupplier(editingId, payload);
      } else {
        result = await addSupplier(payload);
      }

      if (result.ok) {
        fetchSuppliers();
        closeModal();
        setAlertInfo({
          open: true,
          title: "Success",
          message: isEditMode
            ? "Supplier updated successfully."
            : "Supplier added successfully.",
          type: "success",
        });
      } else {
        setAlertInfo({
          open: true,
          title: "Error",
          message: result.message || "Operation failed. Please try again.",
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

  const handleEdit = (supplier) => {
    setIsEditMode(true);
    setEditingId(supplier._id);
    setFormData({
      name: supplier.name,
      gstin: supplier.gstin,
      mobile: supplier.mobile,
      email: supplier.email || "",
      fssaiNo: supplier.fssaiNo || "",
      accountNo: supplier.accountNo || "",
      ifscCode: supplier.ifscCode || "",
      bankDetails: supplier.bankDetails || "",
      address: supplier.address || "",
      reEnteredAccountNo: supplier.accountNo || ""
    });
    setIsModalOpen(true);
  };

  const handleDeleteClick = (supplier) => {
    setConfirmDialog({
      open: true,
      title: "Confirm Deletion",
      message: `Are you sure you want to delete '${supplier.name}'?`,
      onConfirm: () => executeDelete(supplier._id),
    });
  };

  const executeDelete = async (id) => {
    setConfirmDialog((prev) => ({ ...prev, open: false }));
    const result = await deleteSupplier(id);

    if (result.ok) {
      fetchSuppliers();
      setAlertInfo({
        open: true,
        title: "Deleted",
        message: "Supplier deleted successfully.",
        type: "success",
      });
    } else {
      setAlertInfo({
        open: true,
        title: "Error",
        message: result.message || "Failed to delete supplier.",
        type: "error",
      });
    }
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setIsEditMode(false);
    setFormData({
      name: "",
      gstin: "",
      mobile: "",
      email: "",
      fssaiNo: "",
      accountNo: "",
      ifscCode: "",
      bankDetails: "",
      address: ""
    });
  };

  const filteredItems = suppliers
    ? suppliers.filter((s) => s.name.toLowerCase().includes(searchTerm.toLowerCase()))
    : [];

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
          <h1 className="text-lg font-semibold text-gray-900">Supplier Master</h1>
          <p className="text-gray-600 text-xs">
            Manage suppliers and vendor details
            {/* <span className="ml-1 px-1.5 py-0.5 bg-primary-100 text-primary-700 rounded text-xs font-semibold">
              {filteredItems.length} Suppliers
            </span> */}
          </p>
        </div>

        <button
          onClick={() => {
            setIsEditMode(false);
            setIsModalOpen(true);
          }}
          className="flex items-center justify-center gap-1.5 px-3 py-1 bg-brand-red text-white rounded-lg hover:bg-red-700 transition-colors text-sm font-semibold"
        >
          <Plus className="w-3.5 h-3.5" />
          Add Supplier
        </button>
      </div>

      {/* Table Card */}
      <div className="bg-white border border-gray-200 rounded-lg shadow-xs overflow-hidden">
        <div className="p-1 flex flex-col md:flex-row gap-4 items-center justify-between bg-gray-50">
          <div className="flex gap-2 w-full md:w-auto">
            <div className="relative w-full md:w-80 group">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 group-focus-within:text-brand-red transition-colors" />
              <input
                type="text"
                placeholder="Search suppliers..."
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

        <div className="overflow-x-auto max-h-[calc(100vh-250px)] overflow-y-auto custom-scrollbar border-b border-slate-200">
          <table className="w-full table-auto text-left border-collapse">
            <thead className="sticky top-0 z-10 shadow-sm">
              <tr className="text-gray-700 text-xs">
                <th className="bg-gray-200 px-2 sm:px-4 py-2 w-12 sm:w-16 text-center whitespace-nowrap sticky top-0 bg-gray-50 z-20">#</th>
                <th className="bg-gray-200 px-2 sm:px-4 py-2 min-w-[150px] whitespace-nowrap sticky top-0 bg-gray-50 z-20">Supplier Name </th>
                <th className="bg-gray-200 px-2 sm:px-4 py-2 w-32 whitespace-nowrap sticky top-0 bg-gray-50 z-20">GSTIN </th>
                <th className="bg-gray-200 px-2 sm:px-4 py-2 w-32 whitespace-nowrap sticky top-0 bg-gray-50 z-20">Mobile </th>
                <th className="bg-gray-200 px-2 sm:px-4 py-2 w-48 whitespace-nowrap sticky top-0 bg-gray-50 z-20">Email</th>
                <th className="bg-gray-200 px-2 sm:px-4 py-2 w-28 whitespace-nowrap sticky top-0 bg-gray-50 z-20">FSSAI No.</th>
                <th className="bg-gray-200 px-2 sm:px-4 py-2 w-28 whitespace-nowrap sticky top-0 bg-gray-50 z-20">Account No</th>
                <th className="bg-gray-200 px-2 sm:px-4 py-2 w-24 whitespace-nowrap sticky top-0 bg-gray-50 z-20">IFSC Code</th>
                <th className="bg-gray-200 px-2 sm:px-4 py-2 w-48 whitespace-nowrap sticky top-0 bg-gray-50 z-20">Bank Details</th>
                <th className="bg-gray-200 px-2 sm:px-4 py-2 w-24 whitespace-nowrap sticky top-0 bg-gray-50 z-20 text-center">Items</th>
                <th className="bg-gray-200 px-2 sm:px-4 py-2 w-20 text-center whitespace-nowrap sticky top-0 bg-gray-50 z-20">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredItems.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage).map((supplier, index) => {
                const actualIndex = (currentPage - 1) * itemsPerPage + index;
                return (
                <tr
                  key={supplier._id}
                  className="group hover:bg-slate-50 transition-colors duration-200 border-b border-slate-200"
                >
                  <td className="border-r border-gray-200 px-2 sm:px-4 py-1 text-center text-slate-400 text-xs">
                    {(actualIndex + 1).toString().padStart(2, "0")}
                  </td>
                  <td className="border-r border-gray-200 whitespace-nowrap px-1 sm:px-1 py-1 font-semibold text-slate-900 text-xs sm:text-xs leading-tight">
                    {supplier.name}
                  </td>
                  <td className="border-r border-gray-200 px-1 sm:px-1 py-1 text-xs text-slate-600">
                    {supplier.gstin}
                  </td>
                  <td className="border-r border-gray-200 px-2 sm:px-4 py-1 text-xs text-slate-600">
                    <div className="flex items-center gap-1">
                      <Phone className="w-3 h-3 text-slate-400" />
                      {supplier.mobile}
                    </div>
                  </td>
                  <td className="border-r border-gray-200 px-2 sm:px-4 py-1 text-xs text-slate-600">
                     {supplier.email ? (
                        <div className="flex items-center gap-1 truncate max-w-[150px]" title={supplier.email}>
                          <Mail className="w-3 h-3 text-slate-400" />
                          {supplier.email}
                        </div>
                     ) : <span className="text-slate-400">-</span>}
                  </td>
                  <td className="border-r border-gray-200 px-2 sm:px-4 py-1 text-xs text-slate-600">
                    {supplier.fssaiNo ? (
                      <span className="truncate max-w-[120px] block" title={supplier.fssaiNo}>{supplier.fssaiNo}</span>
                    ) : <span className="text-slate-400">-</span>}
                  </td>
                  <td className="border-r border-gray-200 px-2 sm:px-4 py-1 text-xs text-slate-600">
                    {supplier.accountNo ? (
                      <span className="truncate max-w-[120px] block" title={supplier.accountNo}>{supplier.accountNo}</span>
                    ) : <span className="text-slate-400">-</span>}
                  </td>
                  <td className="border-r border-gray-200 px-2 sm:px-4 py-1 text-xs text-slate-600">
                    {supplier.ifscCode ? (
                      <span className="truncate max-w-[100px] block" title={supplier.ifscCode}>{supplier.ifscCode}</span>
                    ) : <span className="text-slate-400">-</span>}
                  </td>
                  <td className="border-r border-gray-200 whitespace-nowrap px-2 sm:px-4 py-1 text-xs text-slate-600">
                    {supplier.bankDetails ? (
                         <div className="flex items-center gap-1 truncate max-w-[150px]" title={supplier.bankDetails}>
                            <CreditCard className="w-3 h-3 text-slate-400" />
                            {supplier.bankDetails}
                         </div>
                    ) : <span className="text-slate-400">-</span>}
                  </td>
                  <td className="border-r border-gray-200 px-2 sm:px-4 py-1 text-center">
                    <button
                      onClick={() => openMappingModal(supplier)}
                      className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-amber-700 bg-amber-50 hover:bg-amber-100 rounded-lg transition-colors"
                      title="Map Items"
                    >
                      <Package className="w-3.5 h-3.5" />
                      {Array.isArray(supplier.itemMappings) ? supplier.itemMappings.length : 0}
                    </button>
                  </td>
                  <td className="border-r border-gray-200 px-2 sm:px-4 py-1 text-center">
                    <div className="flex items-center justify-center gap-1 transition-opacity">
                      <button
                        onClick={() => handleEdit(supplier)}
                        className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-blue-100 rounded-lg transition-all"
                        title="Edit"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => handleDeleteClick(supplier)}
                        className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-100 rounded-lg transition-all"
                        title="Delete"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              )})}
              {filteredItems.length === 0 && (
                <tr>
                  <td
                    colSpan="11"
                    className="px-4 py-10 text-center text-slate-500"
                  >
                    <div className="flex flex-col items-center justify-center gap-2">
                      <div className="w-12 h-12 rounded-full bg-slate-50 flex items-center justify-center mb-2">
                        <Search className="w-6 h-6 text-slate-300" />
                      </div>
                      <p className="text-xs sm:text-sm">No suppliers found.</p>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <Pagination 
            currentPage={currentPage}
            totalPages={Math.ceil(filteredItems.length / itemsPerPage)}
            onPageChange={setCurrentPage}
            itemsPerPage={itemsPerPage}
            totalItems={filteredItems.length}
        />
      </div>

      {/* Add/Edit Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="absolute inset-0 backdrop-blur-xs bg-black/50 transition-opacity"
            onClick={closeModal}
          ></div>

          <div className="relative w-full max-w-lg bg-white rounded-2xl shadow-2xl overflow-hidden animate-[scale_0.2s_ease-out]">
            <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
              <div>
                <h3 className="text-lg font-bold text-slate-900">
                  {isEditMode ? "Edit Supplier" : "Add Supplier"}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  {isEditMode
                    ? "Update supplier details."
                    : "Add new vendor to database."}
                </p>
              </div>
              <button
                onClick={closeModal}
                className="text-slate-400 hover:text-slate-600 hover:bg-slate-100 p-2 rounded-lg transition-colors"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleSubmit();
              }}
              className="p-4 space-y-4 max-h-[70vh] overflow-y-auto no-scrollbar"
            >
              <InputGroup
                label="Supplier Name"
                name="name"
                value={formData.name}
                onChange={handleInputChange}
                placeholder="e.g. J & J Baker's Cakes"
                required
                icon={<Building className="w-4 h-4 text-slate-400" />}
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                 <InputGroup
                    label="Supplier GSTIN"
                    name="gstin"
                    value={formData.gstin}
                    onChange={handleInputChange}
                    placeholder="29AAAAA0000A1Z5"
                    required
                />
                 <InputGroup
                    label="Mobile Number"
                    name="mobile"
                    value={formData.mobile}
                    onChange={handleInputChange}
                    placeholder="9900000000"
                    required
                    icon={<Phone className="w-4 h-4 text-slate-400" />}
                />
              </div>

              <InputGroup
                label="Email Address"
                name="email"
                type="email"
                value={formData.email}
                onChange={handleInputChange}
                placeholder="vendor@example.com"
                icon={<Mail className="w-4 h-4 text-slate-400" />}
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <InputGroup
                label="FSSAI No."
                name="fssaiNo"
                value={formData.fssaiNo}
                onChange={handleInputChange}
                placeholder="e.g. 12345678901234"
              />
              <InputGroup
                  label="IFSC Code"
                  name="ifscCode"
                  value={formData.ifscCode}
                  onChange={handleInputChange}
                  placeholder="e.g. SBIN0001234"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <InputGroup
                  label="Account No"
                  name="accountNo"
                  value={formData.accountNo}
                  onChange={handleInputChange}
                  placeholder="Bank account number"
                /> 
                <InputGroup
                    label="Re-enter Account No"
                    name="reEnteredAccountNo"
                    value={formData.reEnteredAccountNo}
                    onChange={handleInputChange}
                    placeholder="Confirm account number"
                    className={formData.accountNo && formData.reEnteredAccountNo && formData.accountNo !== formData.reEnteredAccountNo ? "border-red-500 focus:border-red-500 focus:ring-red-500" : ""}
                    rightElement={
                      formData.accountNo && formData.reEnteredAccountNo && (
                         formData.accountNo === formData.reEnteredAccountNo ? (
                            <Check className="w-4 h-4 text-green-500" />
                         ) : (
                            <span className="text-[10px] text-red-500 font-semibold whitespace-nowrap">Mismatch</span>
                         )
                      )
                    }
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                   Bank Account Details
                </label>
                <div className="relative">
                    <textarea
                        name="bankDetails"
                        value={formData.bankDetails}
                        onChange={handleInputChange}
                        rows="3"
                        className="w-full pl-3 pr-4 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-brand-red focus:ring-1 focus:ring-brand-red transition-all placeholder:text-slate-400"
                        placeholder="Bank Name, Account No, IFSC Code"
                    ></textarea>
                </div>
              </div>

              <div className="pt-2 flex items-center justify-end gap-3 border-t border-slate-100 mt-4">
                <button
                  type="button"
                  onClick={closeModal}
                  className="px-4 py-2 text-sm font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 hover:text-slate-900 transition-all shadow-sm"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-sm font-semibold text-white bg-brand-red rounded-lg shadow-lg shadow-red-900/20 hover:bg-red-700 hover:shadow-red-900/30 transition-all active:scale-95 flex items-center gap-2"
                >
                  <Save className="w-4 h-4" />{" "}
                  {isEditMode ? "Update Supplier" : "Add Supplier"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Item Mapping Modal */}
      {mappingModalOpen && mappingSupplier && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-black/50 transition-opacity"
            onClick={closeMappingModal}
          />
          <div className="relative w-full max-w-md bg-white rounded-2xl shadow-2xl overflow-hidden animate-[scale_0.2s_ease-out] max-h-[90vh] flex flex-col">
            <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between bg-slate-50/50 shrink-0">
              <div>
                <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                  <Package className="w-5 h-5 text-amber-600" />
                  Map Items – {mappingSupplier.name}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Select raw materials (items) this supplier can supply.
                </p>
              </div>
              <button
                onClick={closeMappingModal}
                className="text-slate-400 hover:text-slate-600 hover:bg-slate-100 p-2 rounded-lg transition-colors"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="p-4 overflow-y-auto flex-1 border-b border-slate-100">
              {rawMaterials && rawMaterials.length > 0 ? (
                <ul className="space-y-1">
                  {rawMaterials.map((rm) => (
                    <li key={rm._id}>
                      <label className="flex items-center gap-3 p-2 rounded-lg hover:bg-slate-50 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={mappedItemIds.includes(rm._id)}
                          onChange={() => toggleMappedItem(rm._id)}
                          className="rounded border-slate-300 text-brand-red focus:ring-brand-red"
                        />
                        <span className="text-sm font-medium text-slate-800">{rm.name}</span>
                        {rm.itemCode && (
                          <span className="text-xs text-slate-500">({rm.itemCode})</span>
                        )}
                        {rm.issuanceUom && (
                          <span className="text-xs text-slate-400">{rm.issuanceUom}</span>
                        )}
                      </label>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-slate-500 text-center py-6">No raw materials found. Add items in RM Master first.</p>
              )}
            </div>
            <div className="p-4 flex items-center justify-end gap-3 border-t border-slate-100 shrink-0">
              <button
                type="button"
                onClick={closeMappingModal}
                className="px-4 py-2 text-sm font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-all"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSaveItemMapping}
                disabled={mappingSaving}
                className="px-4 py-2 text-sm font-semibold text-white bg-brand-red rounded-lg shadow-lg shadow-red-900/20 hover:bg-red-700 transition-all active:scale-95 flex items-center gap-2 disabled:opacity-50"
              >
                {mappingSaving ? "Saving…" : (
                  <>
                    <Check className="w-4 h-4" /> Save Mapping
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function InputGroup({ label, required = false, type = "text", icon, className = "", rightElement, ...props }) {
  return (
    <div>
      <label className="block text-xs font-semibold text-slate-700 mb-1">
        {label} {required && <span className="text-red-500">*</span>}
      </label>
      <div className="relative">
        {icon && (
            <div className="absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none">
                {icon}
            </div>
        )}
        <input
          type={type}
          className={`w-full ${icon ? "pl-10" : "pl-3"} pr-4 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-brand-red focus:ring-1 focus:ring-brand-red transition-all placeholder:text-slate-400 disabled:opacity-50 disabled:cursor-not-allowed ${className}`}
          {...props}
        />
        {rightElement && (
          <div className="absolute right-3 top-1/2 -translate-y-1/2">
            {rightElement}
          </div>
        )}
      </div>
    </div>
  );
}
