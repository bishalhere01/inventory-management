import { useState, useEffect } from "react";
import { useStore } from "../store";
import {
  Plus,
  Search,
  X,
  Pencil,
  Trash2,
  Package,
  User,
  Save,
  ChevronRight,
  ChevronDown,
} from "lucide-react";
import AlertModal from "../components/AlertModal";
import Pagination from "../components/Pagination";

export default function FGMaster() {
  const {
    finishedGoods,
    setFinishedGoods,
    getAuthHeaders,
    API_URL,
    currentWorkspace,
    getAuthHeadersWithWorkspace,
  } = useStore();

  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 20;

  const [searchTerm, setSearchTerm] = useState("");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isEditMode, setIsEditMode] = useState(false);
  const [editingId, setEditingId] = useState(null);
  
  // Associated BOMs for Edit Mode
  const [associatedBOMs, setAssociatedBOMs] = useState([]);
  const [expandedRows, setExpandedRows] = useState({});

  const toggleRow = (id) => {
    setExpandedRows((prev) => ({
      ...prev,
      [id]: !prev[id],
    }));
  };

  // Form State
  const [formData, setFormData] = useState({
    name: "",
    category: "",
    hsn: "",
    gst: "",
  });
  const [variants, setVariants] = useState([]);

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

  const [categories, setCategories] = useState([]);

  const fetchCategories = async () => {
    try {
      const res = await fetch(`${API_URL}/categories`, {
        headers: getAuthHeaders(),
      });
      if (res.ok) {
        const data = await res.json();
        setCategories(data.map(c => c.name)); 
      }
    } catch (err) {
      console.error("Failed to fetch categories", err);
    }
  };

  const fetchFinishedGoods = async () => {
    if (!currentWorkspace) return;
    
    try {
      const fgRes = await fetch(`${API_URL}/finished-goods?workspaceId=${currentWorkspace._id}`, {
        headers: getAuthHeadersWithWorkspace(),
      });
      if (fgRes.ok) {
        const fgData = await fgRes.json();
        setFinishedGoods(fgData);
      }
    } catch (err) {
      console.error("Failed to fetch finished goods", err);
    }
  };

  // State for all BOMs - used for expanded view
  const [allBOMs, setAllBOMs] = useState([]);

  const fetchAllBOMs = async () => {
    if (!currentWorkspace) return;
    
    try {
      const res = await fetch(`${API_URL}/boms?workspaceId=${currentWorkspace._id}`, { 
        headers: getAuthHeadersWithWorkspace() 
      });
      if (res.ok) {
          const data = await res.json();
          setAllBOMs(data);
      }
    } catch (err) {
      console.error("Failed to fetch all BOMs", err);
    }
  };

  const fetchAssociatedBOMs = async (fgId) => {
      if (!currentWorkspace) return;
      
      try {
      const res = await fetch(`${API_URL}/boms?workspaceId=${currentWorkspace._id}`, { 
        headers: getAuthHeadersWithWorkspace() 
      });
      if (res.ok) {
          const all = await res.json();
          const filtered = all.filter(b => 
              (b.connectedFG?._id === fgId) || (b.connectedFG === fgId)
          );
          setAssociatedBOMs(filtered);
      }
    } catch (err) {
      console.error("Failed to fetch BOMs", err);
    }
  };

  useEffect(() => {
    if (currentWorkspace) {
      fetchFinishedGoods();
      fetchCategories();
      fetchAllBOMs();
    }
  }, [currentWorkspace]);

  // Variant Helpers
  const addVariant = () => {
    setVariants([...variants, { name: "", packingSize: "", unit: "", mrp: "" }]);
  };

  const removeVariant = (index) => {
    setVariants(variants.filter((_, i) => i !== index));
  };

  const handleVariantChange = (index, field, value) => {
    const newVariants = [...variants];
    newVariants[index][field] = value;
    setVariants(newVariants);
  };

  const handleSubmit = async () => {
    if (!formData.name.trim()) {
      setAlertInfo({
        open: true,
        title: "Validation Error",
        message: "Product name is required.",
        type: "error",
      });
      return;
    }

    try {
      const method = isEditMode ? "PUT" : "POST";
      const url = isEditMode
        ? `${API_URL}/finished-goods/${editingId}?workspaceId=${currentWorkspace._id}`
        : `${API_URL}/finished-goods?workspaceId=${currentWorkspace._id}`;
      
      const payload = {
          ...formData,
          variants,
          ...(isEditMode ? {} : { workspaceId: currentWorkspace._id })
      };

      const res = await fetch(url, {
        method,
        headers: getAuthHeadersWithWorkspace(),
        body: JSON.stringify(payload),
      });

      if (res.ok) {
        fetchFinishedGoods();
        closeModal();
        setAlertInfo({
          open: true,
          title: "Success",
          message: isEditMode
            ? "Product updated successfully."
            : "Product added successfully.",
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

  const handleEdit = (item) => {
    setIsEditMode(true);
    setEditingId(item._id);
    setFormData({
        name: item.name,
        category: item.category || (categories.length > 0 ? categories[0] : ""),
        hsn: item.hsn || "",
        gst: item.gst || "",
    });
    setVariants(item.variants || []);
    fetchAssociatedBOMs(item._id);
    setIsModalOpen(true);
  };

  const handleDeleteClick = (item) => {
    setConfirmDialog({
      open: true,
      title: "Confirm Deletion",
      message: `Are you sure you want to delete '${item.name}'? This action cannot be undone.`,
      onConfirm: () => executeDelete(item._id),
    });
  };

  const executeDelete = async (id) => {
    setConfirmDialog((prev) => ({ ...prev, open: false }));

    try {
      const res = await fetch(`${API_URL}/finished-goods/${id}`, {
        method: "DELETE",
        headers: getAuthHeadersWithWorkspace(),
      });

      if (res.ok) {
        fetchFinishedGoods();
        setAlertInfo({
          open: true,
          title: "Deleted",
          message: "Product deleted successfully.",
          type: "success",
        });
      } else {
        const data = await res.json();
        setAlertInfo({
          open: true,
          title: "Cannot Delete",
          message: data.message || "Failed to delete product.",
          type: "error",
        });
      }
    } catch (err) {
      console.error(err);
      setAlertInfo({
        open: true,
        title: "Error",
        message: "Failed to delete product.",
        type: "error",
      });
    }
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setIsEditMode(false);
    setEditingId(null);
    setAssociatedBOMs([]);
    setFormData({
        name: "",
        category: categories.length > 0 ? categories[0] : "",
        hsn: "",
        gst: "",
    });
    setVariants([]);
  };

  const filteredItems = finishedGoods
    .filter(
      (fg) =>
        fg.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        fg.category?.toLowerCase().includes(searchTerm.toLowerCase()),
    )
    .sort((a, b) => a.name.localeCompare(b.name));

  return (
    <div className="text-gray-900 bg-gray-50">
      {/* Show message if no workspace is selected */}
      {!currentWorkspace && (
        <div className="flex items-center justify-center h-64">
          <div className="text-center">
            <Package className="w-12 h-12 text-gray-400 mx-auto mb-3" />
            <p className="text-gray-600 font-medium">No Workspace Selected</p>
            <p className="text-gray-500 text-sm mt-1">Please select a workspace to continue</p>
          </div>
        </div>
      )}
      
      {currentWorkspace && (
        <>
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
          <h1 className="text-lg font-semibold text-gray-900">Finished Goods Master</h1>
          <p className="text-gray-600 text-xs">
            Manage products and their variants
            {/* <span className="ml-1 px-1.5 py-0.5 bg-primary-100 text-primary-700 rounded text-xs font-semibold">
              {filteredItems.length} Products
            </span> */}
          </p>
        </div>

        <button
          onClick={() => {
            setIsEditMode(false);
            setFormData({ name: "", category: "", hsn: "", gst: "" });
            setVariants([]);
            setIsModalOpen(true);
          }}
          className="flex items-center justify-center gap-1.5 px-3 py-1 bg-brand-red text-white rounded-lg hover:bg-red-700 transition-colors text-sm font-semibold"
        >
          <Plus className="w-3.5 h-3.5" />
          Add Product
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
                placeholder="Search products..."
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
              <tr className="text-gray-900 text-xs">
                <th className=" bg-gray-200 px-2 sm:px-4 py-2 w-12 sm:w-16 text-center whitespace-nowrap sticky top-0 bg-gray-50 z-20">
                  #
                </th>
                <th className=" bg-gray-200 px-2 sm:px-4 py-2 min-w-[100px] whitespace-nowrap sticky top-0 bg-gray-50 z-20">
                  Code
                </th>
                <th className=" bg-gray-200 px-2 sm:px-4 py-2 min-w-[150px] whitespace-nowrap sticky top-0 bg-gray-50 z-20">
                  Product Name
                </th>
                <th className=" bg-gray-200 px-2 sm:px-4 py-2 w-20 text-center whitespace-nowrap sticky top-0 bg-gray-50 z-20">Category</th>
                <th className=" bg-gray-200 px-2 sm:px-4 py-2 w-24 text-center whitespace-nowrap sticky top-0 bg-gray-50 z-20">HSN</th>
                <th className=" bg-gray-200 px-2 sm:px-4 py-2 w-20 text-center whitespace-nowrap sticky top-0 bg-gray-50 z-20">GST</th>
                <th className=" bg-gray-200 px-2 sm:px-4 py-2 min-w-[100px] text-center whitespace-nowrap sticky top-0 bg-gray-50 z-20">
                  Created By
                </th>
                <th className=" bg-gray-200 px-2 sm:px-4 py-2 w-20 text-center whitespace-nowrap sticky top-0 bg-gray-50 z-20">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredItems.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage).map((fg, index) => {
                 const actualIndex = (currentPage - 1) * itemsPerPage + index;
                 return (
                  <>
                  <tr
                    key={fg._id || fg.id}
                    className="group hover:bg-slate-50 transition-colors duration-200 cursor-pointer border-b border-slate-200"
                    onClick={() => toggleRow(fg._id || fg.id)}
                  >
                    <td className="border-r border-gray-200 px-2 sm:px-4 py-1 text-center text-slate-400 text-xs">
                      {expandedRows[fg._id || fg.id] ? (
                        <ChevronDown className="w-4 h-4 inline" />
                      ) : (
                        <ChevronRight className="w-4 h-4 inline" />
                      )}
                    </td>
                    <td className="border-r border-gray-200 px-2 sm:px-4 py-1 text-slate-600 text-[11px]">
                      {fg.code || '-'}
                    </td>
                    <td className="border-r border-gray-200 px-2 sm:px-4 py-1 text-slate-900 text-xs sm:text-xs leading-tight truncate">
                      {fg.name}
                    </td>
                    <td className="border-r border-gray-200 px-2 sm:px-4 py-1 text-xs text-center">
                      <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] sm:text-[11px] font-medium bg-slate-100 text-slate-600 border border-slate-200">
                        {fg.category}
                      </span>
                    </td>
                    <td className="border-r border-gray-200 px-2 sm:px-4 py-1 text-center text-xs text-slate-700">
                       {fg.hsn || '-'}
                    </td>
                    <td className="border-r border-gray-200 px-2 sm:px-4 py-1 text-center text-xs text-slate-700">
                       {fg.gst ? `${fg.gst}%` : '-'}
                    </td>
                    <td className="border-r border-gray-200 px-2 sm:px-4 py-1 text-xs text-slate-600 text-center">
                      <div className="flex items-center justify-center gap-1">
                        <User className="w-3 h-3 text-slate-400 flex-shrink-0" />
                        <span className="truncate">
                          {fg.createdBy?.name || "System"}
                        </span>
                      </div>
                    </td>
                    <td
                      className="border-r border-gray-200 px-2 sm:px-4 py-1 text-center"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="flex items-center justify-center gap-1 transition-opacity">
                        <button
                          onClick={() => handleEdit(fg)}
                          className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-blue-100 rounded-lg transition-all"
                          title="Edit"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => handleDeleteClick(fg)}
                          className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-100 rounded-lg transition-all"
                          title="Delete"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>

                  {/* Expanded Row */}
                  {expandedRows[fg._id || fg.id] && (
                    <tr key={`${fg._id || fg.id}-expanded`}>
                      <td colSpan="8" className="px-4 py-2 bg-slate-50 border-b border-slate-200 shadow-inner">
                        <div className="ml-8 space-y-4">
                            {/* Variants Table */}
                            {fg.variants && fg.variants.length > 0 && (
                                <div>
                                    <p className="text-xs font-semibold text-slate-600 mb-2 uppercase tracking-wide">
                                        Variants ({fg.variants.length}):
                                    </p>
                                    <div className="overflow-x-auto rounded-lg border border-slate-200">
                                        <table className="w-full text-left text-xs text-slate-700">
                                            <thead className="bg-slate-100 uppercase text-[10px] text-slate-500 font-semibold">
                                                <tr>
                                                    <th className="px-4 py-2 border-b border-slate-200">Name</th>
                                                    <th className="px-4 py-2 border-b border-slate-200 text-center">HSN Code</th>
                                                    <th className="px-4 py-2 border-b border-slate-200 text-center">GST</th>
                                                    <th className="px-4 py-2 border-b border-slate-200 text-right">MRP</th>
                                                    <th className="px-4 py-2 border-b border-slate-200 text-center">Pack Size Unit</th>
                                                    <th className="px-4 py-2 border-b border-slate-200 text-center">Unit / Pack Size</th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-slate-100 bg-white">
                                                {fg.variants.map((v, i) => (
                                                    <tr key={i} className="hover:bg-slate-50">
                                                        <td className="px-4 py-1.5 font-medium">{v.name}</td>
                                                        <td className="px-4 py-1.5 text-center">{fg.hsn || '-'}</td>
                                                        <td className="px-4 py-1.5 text-center">{fg.gst ? `${fg.gst}%` : '-'}</td>
                                                        <td className="px-4 py-1.5 text-right font-mono">{v.mrp}</td>
                                                        <td className="px-4 py-1.5 text-center">{v.packingSize}</td>
                                                        <td className="px-4 py-1.5 text-center">{v.unit}</td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                </div>
                            )}

                          {/* BOMs Table */}
                          <div>
                            <p className="text-xs font-semibold text-slate-600 mb-2 uppercase tracking-wide flex items-center gap-2">
                             <span>Associated Recipes (BOMs):</span>
                             {allBOMs.filter(b => (b.connectedFG?._id === fg._id) || (b.connectedFG === fg._id)).length === 0 && (
                                <span className="text-[10px] text-slate-400 normal-case font-normal italic">No recipes found</span>
                             )}
                            </p>
                            {allBOMs.filter(b => (b.connectedFG?._id === fg._id) || (b.connectedFG === fg._id)).length > 0 && (
                              <div className="overflow-x-auto rounded-lg border border-slate-200">
                                <table className="w-full text-left text-xs text-slate-700">
                                  <thead className="bg-slate-100 uppercase text-[10px] text-slate-500 font-semibold">
                                    <tr>
                                      <th className="px-4 py-2 border-b border-slate-200">BOM Name</th>
                                      <th className="px-4 py-2 border-b border-slate-200 text-right">Output Yield</th>
                                      <th className="px-4 py-2 border-b border-slate-200 text-center">Items</th>
                                    </tr>
                                  </thead>
                                  <tbody className="divide-y divide-slate-100 bg-white">
                                    {allBOMs
                                      .filter(b => (b.connectedFG?._id === fg._id) || (b.connectedFG === fg._id))
                                      .map((bom, bIdx) => (
                                      <tr key={bIdx} className="hover:bg-slate-50 transition-colors">
                                        <td className="px-4 py-2 font-medium text-slate-900 border-r border-slate-100">
                                          <div className="flex items-center gap-2">
                                             <div className="w-1.5 h-1.5 rounded-full bg-brand-red"></div>
                                             {bom.bomName}
                                          </div>
                                        </td>
                                        <td className="px-4 py-2 text-right text-slate-500 font-mono">
                                           {bom.outputYield ? `${bom.outputYield.qty} ${bom.outputYield.uom}` : '-'}
                                        </td>
                                        <td className="px-4 py-2 text-center">
                                          <span className="inline-flex items-center justify-center w-5 h-5 rounded-full text-[9px] font-bold bg-green-100 text-green-700">
                                            {bom.ingredients?.length || 0}
                                          </span>
                                        </td>
                                      </tr>
                                    ))}
                                  </tbody>
                                </table>
                              </div>
                            )}
                          </div>
                        </div>
                      </td>
                    </tr>
                  )}
                  </>
             )})}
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

          <div className="relative w-full max-w-2xl bg-white rounded-2xl shadow-2xl overflow-hidden animate-[scale_0.2s_ease-out]">
            <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
              <div>
                <h3 className="text-lg font-bold text-slate-900">
                  {isEditMode ? "Edit Product" : "Add Product"}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  {isEditMode
                    ? "Update product and variants."
                    : "Add new finished good with variants."}
                </p>
              </div>
              <button
                onClick={closeModal}
                className="text-slate-400 hover:text-slate-600 hover:bg-slate-100 p-2 rounded-lg transition-colors"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="p-4 overflow-y-auto max-h-[70vh]">
                <form
                  id="fgForm"
                  onSubmit={(e) => {
                    e.preventDefault();
                    handleSubmit();
                  }}
                  className="space-y-4"
                >
                  {/* Basic Info */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                         <InputGroup
                            label="Product Name"
                            value={formData.name}
                            onChange={(e) => setFormData({...formData, name: e.target.value})}
                            placeholder="e.g. Ladoo"
                            required
                         />
                         <SelectGroup
                            label="Category"
                            value={formData.category}
                            onChange={(e) => setFormData({...formData, category: e.target.value})}
                            required
                         >
                            {categories.length === 0 && <option value="" disabled>Loading...</option>}
                            <option value="" disabled>Select Category</option>
                            {categories.map((cat) => (
                              <option key={cat} value={cat}>
                                {cat}
                              </option>
                            ))}
                         </SelectGroup>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                         <InputGroup
                             label="HSN Code"
                             value={formData.hsn}
                             onChange={(e) => setFormData({...formData, hsn: e.target.value})}
                             placeholder="e.g. 1905"
                         />
                         <InputGroup
                             label="GST (%)"
                             type="number"
                             value={formData.gst}
                             onChange={(e) => setFormData({...formData, gst: e.target.value})}
                             placeholder="e.g. 5"
                         />
                  </div>

                  {/* Variants Section */}
                  <div className="bg-slate-50 p-3 rounded-lg border border-slate-100">
                      <div className="flex items-center justify-between mb-2">
                          <label className="block text-sm font-semibold text-slate-700">
                              Variants
                          </label>
                          <button
                            type="button"
                            onClick={addVariant}
                            className="text-xs flex items-center gap-1 text-brand-red font-medium hover:underline"
                          >
                              <Plus className="w-3 h-3" /> Add Variant
                          </button>
                      </div>
                      
                      {variants.length === 0 && (
                          <div className="text-center py-4 bg-white border border-slate-200 border-dashed rounded text-xs text-slate-400">
                              No variants added. Click "Add Variant" to add packing sizes.
                          </div>
                      )}

                      <div className="space-y-2">
                          {variants.map((v, idx) => (
                              <div key={idx} className="flex flex-col sm:flex-row gap-2 items-start sm:items-end bg-white p-2 rounded border border-slate-200 shadow-sm relative group">
                                  <div className="flex-1 w-full">
                                       <InputGroup 
                                          label={idx === 0 ? "Variant Name" : ""} 
                                          placeholder="Name" 
                                          value={v.name} 
                                          onChange={(e) => handleVariantChange(idx, 'name', e.target.value)}
                                       />
                                  </div>
                                   <div className="w-full sm:w-24">
                                       <SelectGroup 
                                          label={idx === 0 ? "Pack Size Unit" : ""} 
                                          value={v.packingSize} 
                                          onChange={(e) => handleVariantChange(idx, 'packingSize', e.target.value)}
                                       >
                                           <option value="" disabled>Select</option>
                                           <option value="kg">kg</option>
                                           <option value="g">g</option>
                                           <option value="l">l</option>
                                           <option value="ml">ml</option>
                                           <option value="pcs">pcs</option>
                                           <option value="box">box</option>
                                           <option value="pkt">pkt</option>
                                           <option value="dozen">dozen</option>
                                       </SelectGroup>
                                  </div>
                                  <div className="w-full sm:w-24">
                                       <InputGroup 
                                          label={idx === 0 ? "Unit / Pack Size" : ""} 
                                          placeholder="Qty"
                                          type="number"
                                          value={v.unit} 
                                          onChange={(e) => handleVariantChange(idx, 'unit', e.target.value)}
                                       />
                                  </div>
                                  <div className="w-full sm:w-24">
                                       <InputGroup 
                                          label={idx === 0 ? "MRP" : ""} 
                                          placeholder="MRP" 
                                          type="number"
                                          value={v.mrp} 
                                          onChange={(e) => handleVariantChange(idx, 'mrp', e.target.value)}
                                       />
                                  </div>
                                  <button
                                      type="button"
                                      onClick={() => removeVariant(idx)}
                                      className="p-1.5 text-slate-400 hover:text-red-500 rounded hover:bg-red-50 mb-0.5"
                                  >
                                      <X className="w-4 h-4" />
                                  </button>
                              </div>
                          ))}
                      </div>
                  </div>

                  {isEditMode && associatedBOMs.length > 0 && (
                    <div className="bg-blue-50 p-3 rounded-lg border border-blue-100">
                        <label className="block text-xs font-semibold text-blue-800 mb-1">
                            Associated BOMs (Recipes)
                        </label>
                        <ul className="text-xs text-blue-900 list-disc ml-4 space-y-1">
                            {associatedBOMs.map(bom => (
                                <li key={bom._id}>{bom.bomName} ({bom.outputYield?.qty} {bom.outputYield?.uom})</li>
                            ))}
                        </ul>
                    </div>
                  )}
            </form>
            </div>
            
            <div className="px-4 py-3 border-t border-slate-100 bg-slate-50 flex items-center justify-end gap-3">
                 <button
                  type="button"
                  onClick={closeModal}
                  className="px-4 py-2 text-sm font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 hover:text-slate-900 transition-all shadow-sm"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  form="fgForm"
                  className="px-4 py-2 text-sm font-semibold text-white bg-brand-red rounded-lg shadow-lg shadow-red-900/20 hover:bg-red-700 hover:shadow-red-900/30 transition-all active:scale-95 flex items-center gap-2"
                >
                  <Save className="w-4 h-4" />{" "}
                  {isEditMode ? "Update Product" : "Add Product"}
                </button>
            </div>
          </div>
        </div>
      )}
      </>
      )}
    </div>
  );
}

function InputGroup({ label, required = false, type = "text", ...props }) {
  return (
    <div>
      <label className="block text-xs font-semibold text-slate-700 mb-1">
        {label} {required && <span className="text-red-500">*</span>}
      </label>
      <input
        type={type}
        required={required}
        className="block w-full text-sm rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-slate-900 placeholder:text-slate-400 focus:border-brand-red focus:ring-1 focus:ring-brand-red focus:outline-none transition-all shadow-sm hover:border-slate-300"
        {...props}
      />
    </div>
  );
}

function SelectGroup({ label, required = false, children, ...props }) {
  return (
    <div>
      <label className="block text-xs font-semibold text-slate-700 mb-1">
        {label} {required && <span className="text-red-500">*</span>}
      </label>
      <div className="relative">
        <select
          required={required}
          className="block w-full text-sm rounded-lg border border-slate-200 bg-white px-3 py-1.5 pr-8 text-slate-900 focus:border-brand-red focus:ring-1 focus:ring-brand-red focus:outline-none transition-all shadow-sm hover:border-slate-300 appearance-none"
          {...props}
        >
          {children}
        </select>
        <ChevronRight className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 rotate-90 pointer-events-none" />
      </div>
    </div>
  );
}
