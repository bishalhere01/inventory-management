import { useState, useEffect } from "react";  
import { useStore } from "../store";
import {
  Layers,
  ChevronRight,
  ChevronDown,
  Info,
  Edit,
  Plus,
  Trash2,
  X,
  Save,
  ChefHat,
  Package,
  Search,
  AlertTriangle,
  Beaker,
  Scale
} from "lucide-react";
import Pagination from "../components/Pagination";
import AlertModal from "../components/AlertModal";

export default function BOM() {
  const {
    finishedGoods,
    setFinishedGoods,
    rawMaterials,
    setRawMaterials,
    getRMName,
    getAuthHeaders,
    getAuthHeadersWithWorkspace,
    currentWorkspace,
    API_URL,
  } = useStore();

  const [boms, setBoms] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  
  // Pagination State
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 50;

  // Modal & Form State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isEditMode, setIsEditMode] = useState(false);
  const [editingId, setEditingId] = useState(null);
  
  const [formData, setFormData] = useState({
    bomName: "",
    connectedFG: "",
    // category removed
    ingredients: [],
    outputYield: { qty: 1, uom: "kg" }
  });

  const [newIngredient, setNewIngredient] = useState({ rmId: "", qty: "", uom: "" });
  const [expandedRows, setExpandedRows] = useState({});

  // Alert & Confirm State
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

  // Fetch Data
  useEffect(() => {
    if (currentWorkspace) {
      fetchInitialData();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentWorkspace]);

  const fetchInitialData = async () => {
    setLoading(true);
    await Promise.all([
      fetchBOMs(),
      fetchCategories(),
      fetchFinishedGoods(),
      fetchRawMaterials()
    ]);
    setLoading(false);
  };

  const fetchBOMs = async () => {
    try {
      const res = await fetch(`${API_URL}/boms`, { headers: getAuthHeadersWithWorkspace() });
      if (res.ok) {
        const data = await res.json();
        setBoms(data);
      }
    } catch (err) {
      console.error("Failed to fetch BOMs", err);
    }
  };

  const fetchCategories = async () => {
    try {
      const res = await fetch(`${API_URL}/categories`, { headers: getAuthHeaders() });
      if (res.ok) {
        const data = await res.json();
        setCategories(data);
      }
    } catch (err) {
      console.error("Failed to fetch categories", err);
    }
  };

  const fetchFinishedGoods = async () => {
    try {
        const res = await fetch(`${API_URL}/finished-goods`, { headers: getAuthHeadersWithWorkspace() });
        if (res.ok) {
            const data = await res.json();
            setFinishedGoods(data);
        }
    } catch (err) {
        console.error("Failed to fetch finished goods", err);
    }
  };

  const fetchRawMaterials = async () => {
      try {
          const res = await fetch(`${API_URL}/raw-materials`, { headers: getAuthHeadersWithWorkspace() });
          if(res.ok) {
              const data = await res.json();
              setRawMaterials(data);
          }
      } catch (err) {
          console.error("Failed to fetch raw materials", err);
      }
  };

  // Handlers
  const toggleRow = (id) => {
    setExpandedRows((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleCreateNew = () => {
    setFormData({
      bomName: "",
      connectedFG: "",
      ingredients: [],
      outputYield: { qty: 1, uom: "kg" }
    });
    setNewIngredient({ rmId: "", qty: "", uom: "" });
    setIsEditMode(false);
    setEditingId(null);
    setIsModalOpen(true);
  };

  const handleEdit = (bom) => {
    setFormData({
      bomName: bom.bomName,
      connectedFG: bom.connectedFG?._id || bom.connectedFG,
      // category derived from FG
      ingredients: bom.ingredients.map(i => ({
        rmId: i.rmId._id || i.rmId,
        qty: i.qty,
        uom: i.uom
      })),
      outputYield: { ...bom.outputYield }
    });
    setNewIngredient({ rmId: "", qty: "", uom: "" });
    setIsEditMode(true);
    setEditingId(bom._id);
    setIsModalOpen(true);
  };

  const handleDeleteClick = (bom) => {
    setConfirmDialog({
      open: true,
      title: "Confirm Deletion",
      message: `Are you sure you want to delete BOM: ${bom.bomName}?`,
      onConfirm: () => executeDelete(bom._id),
    });
  };

  const executeDelete = async (id) => {
    setConfirmDialog(prev => ({ ...prev, open: false }));
    try {
      const res = await fetch(`${API_URL}/boms/${id}`, {
        method: "DELETE",
        headers: getAuthHeadersWithWorkspace(),
      });
      if (res.ok) {
        fetchBOMs();
        setAlertInfo({ open: true, title: "Deleted", message: "BOM deleted successfully", type: "success" });
      } else {
        const data = await res.json();
        setAlertInfo({ open: true, title: "Error", message: data.message || "Failed to delete BOM", type: "error" });
      }
    } catch (err) {
      setAlertInfo({ open: true, title: "Error", message: "Network error", type: "error" });
    }
  };

  const handleAddIngredient = () => {
    if (!newIngredient.rmId || !newIngredient.qty) return;
    const rm = rawMaterials.find(r => r._id === newIngredient.rmId);
    if (!rm) return;

    const uom = newIngredient.uom || rm.issuanceUom || rm.uom || "kg";
    setFormData(prev => ({
      ...prev,
      ingredients: [...prev.ingredients, { rmId: newIngredient.rmId, qty: parseFloat(newIngredient.qty), uom }]
    }));
    setNewIngredient({ rmId: "", qty: "", uom: "" });
  };

  const handleRemoveIngredient = (index) => {
    setFormData(prev => ({
      ...prev,
      ingredients: prev.ingredients.filter((_, i) => i !== index)
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSubmitting) return;
    if (!formData.bomName || !formData.connectedFG) {
      setAlertInfo({ open: true, title: "Validation Error", message: "Please fill all required fields", type: "error" });
      return;
    }

    setIsSubmitting(true);
    try {
      const method = isEditMode ? "PUT" : "POST";
      const url = isEditMode ? `${API_URL}/boms/${editingId}` : `${API_URL}/boms`;
      
      const res = await fetch(url, {
        method,
        headers: {
          "Content-Type": "application/json",
          ...getAuthHeadersWithWorkspace(),
        },
        body: JSON.stringify(formData),
      });

      if (res.ok) {
        fetchBOMs();
        setIsModalOpen(false);
        setAlertInfo({ 
          open: true, 
          title: "Success", 
          message: isEditMode ? "BOM updated successfully" : "BOM created successfully", 
          type: "success" 
        });
      } else {
        const data = await res.json();
        setAlertInfo({ open: true, title: "Error", message: data.message || "Operation failed", type: "error" });
      }
    } catch (err) {
      setAlertInfo({ open: true, title: "Error", message: "Network error", type: "error" });
    } finally {
      setIsSubmitting(false);
    }
  };

  // Filter & Pagination
  const filteredBOMs = boms.filter(bom => 
    bom.bomName.toLowerCase().includes(searchTerm.toLowerCase()) ||
    bom.connectedFG?.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    bom.connectedFG?.category?.toLowerCase().includes(searchTerm.toLowerCase())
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
        onClose={() => setConfirmDialog(prev => ({ ...prev, open: false }))}
        onConfirm={confirmDialog.onConfirm}
      />

      {/* Header */}
      <div className="flex flex-row items-center justify-between gap-3 mb-3">
        <div>
          <h1 className="text-lg font-semibold text-gray-900">Bill of Materials</h1>
          <p className="text-gray-600 text-xs">
            Manage recipes and BOMs for products
            {/* <span className="ml-1 px-1.5 py-0.5 bg-primary-100 text-primary-700 rounded text-xs font-semibold">
              {filteredBOMs.length} BOMs
            </span> */}
          </p>
        </div>

        <button
          onClick={handleCreateNew}
          className="flex items-center justify-center gap-1.5 px-3 py-1 bg-brand-red text-white rounded-lg hover:bg-red-700 transition-colors text-sm font-semibold"
        >
          <Plus className="w-3.5 h-3.5" />
          New BOM
        </button>
      </div>

      {/* Content */}
      <div className="bg-white border border-gray-200 rounded-lg shadow-xs overflow-hidden">
        {/* Search */}
        <div className="p-1">
          <div className="p-0 flex flex-col md:flex-row gap-4 items-center justify-between bg-gray-50">
            <div className="flex gap-2 w-full md:w-auto">
              <div className="relative w-full md:w-80 group">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 group-focus-within:text-brand-red transition-colors" />
                <input
                  type="text"
                  placeholder="Search BOM, Product or Category..."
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
               {/* <span className="text-xs text-slate-500 flex items-center">
                <span className="font-semibold text-slate-700 mr-1">
                  {boms.length}
                </span>
                BOMs
              </span> */}
            </div>
          </div>
          
          {/* <div className="flex items-center justify-between mt-1">
            
          </div>
          <div className="flex items-center gap-3 w-full md:w-auto">
            
          </div> */}
        </div>

        {/* Table */}
        <div className="overflow-x-auto max-h-[calc(100vh-250px)] overflow-y-auto custom-scrollbar border-b border-slate-200">
          <table className="w-full table-auto text-left border-collapse">
            <thead className="sticky top-0 z-10 shadow-sm">
              <tr className="text-gray-700 text-xs">
                <th className="bg-gray-200 px-2 sm:px-4 py-2 w-10 sm:w-12 text-center whitespace-nowrap sticky top-0 z-20"></th>
                <th className="bg-gray-200 px-2 sm:px-4 py-2 min-w-[100px] whitespace-nowrap sticky top-0 z-20">Code</th>
                <th className="bg-gray-200 px-2 sm:px-4 py-2 min-w-[120px] whitespace-nowrap sticky top-0 z-20">BOM Name</th>
                <th className="bg-gray-200 px-2 sm:px-4 py-2 min-w-[120px] whitespace-nowrap sticky top-0 z-20">Connected FG</th>
                <th className="bg-gray-200 px-2 sm:px-4 py-2 w-24 text-center whitespace-nowrap sticky top-0 z-20">Category</th>
                <th className="bg-gray-200 px-2 sm:px-4 py-2 w-24 text-center whitespace-nowrap sticky top-0 z-20">Yield</th>
                <th className="bg-gray-200 px-2 sm:px-4 py-2 min-w-[120px] whitespace-nowrap sticky top-0 z-20">Created By</th>
                <th className="bg-gray-200 px-2 sm:px-4 py-2 min-w-[150px] whitespace-nowrap sticky top-0 z-20">Created At</th>
                <th className="bg-gray-200 px-2 sm:px-4 py-2 w-20 text-center whitespace-nowrap sticky top-0 z-20">Items</th>
                <th className="bg-gray-200 px-2 sm:px-4 py-2 w-24 text-center whitespace-nowrap sticky top-0 z-20">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredBOMs.length === 0 ? (
                <tr>
                  <td colSpan="8" className="px-4 py-10 text-center text-slate-500">
                    <div className="flex flex-col items-center justify-center gap-2">
                         <div className="w-12 h-12 rounded-full bg-slate-50 flex items-center justify-center mb-2">
                             <Search className="w-6 h-6 text-slate-300" />
                         </div>
                         <p className="text-xs sm:text-sm">No BOMs found.</p>
                     </div>
                  </td>
                </tr>
              ) : (
                filteredBOMs
                   .slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage)
                   .map((bom) => {
                     const isExpanded = expandedRows[bom._id];
                     return (
                        <>
                           <tr 
                             key={bom._id} 
                             className={`group hover:bg-slate-50 transition-colors cursor-pointer border-b border-slate-200 ${isExpanded ? "bg-slate-50" : ""}`}
                             onClick={() => toggleRow(bom._id)}
                           >
                             <td className="border-r border-gray-200 px-2 sm:px-4 py-1 text-center">
                               <button className="p-1 text-slate-400 hover:text-brand-red transition-colors">
                                 {isExpanded ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                               </button>
                             </td>
                             <td className="border-r border-gray-200 px-2 sm:px-4 py-1 text-xs text-slate-600">{bom.bomCode || '-'}</td>
                             <td className="border-r border-gray-200 px-2 sm:px-4 py-1 text-xs text-slate-900">{bom.bomName}</td>
                             <td className="border-r border-gray-200 px-2 sm:px-4 py-1 text-xs text-slate-700">
                               {bom.connectedFG?.name || <span className="text-red-400 italic">Unknown</span>}
                             </td>
                             <td className="border-r border-gray-200 px-2 sm:px-4 py-1 text-center">
                               <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[9px] sm:text-[10px] font-medium bg-slate-100 text-slate-600 border border-slate-200">
                                 {bom.connectedFG?.category || '-'}
                               </span>
                             </td>
                             <td className="border-r border-gray-200 px-2 sm:px-4 py-1 text-center text-xs text-slate-700">
                                {bom.outputYield ? `${bom.outputYield.qty} ${bom.outputYield.uom}` : '-'}
                             </td>
                             <td className="border-r border-gray-200 px-2 sm:px-4 py-1 text-xs text-slate-700">
                                {bom.createdBy?.name || <span className="text-slate-400 italic">System</span>}
                             </td>
                             <td className="border-r border-gray-200 px-2 sm:px-4 py-1 text-xs text-slate-500 whitespace-nowrap">
                                {bom.createdAt ? new Date(bom.createdAt).toLocaleString() : '-'}
                             </td>
                             <td className="border-r border-gray-200 px-2 sm:px-4 py-1 text-center">
                               <span className="inline-flex items-center justify-center w-5 h-5 rounded-full text-[9px] font-bold bg-green-100 text-green-700">
                                 {bom.ingredients.length}
                               </span>
                             </td>
                             <td className="border-r border-gray-200 px-2 sm:px-4 py-1 text-center">
                               <div className="flex items-center justify-center gap-1">
                                  <button
                                    onClick={(e) => { e.stopPropagation(); handleEdit(bom); }}
                                    className="p-1.5 text-slate-400 hover:text-brand-red hover:bg-red-50 rounded-lg transition-all"
                                    title="Edit"
                                  >
                                    <Edit className="w-4 h-4" />
                                  </button>
                                  <button
                                    onClick={(e) => { e.stopPropagation(); handleDeleteClick(bom); }}
                                    className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-all"
                                    title="Delete"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </button>
                               </div>
                             </td>
                           </tr>
                           {isExpanded && (
                             <tr className="bg-slate-50/50">
                               <td colSpan="8" className="px-2 sm:px-4 py-0">
                                 <div className="py-1 px-4 sm:px-6 ml-6 sm:ml-8 border-l-2 border-brand-red/30">
                                    <div className="bg-white rounded-lg border border-slate-200 overflow-hidden shadow-sm">
                                      <div className="px-3 sm:px-4 py-2 bg-slate-100 border-b border-slate-200 flex justify-between items-center">
                                        <h4 className="text-[10px] sm:text-xs font-bold text-slate-500 uppercase tracking-wider">Ingredients</h4>
                                      </div>
                                      <div className="overflow-x-auto">
                                        <table className="w-full table-auto text-left">
                                          <thead>
                                            <tr className="text-[9px] sm:text-[10px] text-slate-900 tracking-wider border-b border-slate-100">
                                              <th className="px-4 py-2">Ingredient</th>
                                              <th className="px-4 py-2 text-right">Quantity</th>
                                              <th className="px-4 py-2 text-center">UOM</th>
                                            </tr>
                                          </thead>
                                          <tbody>
                                            {bom.ingredients.map((item, idx) => (
                                              <tr key={idx} className="border-b border-slate-100 last:border-0 hover:bg-slate-50 text-xs text-slate-600">
                                                 <td className="border-r border-gray-200 px-4 py-1.5 font-medium">{getRMName(item.rmId)}</td>
                                                 <td className="border-r border-gray-200 px-4 py-1.5 text-right">{item.qty}</td>
                                                 <td className="border-r border-gray-200 px-4 py-1.5 text-center uppercase">{item.uom}</td>
                                              </tr>
                                            ))}
                                            {bom.ingredients.length === 0 && (
                                              <tr><td colSpan="3" className="px-4 py-2 text-center text-xs text-slate-400">No ingredients</td></tr>
                                            )}
                                          </tbody>
                                        </table>
                                      </div>
                                    </div>
                                 </div>
                               </td>
                             </tr>
                           )}
                        </>
                     );
                   })
              )}
            </tbody>
          </table>
        </div>
        <Pagination
            currentPage={currentPage}
            totalPages={Math.ceil(filteredBOMs.length / itemsPerPage)}
            onPageChange={setCurrentPage}
            itemsPerPage={itemsPerPage}
            totalItems={filteredBOMs.length}
        />
      </div>

      {/* Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 backdrop-blur-xs bg-black/50" onClick={() => !isSubmitting && setIsModalOpen(false)}></div>
          <div className="relative w-full max-w-2xl bg-white rounded-2xl shadow-2xl overflow-hidden animate-[scale_0.2s_ease-out] flex flex-col max-h-[90vh]">
            <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
              <h3 className="text-lg font-bold text-slate-900">{isEditMode ? 'Edit BOM' : 'Create New BOM'}</h3>
              <button onClick={() => !isSubmitting && setIsModalOpen(false)} className="text-slate-400 hover:text-slate-600 p-1.5 rounded-lg hover:bg-slate-100 transition-colors">
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="flex-1 overflow-hidden flex flex-col">
              <div className="flex-1 overflow-y-auto px-4 py-4 custom-scrollbar space-y-4">
                
                {/* Product BOM Name */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Product BOM Name <span className="text-red-500">*</span></label>
                  <input 
                    type="text" 
                    required 
                    list="bom-names"
                    value={formData.bomName}
                    onChange={(e) => setFormData({...formData, bomName: e.target.value})}
                    placeholder="e.g. Kaju Katli Premium Recipe"
                    className="w-full text-sm rounded-lg border border-slate-200 px-3 py-1 text-slate-900 focus:border-brand-red focus:ring-1 focus:ring-brand-red focus:outline-none"
                  />
                  <datalist id="bom-names">
                    {boms.map(bom => (
                      <option key={bom._id} value={bom.bomName} />
                    ))}
                  </datalist>
                  <p className="text-[10px] text-slate-400 mt-1">Unique name for this Bill of Materials.</p>
                </div>

                {/* Connected FG & Category */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Connected Finished Good <span className="text-red-500">*</span></label>
                    <select
                      required
                      value={formData.connectedFG}
                      onChange={(e) => setFormData({...formData, connectedFG: e.target.value})}
                      className="w-full text-sm rounded-lg border border-slate-200 px-3 py-1 text-slate-900 focus:border-brand-red focus:ring-1 focus:ring-brand-red focus:outline-none bg-white"
                    >
                      <option value="">Select Finished Good</option>
                      {finishedGoods.map(fg => (
                        <option key={fg._id} value={fg._id}>{fg.name}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Output Yield</label>
                    <div className="flex gap-2">
                       <input
                         type="number"
                         value={formData.outputYield.qty}
                         onChange={(e) => setFormData({...formData, outputYield: { ...formData.outputYield, qty: parseFloat(e.target.value) }})}
                         className="w-full text-sm rounded-lg border border-slate-200 px-3 py-1 focus:border-brand-red focus:ring-1 focus:ring-brand-red focus:outline-none"
                         placeholder="Qty"
                       />
                       <select
                          value={formData.outputYield.uom}
                          onChange={(e) => setFormData({...formData, outputYield: { ...formData.outputYield, uom: e.target.value }})}
                          className="w-24 text-sm rounded-lg border border-slate-200 px-3 py-1 focus:border-brand-red focus:ring-1 focus:ring-brand-red focus:outline-none bg-white"
                       >
                           {["kg", "gram", "ltr", "ml", "pcs"].map(u => <option key={u} value={u}>{u}</option>)}
                       </select>
                   </div>
                  </div>
                </div>

                {/* Ingredients Section */}
                <div className="border border-slate-200 rounded-xl overflow-hidden">
                    <div className="bg-slate-50 px-4 py-2 border-b border-slate-200 flex justify-between items-center">
                        <h4 className="text-xs font-bold text-slate-700 uppercase">Ingredients</h4>
                    </div>
                    
                    <div className="p-4 bg-white">
                        <div className="flex flex-col sm:flex-row gap-2 mb-3">
                            <select 
                                value={newIngredient.rmId}
                                onChange={(e) => {
                                    const selectedId = e.target.value;
                                    const rm = rawMaterials.find(r => r._id === selectedId);
                                    const uom = rm ? (rm.issuanceUom || rm.uom || "") : "";
                                    setNewIngredient({...newIngredient, rmId: selectedId, uom});
                                }}
                                className="flex-1 text-sm rounded-lg border border-slate-200 px-3 py-1 focus:border-brand-red focus:ring-brand-red focus:outline-none"
                            >
                                <option value="">Select Raw Material</option>
                                {rawMaterials.map(rm => (
                                <option key={rm._id} value={rm._id}>{rm.name}</option>
                                ))}
                            </select>
                            <div className="flex gap-2 w-full sm:w-auto">
                                <input 
                                    type="number"
                                    placeholder="Qty"
                                    value={newIngredient.qty}
                                    onChange={(e) => setNewIngredient({...newIngredient, qty: e.target.value})}
                                    title="Quantity"
                                    className="w-24 text-sm rounded-lg border border-slate-200 px-3 py-1 text-slate-900 focus:border-brand-red focus:ring-1 focus:ring-brand-red focus:outline-none"
                                />
                                <input 
                                    type="text"
                                    placeholder="UOM"
                                    value={newIngredient.uom}
                                    readOnly
                                    className="w-16 text-sm rounded-lg border border-slate-200 bg-slate-100 px-3 py-1 text-slate-500 focus:outline-none cursor-not-allowed"
                                    title="Unit of Measure"
                                />
                                <button 
                                    type="button"
                                    onClick={handleAddIngredient}
                                    className="bg-red-600 text-white px-3 py-1 rounded-lg hover:bg-red-700 transition-colors"
                                >
                                    <Plus className="w-4 h-4" />
                                </button>
                            </div>
                        </div>

                        <div className="bg-slate-50 rounded-lg border border-slate-100 overflow-hidden">
                            <table className="w-full text-sm text-left">
                                <thead className="text-xs text-slate-500 uppercase bg-slate-200 border-b border-slate-200">
                                    <tr>
                                        <th className="px-3 py-2">Item</th>
                                        <th className="px-3 py-2 text-right">Qty</th>
                                        <th className="px-3 py-2 text-center">UOM</th>
                                        <th className="px-3 py-2 w-10"></th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {formData.ingredients.length === 0 ? (
                                        <tr><td colSpan="4" className="px-3 py-4 text-center text-slate-400 text-xs">No ingredients added yet.</td></tr>
                                    ) : (
                                        formData.ingredients.map((ing, idx) => (
                                            <tr key={idx} className="border-b border-slate-100 last:border-0 hover:bg-white transition-colors">
                                                <td className="px-3 py-1">{getRMName(ing.rmId)}</td>
                                                <td className="px-3 py-1 text-right font-medium">{ing.qty}</td>
                                                <td className="px-3 py-1 text-center text-slate-500 uppercase">{ing.uom}</td>
                                                <td className="px-3 py-1 text-center">
                                                    <button 
                                                        type="button" 
                                                        onClick={() => handleRemoveIngredient(idx)}
                                                        className="text-slate-400 hover:text-red-500"
                                                    >
                                                        <Trash2 className="w-4 h-4" />
                                                    </button>
                                                </td>
                                            </tr>
                                        ))
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>

                {/* Output Yield */}


              </div>

              <div className="px-4 py-3 border-t border-slate-100 bg-slate-50 flex justify-end gap-2">
                  <button 
                      type="button" 
                      onClick={() => setIsModalOpen(false)}
                      disabled={isSubmitting}
                      className="px-4 py-1 text-sm font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                      Cancel
                  </button>
                  <button 
                      type="submit"
                      disabled={isSubmitting}
                      className="px-4 py-1 text-sm font-semibold text-white bg-brand-red rounded-lg shadow-lg shadow-red-900/20 hover:bg-red-700 flex items-center gap-2 disabled:opacity-70 disabled:cursor-not-allowed"
                  >
                      {isSubmitting ? (
                        <>
                          <svg className="animate-spin h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                          </svg>
                          {isEditMode ? 'Updating...' : 'Creating...'}
                        </>
                      ) : (
                        <>
                          <Save className="w-4 h-4" /> {isEditMode ? 'Update BOM' : 'Create BOM'}
                        </>
                      )}
                  </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
