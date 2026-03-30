import { useState, useEffect } from "react"; 
import { useStore } from "../store";
import {
  Search,
  CheckCircle,
  X,
  History,
  Calendar,
  Box,
  ChevronDown,
  RotateCcw,
  Download,
  Pencil,
  Trash2
} from "lucide-react";
import Pagination from "../components/Pagination";
import AlertModal from "../components/AlertModal";

export default function ProductionInward() {
  const {
    productionData,
    setProductionData,
    inwardBatch,
    closeBatch, // Added closeBatch
    getAuthHeaders,
    getAuthHeadersWithWorkspace,
    currentWorkspace,
    API_URL,
    finishedGoods,
    setFinishedGoods,
    user // Added user to determine roles
  } = useStore();

  // Determine if the current user is an Admin (using toLowerCase for safety)
  const sessionUser = JSON.parse(sessionStorage.getItem('crm_auth_user') || '{}');
  const currentUser = user || sessionUser;
  const isAdmin = currentUser?.role?.toLowerCase() === 'admin';

  const [searchTerm, setSearchTerm] = useState("");
  const [activeTab, setActiveTab] = useState("active"); // 'active' | 'completed' | 'closed'
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedBatch, setSelectedBatch] = useState(null);
  
  // Variants State
  const [variants, setVariants] = useState([]);
  const [allBOMs, setAllBOMs] = useState([]);

  // Close Batch State
  const [isCloseModalOpen, setIsCloseModalOpen] = useState(false);
  const [closeRemarks, setCloseRemarks] = useState("");
  const [batchToClose, setBatchToClose] = useState(null);
  const [closeBatchQty, setCloseBatchQty] = useState("");

  // Export Modal State
  const [isExportModalOpen, setIsExportModalOpen] = useState(false);
  const [exportDateRange, setExportDateRange] = useState({
      startDate: "",
      endDate: "",
  });
  
  // Derived total actual quantity from variants
  const actualQty = variants.reduce((sum, v) => {
    const qty = Number(v.qty) || 0;
    // Assuming packingSize is the multiplier (e.g. 1kg, 2kg). If not present, default to 1.
    // 1. Try packing size
    let pSize = parseFloat(v.packingSize);
    
    // 2. If invalid, try unit (in case fields are swapped)
    if (isNaN(pSize) || pSize <= 0) {
        pSize = parseFloat(v.unit);
    }
    
    // 3. Fallback to 1 if neither works
    const multiplier = !isNaN(pSize) && pSize > 0 ? pSize : 1;
    return sum + (qty * multiplier);
  }, 0);

  // Pagination State
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 15;
  
  // Inward History State (for completed tab)
  const [inwardHistory, setInwardHistory] = useState([]);

  // Edit Inward History State
  const [isEditInwardOpen, setIsEditInwardOpen] = useState(false);
  const [editingInward, setEditingInward] = useState(null);
  const [editVariants, setEditVariants] = useState([]);
  const [editRemarks, setEditRemarks] = useState("");
  const editActualQty = editVariants.reduce((sum, v) => {
    const qty = Number(v.qty) || 0;
    let pSize = parseFloat(v.packingSize);
    if (isNaN(pSize) || pSize <= 0) pSize = parseFloat(v.unit);
    const multiplier = !isNaN(pSize) && pSize > 0 ? pSize : 1;
    return sum + qty * multiplier;
  }, 0);

  // Delete confirm dialog
  const [confirmDialog, setConfirmDialog] = useState({ open: false, title: "", message: "", onConfirm: null });

  // Submission loading states
  const [isSubmittingInward, setIsSubmittingInward] = useState(false);
  const [isSubmittingClose, setIsSubmittingClose] = useState(false);
  const [isSubmittingEdit, setIsSubmittingEdit] = useState(false);

  const fetchProductionData = async () => {
      if (!currentWorkspace) return;
      try {
          const headers = getAuthHeadersWithWorkspace();
          
          // Single optimized API call instead of 3 separate calls
          const res = await fetch(`${API_URL}/production/production-inward-data`, { headers });
          
          if (res.ok) {
              const data = await res.json();
              
              // Update all three state variables from the single response
              setProductionData(data.productionBatches || []);
              setFinishedGoods(data.finishedGoods || []);
              setAllBOMs(data.boms || []);
          }
      } catch (err) { 
          console.error('Error fetching production inward data:', err); 
      }
  };
  
  const fetchInwardHistory = async () => {
      try {
          const headers = getAuthHeadersWithWorkspace();
          const res = await fetch(`${API_URL}/production/inward-history`, { headers });
          
          if (res.ok) {
              const data = await res.json();
              setInwardHistory(data.inwardHistory || []);
          }
      } catch (err) {
          console.error('Error fetching inward history:', err);
      }
  };

  useEffect(() => {
      if (currentWorkspace) {
        fetchProductionData();
        fetchInwardHistory();
      }
      // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentWorkspace]);


  // For the history tab, also include Production Closed batches that have NO inward records
  // (force-closed batches never generate a ProductionInward doc, so they'd otherwise be invisible)
  const historyTabData = (() => {
    if (activeTab === 'active' || activeTab === 'closed') return productionData;
    const batchIdsWithInward = new Set(
      inwardHistory.map(r => (r.productionBatchId || '').toString()).filter(Boolean)
    );
    const closedWithoutInward = productionData.filter(
      p => p.status === 'Production Closed' && !batchIdsWithInward.has(p._id.toString())
    );
    return [...inwardHistory, ...closedWithoutInward];
  })();

  const filteredData = historyTabData.filter(p => {
      const isHistoryItem = !!p.productionBatchId;
      
      // Status filter (only for active batches)
      if (!isHistoryItem) {
          if (activeTab === 'active') {
              // Active = anything that needs production inward attention:
              // Exclude only fully-completed (Completed/Production Closed) and un-started (Allocated) batches.
              // 'Partial' = partially issued, needs more issue + inward
              // 'Issued' = fully issued but NOT yet inwarded — MUST show here
              if (p.status === 'Completed' || p.status === 'Production Closed' || p.status === 'Allocated') return false;
          } else if (activeTab === 'closed') {
              if (p.status !== 'Production Closed') return false;
          }
      }
      
      const term = searchTerm.toLowerCase();
      // Enhanced search for History items (check productionBatchId)
      const matchesId = p._id && p._id.toString().toLowerCase().includes(term);
      const matchesParentId = p.productionBatchId && p.productionBatchId.toString().toLowerCase().includes(term);
      
      // Batch ID search: matches BTH-XXXXXX format or last 6 chars of ID
      const batchIdForDisplay = ((p.productionBatchId || p._id) || '').toString().slice(-6).toUpperCase();
      const matchesBatchId = batchIdForDisplay.toLowerCase().includes(term) || 
                             ('bth-' + batchIdForDisplay).toLowerCase().includes(term);
      
      return !term || (
          (p.fgName && p.fgName.toLowerCase().includes(term)) ||
          matchesId || 
          matchesParentId ||
          matchesBatchId
      );
  });

  const openCloseModal = (batch) => {
      setSelectedBatch(batch);
      
      // Find the FG for this batch to get its variants
      // We try to match by ID first, then Name
      const fg = finishedGoods.find(f => 
          (f._id === batch.fgId) || 
          (f.name === batch.fgName)
      );

      if (fg && fg.variants && fg.variants.length > 0) {
          // Initialize variants from FG definition
          setVariants(fg.variants.map(v => ({
              ...v,
              qty: '' // User input for actual quantity
          })));
      } else {
          // Fallback if no variants defined (though user implied there would be)
          // Or we could leave it empty. Let's provide a generic "Standard" variant if none exist
          // to ensure the form still works for non-variant items.
          setVariants([{ name: 'Standard', qty: batch.quantity || '' }]);
      }
      
      setIsModalOpen(true);
  };

  const handleVariantChange = (index, val) => {
      setVariants(prev => prev.map((v, i) => i === index ? { ...v, qty: val } : v));
  };

  const [remarks, setRemarks] = useState("");

  const handleInwardSubmit = async (e) => {
      e.preventDefault();
      if(!selectedBatch || actualQty <= 0 || isSubmittingInward) return;

      // Construct inward details from variants
      const inwardDetails = variants.map(v => {
          const qty = Number(v.qty) || 0;
          let pSize = parseFloat(v.packingSize);
          if (isNaN(pSize) || pSize <= 0) pSize = parseFloat(v.unit);
          const multiplier = !isNaN(pSize) && pSize > 0 ? pSize : 1;
          
          return {
              variantName: v.name,
              variantQty: qty,
              packingSize: multiplier,
              unit: v.unit,
              calculatedQty: qty * multiplier
          };
      }).filter(d => d.variantQty > 0 || variants.length === 1); // Keep if qty > 0 or if it's the only variant

      setIsSubmittingInward(true);
      try {
        const success = await inwardBatch(selectedBatch._id || selectedBatch.id, actualQty, remarks, inwardDetails);
        if(success) {
            await fetchProductionData();
            await fetchInwardHistory();
            setIsModalOpen(false);
            setSelectedBatch(null);
            setRemarks(""); // Reset remarks
        }
      } finally {
        setIsSubmittingInward(false);
      }
  };

  // Open edit modal pre-filled with existing inward data
  const handleOpenEditInward = (inwardRecord) => {
    setEditingInward(inwardRecord);
    setEditRemarks(inwardRecord.remarks || "");

    // Try to reconstruct variant form from inward details saved in the record
    if (inwardRecord.inwardDetails && inwardRecord.inwardDetails.length > 0) {
      setEditVariants(inwardRecord.inwardDetails.map(d => ({
        name: d.variantName,
        qty: String(d.variantQty),
        packingSize: d.packingSize,
        unit: d.unit
      })));
    } else {
      // Fallback: single "Standard" row with the actual qty
      setEditVariants([{ name: 'Standard', qty: String(inwardRecord.actualQty || ''), packingSize: 1, unit: 'Units' }]);
    }
    setIsEditInwardOpen(true);
  };

  const handleEditInwardSubmit = async (e) => {
    e.preventDefault();
    if (!editingInward || editActualQty <= 0 || isSubmittingEdit) return;

    const inwardDetails = editVariants.map(v => {
      const qty = Number(v.qty) || 0;
      let pSize = parseFloat(v.packingSize);
      if (isNaN(pSize) || pSize <= 0) pSize = parseFloat(v.unit);
      const multiplier = !isNaN(pSize) && pSize > 0 ? pSize : 1;
      return {
        variantName: v.name,
        variantQty: qty,
        packingSize: multiplier,
        unit: v.unit,
        calculatedQty: qty * multiplier
      };
    }).filter(d => d.variantQty > 0);

    setIsSubmittingEdit(true);
    try {
      const res = await fetch(`${API_URL}/production/inward/${editingInward._id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', ...getAuthHeadersWithWorkspace() },
        body: JSON.stringify({ actualQty: editActualQty, remarks: editRemarks, date: editingInward.date, inwardDetails })
      });
      if (res.ok) {
        await fetchProductionData();
        await fetchInwardHistory();
        setIsEditInwardOpen(false);
        setEditingInward(null);
      } else {
        const err = await res.json();
        alert(err.message || 'Failed to update inward record');
      }
    } catch (err) {
      console.error('Edit inward error:', err);
    } finally {
      setIsSubmittingEdit(false);
    }
  };

  const handleDeleteInward = (inwardRecord) => {
    setConfirmDialog({
      open: true,
      title: 'Delete Inward Record',
      message: `Are you sure you want to delete this inward entry for "${inwardRecord.fgName}" (${Number(inwardRecord.actualQty).toFixed(2)} units)? This will reverse the FG stock and the related transaction.`,
      onConfirm: async () => {
        setConfirmDialog(prev => ({ ...prev, open: false }));
        try {
          const res = await fetch(`${API_URL}/production/inward/${inwardRecord._id}`, {
            method: 'DELETE',
            headers: getAuthHeadersWithWorkspace()
          });
          if (res.ok) {
            await fetchProductionData();
            await fetchInwardHistory();
          } else {
            const err = await res.json();
            alert(err.message || 'Failed to delete inward record');
          }
        } catch (err) {
          console.error('Delete inward error:', err);
        }
      }
    });
  };

  const handleCloseSubmit = async (e) => {
      e.preventDefault();
      if (!batchToClose || isSubmittingClose) return;
      setIsSubmittingClose(true);
      try {
        const success = await closeBatch(batchToClose._id, closeRemarks, closeBatchQty ? Number(closeBatchQty) : 0);
        if (success) {
            await fetchProductionData();
            await fetchInwardHistory();
            setIsCloseModalOpen(false);
            setBatchToClose(null);
            setCloseRemarks("");
            setCloseBatchQty("");
        }
      } finally {
        setIsSubmittingClose(false);
      }
  };

  // Export Handler
  const handleExport = () => {
      setExportDateRange({ startDate: "", endDate: "" });
      setIsExportModalOpen(true);
  };

  // Confirm Export
  const confirmExport = () => {
      const { startDate, endDate } = exportDateRange;
      let headers = [];
      let data = [];
      let filename = "";

      // Helper to check date range
      const isWithinRange = (dateStr) => {
          if (!startDate && !endDate) return true;
          const itemDate = new Date(dateStr).setHours(0, 0, 0, 0);
          let matchStart = true;
          let matchEnd = true;
          if (startDate) matchStart = itemDate >= new Date(startDate).setHours(0, 0, 0, 0);
          if (endDate) matchEnd = itemDate <= new Date(endDate).setHours(0, 0, 0, 0);
          return matchStart && matchEnd;
      };

      if (activeTab === "active") {
          const sourceData = productionData.filter(p => 
              p.status !== 'Completed' && p.status !== 'Production Closed' && 
              isWithinRange(p.createdAt)
          );

          headers = ["Date", "Batch ID", "Product", "BOM Name", "Lot Qty", "Yield/Lot", "Total Yield", "Status"];
          data = sourceData.map(b => [
              new Date(b.createdAt).toLocaleDateString("en-IN"),
              `BTH-${(b._id || '').toString().slice(-6).toUpperCase()}`,
              b.fgName || "-",
              (b.bomName && b.bomName !== '-') ? b.bomName : (allBOMs.find(bom => bom._id === b.bomId)?.bomName || '-'),
              b.quantity || b.plannedQty || "0",
              getYieldInfo(b).unitYield,
              getYieldInfo(b, true).displayYield,
              b.status || "Recorded"
          ]);
          filename = `Active_Production_Batches_${new Date().toISOString().split('T')[0]}.csv`;

      } else if (activeTab === "completed") {
          // Inward History
          const sourceData = inwardHistory.filter(p => isWithinRange(p.createdAt));

          headers = ["Date", "Time", "Batch ID", "Product", "BOM Name", "Net Issued", "Exp. Output", "Actual Inward", "Status"];
          data = sourceData.map(b => [
              new Date(b.createdAt).toLocaleDateString("en-IN"),
              new Date(b.createdAt).toLocaleTimeString("en-IN"),
              `BTH-${(b.productionBatchId || b._id || '').toString().slice(-6).toUpperCase()}`,
              b.fgName || "-",
              (b.bomName && b.bomName !== '-') ? b.bomName : (allBOMs.find(bom => bom._id === b.bomId)?.bomName || '-'),
              Number(b.plannedQty || 0).toFixed(2), // For history, plannedQty is Net Issued
              getYieldInfo(b, true).displayYield,
              Number(b.actualQty || 0).toFixed(2),
              b.status || "-"
          ]);
          filename = `Inward_History_${new Date().toISOString().split('T')[0]}.csv`;

      } else if (activeTab === "closed") {
          const sourceData = productionData.filter(p => 
              p.status === 'Production Closed' && 
              isWithinRange(p.createdAt)
          );

          headers = ["Date", "Batch ID", "Product", "BOM Name", "Lot Qty", "Net Issued", "Total Inward", "Status", "Remarks"];
          data = sourceData.map(b => [
            new Date(b.createdAt).toLocaleDateString("en-IN"),
            `BTH-${(b._id || '').toString().slice(-6).toUpperCase()}`,
            b.fgName || "-",
            (b.bomName && b.bomName !== '-') ? b.bomName : (allBOMs.find(bom => bom._id === b.bomId)?.bomName || '-'),
            b.quantity || "0",
            (b.issuedQty || 0) - (b.returnedQty || 0),
            b.actualQty || "0",
            b.status || "-",
            b.productionRemarks || "-"
        ]);
        filename = `Closed_Production_Batches_${new Date().toISOString().split('T')[0]}.csv`;
      }

      if (data.length === 0) {
          alert("No data found for the selected date range.");
          return;
      }

      const csvContent = [headers.join(","), ...data.map(row => row.map(cell => `"${cell || ''}"`).join(","))].join("\n");
      const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
      const link = document.createElement("a");
      const url = URL.createObjectURL(blob);
      link.setAttribute("href", url);
      link.setAttribute("download", filename);
      link.style.visibility = "hidden";
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      setIsExportModalOpen(false);
  };

  // Helper to calculate Yield/Lot
  const getYieldInfo = (batch, useNetIssued = false) => {
      // 1. Try to get from snapshot (priority if it exists and has yield)
      let unitYield = batch.bomSnapshot?.outputYield?.qty; 
      let yieldUom = batch.bomSnapshot?.outputYield?.uom;

      // 2. If bomId is a populated object (from enriched API), pull yield directly
      if (!unitYield && batch.bomId && typeof batch.bomId === 'object' && batch.bomId.outputYield) {
          unitYield = batch.bomId.outputYield.qty;
          yieldUom  = batch.bomId.outputYield.uom;
      }

      // 3. If still missing, look up in Live BOMs list
      if (!unitYield && allBOMs.length > 0) {
          let linkedBOM = null;
          
          // Extract the actual ID string safely — bomId could be:
          //   a) a plain ObjectId string
          //   b) a populated sub-document { _id, bomName, outputYield }
          const bomIdStr = batch.bomId
              ? (typeof batch.bomId === 'object' ? batch.bomId._id?.toString() : batch.bomId.toString())
              : null;

          // A. Try matching by BOM ID (most accurate)
          if (bomIdStr) {
              linkedBOM = allBOMs.find(b => b._id?.toString() === bomIdStr);
          }
          
          // B. Fallback: BOM Name
          if (!linkedBOM && batch.bomName) {
              linkedBOM = allBOMs.find(b => b.bomName === batch.bomName);
          }
          
          // C. Last resort: FG ID
          if (!linkedBOM && batch.fgId) {
              const batchFgIdStr = typeof batch.fgId === 'object'
                  ? batch.fgId._id?.toString() || batch.fgId.toString()
                  : batch.fgId.toString();
              linkedBOM = allBOMs.find(b => 
                  (b.connectedFG?._id?.toString() === batchFgIdStr || b.connectedFG?.toString() === batchFgIdStr)
              );
          }

          if (linkedBOM && linkedBOM.outputYield) {
              unitYield = linkedBOM.outputYield.qty;
              yieldUom = linkedBOM.outputYield.uom;
          }
      }
      
      // Default to 0/Units if still not found
      const finalUnitYield = unitYield || 0;
      const finalYieldUom = yieldUom || 'Units';
      
      // Calculate Total Expected Yield based on NET ISSUED quantity
      // For ALL tabs: Net Issued = issuedQty - returnedQty
      // (for history items, backend enriches with parent batch's issuedQty & returnedQty)
      const isHistoryItem = !!batch.productionBatchId;

      let qty;
      if (isHistoryItem) {
          // History item: use NET issued from the enriched parent batch data
          // issuedQty = cumulative batch total at time of inward
          // returnedQty = from parent batch (enriched by backend)
          const netIssued = (batch.issuedQty || 0) - (batch.returnedQty || 0);
          // Use net issued if available, otherwise fall back to plannedQty for this event
          qty = netIssued > 0 ? netIssued : (batch.plannedQty || 0);
      } else {
          // Production batches (Active / Closed tabs):
          // With useNetIssued=true use net issued; otherwise use planned lot qty
          const netIssued = (batch.issuedQty || 0) - (batch.returnedQty || 0);
          if (useNetIssued && netIssued > 0) {
              qty = netIssued;
          } else {
              qty = batch.quantity || 0;
          }
      }

      const totalExpectedYield = (qty * finalUnitYield).toFixed(2);

      return { 
          displayYield: totalExpectedYield,  // Total expected yield
          unitYield: finalUnitYield,         // Yield per single batch (for Yield/Lot column)
          yieldUom: finalYieldUom 
      };
  };

  // Helper function to calculate cumulative actual inward for a batch up to a certain record
  const getCumulativeInward = (batchId, upToRecord) => {
    return inwardHistory
      .filter(r => 
        r.productionBatchId?.toString() === batchId?.toString() && 
        new Date(r.createdAt) <= new Date(upToRecord.createdAt)
      )
      .reduce((sum, r) => sum + (Number(r.actualQty) || 0), 0);
  };

  // Helper function to calculate expected yield for a single inward event
  const getEventExpectedYield = (batch) => {
    const unitYield = batch.bomId?.outputYield?.qty || batch.bomSnapshot?.outputYield?.qty || 0;
    const yieldUom = batch.bomId?.outputYield?.uom || batch.bomSnapshot?.outputYield?.uom || 'Units';
    // Expected yield based on THIS event's planned quantity
    const plannedQty = batch.plannedQty || 0;
    const expectedYield = (plannedQty * unitYield).toFixed(2);
    return { expectedYield, yieldUom };
  };

  return (
    <div className="text-gray-900 bg-gray-50">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-2">
        <div>
          <h1 className="text-lg font-semibold text-gray-900">Production Inward</h1>
          <p className="text-gray-600 text-xs">
            Receive finished goods from production batches
          </p>
        </div>
      </div>

       {/* Tab Navigation */}
       <div className="p-1 rounded-xl flex flex-nowrap overflow-x-auto no-scrollbar gap-1 mb-1 w-full sm:w-fit bg-slate-100 border border-slate-200">
        <button
          onClick={() => { setActiveTab("active"); setCurrentPage(1); }}
          className={`px-3 sm:px-4 py-1.5 sm:py-1 text-xs sm:text-sm font-semibold rounded-lg transition-all whitespace-nowrap shrink-0 ${
            activeTab === "active"
              ? "bg-white text-slate-900 shadow-sm"
              : "text-slate-500 hover:text-slate-700"
          }`}
        >
          Active Batches
        </button>
        <button
          onClick={() => { setActiveTab("completed"); setCurrentPage(1); }}
          className={`px-3 sm:px-4 py-1.5 sm:py-1 text-xs sm:text-sm font-semibold rounded-lg transition-all whitespace-nowrap shrink-0 ${
            activeTab === "completed"
              ? "bg-white text-slate-900 shadow-sm"
              : "text-slate-500 hover:text-slate-700"
          }`}
        >
          Inward History
        </button>
        <button
          onClick={() => { setActiveTab("closed"); setCurrentPage(1); }}
          className={`px-3 sm:px-4 py-1.5 sm:py-1 text-xs sm:text-sm font-semibold rounded-lg transition-all whitespace-nowrap shrink-0 ${
            activeTab === "closed"
              ? "bg-white text-slate-900 shadow-sm"
              : "text-slate-500 hover:text-slate-700"
          }`}
        >
          Production Closed
        </button>
      </div>

      {/* Main Content */}
      <div className="bg-white rounded-xl shadow-xs border border-slate-200">
          {/* Toolbar */}
          <div className="p-1 border-b border-slate-100 flex flex-col md:flex-row gap-2 sm:gap-4 items-center justify-between bg-gray-50">
             <div className="flex gap-2 w-full md:w-auto">
                <div className="relative w-full md:w-80 group">
                   <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 group-focus-within:text-brand-red transition-colors" />
                   <input
                     type="text"
                     placeholder="Search by batch ID or product..."
                     value={searchTerm}
                     onChange={(e) => setSearchTerm(e.target.value)}
                     className="w-full pl-10 pr-4 py-1 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-brand-red focus:ring-1 focus:ring-brand-red transition-all placeholder:text-slate-400"
                   />
                </div>
                <button
                  onClick={() => {
                    setSearchTerm('');
                    setCurrentPage(1);
                  }}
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
             <div className="flex items-center gap-3 w-full md:w-auto">
                 {/* <div className="text-sm text-slate-500">
                    {filteredData.length} Records
                 </div> */}
                 <button 
                  onClick={handleExport}
                  className="inline-flex items-center justify-center w-full md:w-auto gap-2 px-4 py-1 bg-green-600 text-white text-sm font-semibold rounded-lg hover:bg-green-700 transition-all shadow-lg shadow-green-900/20 active:scale-95"
                 >
                    <Download className="w-4 h-4" />
                    Export CSV
                 </button>
             </div>
          </div>

       <div className="border border-slate-200 rounded-lg shadow-sm overflow-x-auto h-[calc(100vh-350px)] overflow-y-auto custom-scrollbar">
          <table className="w-full text-left border-collapse">
             {activeTab === 'closed' && (
               <colgroup>
                 <col style={{ width: '11%' }} />
                 <col style={{ width: '7%' }} />
                 <col style={{ width: '10%' }} />
                 <col style={{ width: '10%' }} />
                 <col style={{ width: '5%' }} />
                 <col style={{ width: '7%' }} />
                 <col style={{ width: '6%' }} />
                 <col style={{ width: '7%' }} />
                 <col style={{ width: '8%' }} />
                 <col style={{ width: '9%' }} />
                 <col style={{ width: '12%' }} />
                 <col style={{ width: '8%' }} />
               </colgroup>
             )}
             <thead>
                 <tr className="text-gray-700 text-[11px] sm:text-xs">
                     <th className="sticky top-0 z-30 bg-slate-200 px-2 py-2 font-bold tracking-wider whitespace-nowrap border-b-2 border-slate-300">Date</th>
                     <th className="sticky top-0 z-30 bg-slate-200 px-2 py-2 font-bold tracking-wider whitespace-nowrap border-b-2 border-slate-300">Batch ID</th>
                     <th className="sticky top-0 z-30 bg-slate-200 px-2 py-2 font-bold tracking-wider whitespace-nowrap border-b-2 border-slate-300">Product</th>
                     <th className="sticky top-0 z-30 bg-slate-200 px-2 py-2 font-bold tracking-wider whitespace-nowrap border-b-2 border-slate-300">BOM Name</th>
                     <th className="sticky top-0 z-30 bg-slate-200 px-2 py-2 font-bold tracking-wider text-right whitespace-nowrap border-b-2 border-slate-300">{activeTab === 'active' || activeTab === 'closed' ? 'Lot Qty' : 'Lot Qty'}</th>
                     <th className="sticky top-0 z-30 bg-slate-200 px-2 py-2 font-bold tracking-wider text-right whitespace-nowrap border-b-2 border-slate-300">Total Issued</th>
                     <th className="sticky top-0 z-30 bg-slate-200 px-2 py-2 font-bold tracking-wider text-right whitespace-nowrap border-b-2 border-slate-300">Yield/Lot</th>
                     <th className="sticky top-0 z-30 bg-slate-200 px-2 py-2 font-bold tracking-wider text-right whitespace-nowrap border-b-2 border-slate-300">{activeTab === 'active' || activeTab === 'closed' ? 'Total Yield' : 'Exp. Output'}</th>
                     {activeTab === 'completed' && (
                         <th className="sticky top-0 z-30 bg-slate-200 px-2 py-2 text-slate-700 font-bold tracking-wider whitespace-nowrap text-right border-b-2 border-slate-300">This Inward</th>
                     )}
                     <th className="sticky top-0 z-30 bg-slate-200 px-2 py-2 text-slate-700 font-bold tracking-wider whitespace-nowrap text-right border-b-2 border-slate-300">{activeTab === 'completed' ? 'Cumulative Inward' : 'Actual Inward'}</th>
                     <th className="sticky top-0 z-30 bg-slate-200 px-2 py-2 text-slate-700 font-bold tracking-wider text-center border-b-2 border-slate-300">Status</th>
                     {activeTab === 'closed' && (
                         <th className="sticky top-0 z-30 bg-slate-200 px-2 py-2 text-slate-700 font-bold tracking-wider text-left border-b-2 border-slate-300">Remarks</th>
                     )}
                     {activeTab === 'closed' && (
                         <th className="sticky top-0 z-30 bg-slate-200 px-2 py-2 text-slate-700 font-bold tracking-wider text-center border-b-2 border-slate-300">Close Qty</th>
                     )}
                     {activeTab === 'active' && <th className="sticky top-0 z-30 bg-slate-200 px-2 py-2 text-slate-700 font-bold tracking-wider text-center border-b-2 border-slate-300">Action</th>}
                     {activeTab === 'completed' && <th className="sticky top-0 z-30 bg-slate-200 px-2 py-2 text-slate-700 font-bold tracking-wider text-center border-b-2 border-slate-300">Actions</th>}
                 </tr>
             </thead>
                <tbody className="bg-white">
                    {filteredData.length === 0 ? (
                        <tr>
                            <td colSpan={activeTab === 'completed' ? 12 : (activeTab === 'active' || activeTab === 'closed' ? 11 : 10)} className="px-4 py-8 text-center text-slate-500">
                                No {activeTab} batches found.
                            </td>
                        </tr>
                    ) : (
                        filteredData.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage).map(batch => (
                            <tr key={batch._id} className="hover:bg-slate-50 transition-colors border-b border-slate-100">
                                <td className="border-r border-slate-200 px-1 py-1 text-slate-500 whitespace-nowrap text-xs">
                                    <div className="flex items-center gap-2">
                                        {/* <Calendar className="w-3.5 h-3.5" /> */}
                                        {new Date(batch.createdAt).toLocaleString("en-IN", {
                                            day: "2-digit",
                                            month: "short",
                                            year: "numeric",
                                            hour: "2-digit",
                                            minute: "2-digit",
                                            hour12: true,
                                            timeZone: "Asia/Kolkata"
                                        })}
                                    </div>
                                </td>
                                <td className="border-r border-slate-200 whitespace-nowrap px-1 py-1">
                                    <span className="bg-purple-50 text-purple-700 px-2 py-0.5 rounded text-[10px] font-bold border border-purple-100">
                                        BTH-{((batch.productionBatchId || batch._id) || '').toString().slice(-6).toUpperCase()}
                                    </span>
                                </td>
                                <td className="border-r border-slate-200 px-1 py-1 text-slate-900 text-xs overflow-hidden">
                                    <div className="truncate" title={batch.fgName}>{batch.fgName}</div>
                                </td>
                                <td className="border-r border-slate-200 px-1 py-1 text-slate-900 text-xs overflow-hidden">
                                    <div className="truncate" title={(batch.bomName && batch.bomName !== '-') ? batch.bomName : (allBOMs.find(b => b._id === batch.bomId)?.bomName || '-')}>{(batch.bomName && batch.bomName !== '-') ? batch.bomName : (allBOMs.find(b => b._id === batch.bomId)?.bomName || '-')}</div>
                                </td>
                                <td className="border-r border-slate-200 px-1 py-1 text-center text-slate-600 text-xs">
                                    <div className="flex flex-col items-center">
                                        {/* Lot Qty column — for history items uses enriched parent batch quantity */}
                                        <span>{batch.quantity ?? batch.plannedQty}</span>
                                    </div>
                                </td>
                                <td className="border-r border-slate-200 px-1 py-1 text-center text-xs">
                                    {/* Total Issued column:
                                        - Active/Closed batch rows: show net = issuedQty - returnedQty
                                        - Inward History items: show total batch issued (batch.issuedQty) */}
                                    {batch.productionBatchId ? (() => {
                                        // History item — show cumulative batch issued quantity with calculation
                                        const totalIssued  = Number(batch.issuedQty  || 0);
                                        const totalReturned = Number(batch.returnedQty || 0);
                                        const batchNet = totalIssued - totalReturned;
                                        return (
                                            <div className="flex flex-col items-center gap-0.5">
                                                <span className="font-semibold text-slate-800">{batchNet.toFixed(2)}</span>
                                                {totalReturned > 0 && (
                                                    <span className="text-[8px] text-slate-500 whitespace-nowrap">
                                                        {totalIssued.toFixed(2)} - {totalReturned.toFixed(2)} = {batchNet.toFixed(2)}
                                                    </span>
                                                )}
                                            </div>
                                        );
                                    })() : (() => {
                                        // Active / Closed batch — show net issued
                                        const issued  = Number(batch.issuedQty  || 0);
                                        const returned = Number(batch.returnedQty || 0);
                                        const net = issued - returned;
                                        return (
                                            <div className="flex flex-col items-center">
                                                <span className="font-semibold text-slate-800">{net.toFixed(2)}</span>
                                                {returned > 0 && (
                                                    <span className="text-[9px] text-slate-400">
                                                        {issued.toFixed(2)} - {returned.toFixed(2)} ret
                                                    </span>
                                                )}
                                            </div>
                                        );
                                    })()}
                                </td>
                                <td className="border-r border-slate-200 px-1 py-1 text-center text-slate-600 text-xs">
                                     {getYieldInfo(batch).unitYield} <span className="text-[10px] text-slate-400"></span>
                                </td>
                                <td className="border-r border-slate-200 px-1 py-1 text-center text-slate-600 text-xs">
                                     {getYieldInfo(batch, true).displayYield} <span className="text-[10px] text-slate-400">{getYieldInfo(batch).yieldUom}</span>
                                </td>
                                {activeTab === 'completed' && (
                                    <td className="border-r border-slate-200 px-1 py-1 text-right text-xs">
                                        <div className="flex flex-col items-end">
                                            <span className="font-bold text-slate-700">{(batch.actualQty || 0).toFixed(2)}</span>
                                        </div>
                                    </td>
                                )}
                                <td className="border-r border-slate-200 px-1 py-1 text-right text-xs">
                                     {batch.inwardDetails && batch.inwardDetails.length > 0 ? (
                                         <div className="group relative cursor-help inline-block">
                                             <div className="flex flex-col items-end border-b border-dashed border-slate-300 pb-0.5">
                                                 <span className="font-bold text-slate-700">
                                                   {batch.productionBatchId 
                                                     ? getCumulativeInward(batch.productionBatchId, batch).toFixed(2)
                                                     : (batch.actualQty?.toFixed(2) || '-')}
                                                 </span>
                                             </div>
                                             
                                             {/* Tooltip for Variant Breakdown */}
                                             <div className="absolute right-0 top-full mt-1 w-72 bg-amber-50 border border-amber-200 rounded-lg shadow-2xl z-[9999] hidden group-hover:block transition-all text-left overflow-hidden">
                                                 <div className="px-3 py-2 bg-amber-100 border-b border-amber-200">
                                                     <p className="text-xs font-bold text-amber-800">Inward Breakdown</p>
                                                 </div>
                                                 <div className="max-h-64 overflow-y-auto">
                                                     <table className="w-full text-xs">
                                                         <thead>
                                                             <tr className="bg-amber-100/50 text-amber-800 sticky top-0">
                                                                 <th className="px-3 py-1.5 text-left font-semibold">Variant</th>
                                                                 <th className="px-3 py-1.5 text-center font-semibold">Qty</th>
                                                                 <th className="px-3 py-1.5 text-center font-semibold">Size</th>
                                                                 <th className="px-3 py-1.5 text-right font-semibold">Total</th>
                                                             </tr>
                                                         </thead>
                                                         <tbody className="divide-y divide-amber-100">
                                                             {batch.inwardDetails.map((detail, idx) => (
                                                                 <tr key={idx} className="bg-white hover:bg-amber-50">
                                                                     <td className="px-3 py-1.5">
                                                                         <span className="text-slate-800 font-medium truncate block" title={detail.variantName}>{detail.variantName}</span>
                                                                     </td>
                                                                     <td className="px-3 py-1.5 text-center text-slate-600">{detail.variantQty}</td>
                                                                     <td className="px-3 py-1.5 text-center text-slate-600">{detail.packingSize}</td>
                                                                     <td className="px-3 py-1.5 text-right font-semibold text-orange-600">{detail.calculatedQty?.toFixed(2)}</td>
                                                                 </tr>
                                                             ))}
                                                         </tbody>
                                                     </table>
                                                 </div>
                                             </div>
                                             {(() => {
                                                // Variance always = cumulative inward - total batch expected yield
                                                const cumulativeActual = batch.productionBatchId
                                                    ? getCumulativeInward(batch.productionBatchId, batch)
                                                    : parseFloat(batch.actualQty || 0);
                                                const expected = parseFloat(getYieldInfo(batch, true).displayYield);
                                                const diff = cumulativeActual - expected;
                                                const color = diff >= 0 ? 'text-green-600' : 'text-red-600';
                                                return (
                                                    <span className={`text-[10px] block text-right mt-0.5 ${color}`}>
                                                        {diff > 0 ? '+' : ''}{diff.toFixed(2)} Var
                                                    </span>
                                                )
                                             })()}
                                         </div>
                                     ) : ( // Fallback for old data without details
                                         <div className="flex flex-col items-end">
                                            <span className="font-bold text-slate-700">
                                              {batch.productionBatchId 
                                                ? getCumulativeInward(batch.productionBatchId, batch).toFixed(2)
                                                : (batch.actualQty || batch.batchYield || '-')}
                                            </span>
                                            {batch.actualQty && (
                                                (() => {
                                                    // Variance always = cumulative inward - total batch expected yield
                                                    const cumulativeActual = batch.productionBatchId
                                                        ? getCumulativeInward(batch.productionBatchId, batch)
                                                        : parseFloat(batch.actualQty);
                                                    const expected = parseFloat(getYieldInfo(batch, true).displayYield);
                                                    const diff = cumulativeActual - expected;
                                                    const color = diff >= 0 ? 'text-green-600' : 'text-red-600';
                                                    return (
                                                        <span className={`text-[10px] ${color}`}>
                                                            {diff > 0 ? '+' : ''}{diff.toFixed(2)} Var
                                                        </span>
                                                    )
                                                })()
                                            )}
                                        </div>
                                     )}
                                </td>
                                <td className="border-r border-slate-200 px-4 py-1 text-center">
                                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                        (batch.batchStatus || batch.status) === 'Completed' ? 'bg-green-100 text-green-700 border border-green-200' :
                                        (batch.batchStatus || batch.status) === 'Partial' ? 'bg-orange-100 text-orange-700 border border-orange-200' :
                                        (batch.batchStatus || batch.status) === 'Issued' ? 'bg-blue-100 text-blue-700 border border-blue-200' :
                                        (batch.batchStatus || batch.status) === 'Production Closed' ? 'bg-gray-100 text-gray-700 border border-gray-200' :
                                        !(batch.batchStatus || batch.status) ? 'bg-slate-100 text-slate-700 border border-slate-200' :
                                        'bg-blue-100 text-blue-700 border border-blue-200'
                                    }`}>
                                        {batch.batchStatus || batch.status || 'Recorded'}
                                    </span>
                                </td>
                                {activeTab === 'closed' && (
                                    <td className="border-r border-slate-200 px-2 py-1 text-xs text-slate-600" title={batch.productionRemarks}>
                                        <div className="truncate max-w-[150px]">{batch.productionRemarks || '-'}</div>
                                    </td>
                                )}
                                {activeTab === 'closed' && (
                                    <td className="border-r border-slate-200 px-2 py-1 text-center relative">
                                        {(batch.closeBatchQty || 0) > 0 ? (
                                            <div className="group relative inline-block cursor-help">
                                                <div className="flex flex-col items-center">
                                                    <span className="text-xs font-bold text-orange-600">{Number(batch.closeBatchQty).toFixed(2)}</span>
                                                    <span className="text-[9px] text-slate-400">units reverted</span>
                                                </div>
                                                {/* Hover breakdown of ingredients reverted */}
                                                {batch.bomSnapshot && (
                                                    <div className="absolute right-0 top-full mt-1 w-72 bg-white border border-slate-200 rounded-lg shadow-2xl z-[9999] hidden group-hover:block transition-all text-left overflow-hidden">
                                                        <div className="px-3 py-2 bg-orange-50 border-b border-orange-200">
                                                            <p className="text-xs font-bold text-orange-800">Stock Reverted to Inventory</p>
                                                            <p className="text-[10px] text-orange-600 mt-0.5">Close Qty: {Number(batch.closeBatchQty).toFixed(2)} units</p>
                                                        </div>
                                                        <table className="w-full text-xs">
                                                            <thead>
                                                                <tr className="bg-slate-50 text-slate-600">
                                                                    <th className="px-3 py-1.5 text-left font-semibold">Ingredient</th>
                                                                    <th className="px-3 py-1.5 text-right font-semibold">Per Unit</th>
                                                                    <th className="px-3 py-1.5 text-right font-semibold">Reverted</th>
                                                                </tr>
                                                            </thead>
                                                            <tbody className="divide-y divide-slate-100">
                                                                {(batch.bomSnapshot.ingredients || batch.bomSnapshot).map((item, idx) => {
                                                                    const perUnit = item.qty || 0;
                                                                    const total = (perUnit * Number(batch.closeBatchQty)).toFixed(3);
                                                                    const rmName = item.rmId?.name || item.name || 'Unknown';
                                                                    return (
                                                                        <tr key={idx} className="hover:bg-slate-50">
                                                                            <td className="px-3 py-1.5 text-slate-700 font-medium">{rmName}</td>
                                                                            <td className="px-3 py-1.5 text-right text-slate-500">{perUnit} {item.uom || ''}</td>
                                                                            <td className="px-3 py-1.5 text-right font-bold text-orange-600">{total}</td>
                                                                        </tr>
                                                                    );
                                                                })}
                                                            </tbody>
                                                        </table>
                                                    </div>
                                                )}
                                            </div>
                                        ) : (
                                            <span className="text-[10px] text-slate-400">—</span>
                                        )}
                                    </td>
                                )}
                                {activeTab === 'active' && (
                                    <td className="border-r border-slate-200 px-4 py-1 text-center">
                                        <div className="flex items-center justify-center gap-2">
                                            <button 
                                                onClick={() => openCloseModal(batch)}
                                                className="bg-brand-red hover:bg-red-700 text-white px-3 py-1 rounded text-[10px] font-bold shadow-sm transition-all active:scale-95"
                                            >
                                                Inward
                                            </button>
                                            <button 
                                                onClick={() => {
                                                    setBatchToClose(batch);
                                                    setIsCloseModalOpen(true);
                                                }}
                                                className="bg-slate-600 hover:bg-slate-700 text-white px-3 py-1 rounded text-[10px] font-bold shadow-sm transition-all active:scale-95"
                                            >
                                                Close
                                            </button>
                                        </div>
                                    </td>
                                )}
                                {activeTab === 'completed' && (
                                    <td className="px-4 py-1 text-center">
                                        <div className="flex items-center justify-center gap-1">
                                            {batch.productionBatchId && (<>
                                            <button
                                                onClick={() => handleOpenEditInward(batch)}
                                                className="p-1.5 text-blue-500 hover:text-blue-700 hover:bg-blue-50 rounded transition-all"
                                                title="Edit Inward"
                                            >
                                                <Pencil className="w-3.5 h-3.5" />
                                            </button>
                                            <button
                                                onClick={() => handleDeleteInward(batch)}
                                                className="p-1.5 text-red-400 hover:text-red-600 hover:bg-red-50 rounded transition-all"
                                                title="Delete Inward"
                                            >
                                                <Trash2 className="w-3.5 h-3.5" />
                                            </button>
                                            </>)}
                                        </div>
                                    </td>
                                )}
                            </tr>
                        ))
                    )}

                </tbody>
             </table>
          </div>
              {/* Pagination */}
              <Pagination
                currentPage={currentPage}
                totalPages={Math.ceil(filteredData.length / itemsPerPage)}
                onPageChange={setCurrentPage}
                totalItems={filteredData.length}
                itemsPerPage={itemsPerPage}
              />
      </div>

      {/* Inward / Close Modal (Triggered by 'Inward' button) */}
      {isModalOpen && selectedBatch && (
           <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
           <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm" onClick={() => setIsModalOpen(false)}></div>
           <div className="relative w-full max-w-2xl bg-white rounded-xl shadow-none overflow-hidden animate-[scale_0.2s_ease-out] flex flex-col max-h-[90vh]">
                <div className="bg-slate-50 px-6 py-4 border-b border-slate-100 flex items-center justify-between flex-none">
                    <div>
                        <h3 className="text-lg font-bold text-slate-900">Close Production Batch</h3>
                        <p className="text-xs text-slate-500 mt-0.5">Receive stock for {selectedBatch.fgName}</p>
                    </div>
                    <button onClick={() => setIsModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                        <X className="w-5 h-5" />
                    </button>
                </div>
                
                <form onSubmit={handleInwardSubmit} className="flex flex-col flex-1 overflow-hidden">
                    <div className="p-6 space-y-4 overflow-y-auto custom-scrollbar flex-1">
                    
                    {/* Conditionally Rendered Summary Block */}
                    {isAdmin ? (
                        <div className="space-y-4">
                            <div className="bg-blue-50 p-3 rounded-lg border border-blue-100 text-sm grid grid-cols-2 sm:grid-cols-4 gap-3">
                                <div className="col-span-1">
                                    <span className="block text-slate-500 text-xs">Batch ID</span>
                                    <span className="font-bold text-slate-700">BTH-{(selectedBatch._id).slice(-6).toUpperCase()}</span>
                                </div>
                                 <div className="col-span-1">
                                    <span className="block text-slate-500 text-xs text-right">Lot Qty</span>
                                    <span className="font-bold text-slate-700 block text-right">{selectedBatch.quantity}</span>
                                </div>
                                <div className="col-span-1">
                                    <span className="block text-slate-600 font-semibold text-xs text-center">Total Issued</span>
                                    <span className="font-bold text-slate-700 text-sm block text-center">
                                        {selectedBatch.issuedQty || 0}
                                    </span>
                                </div>
                                <div className="col-span-1">
                                    <span className="block text-slate-600 font-semibold text-xs text-right">Total Returned</span>
                                    <span className="font-bold text-slate-700 text-sm block text-right">
                                        {selectedBatch.returnedQty || 0}
                                    </span>
                                </div>
                            </div>
                            <div className="bg-blue-50 p-3 rounded-lg border border-blue-100 text-sm grid grid-cols-1 sm:grid-cols-3 gap-3">
                                <div className="col-span-1">
                                    <span className="block text-slate-600 font-bold text-xs uppercase tracking-tight">Net Issued:</span>
                                    <span className="font-bold text-slate-900 text-sm">
                                        {(selectedBatch.issuedQty || 0) - (selectedBatch.returnedQty || 0)} 
                                        <span className="text-[10px] text-slate-400 font-normal ml-1">
                                            ({selectedBatch.issuedQty || 0} - {selectedBatch.returnedQty || 0})
                                        </span>
                                    </span>
                                </div>
                                <div className="col-span-1">
                                    <span className="block text-slate-600 font-semibold text-xs">Total Inward</span>
                                    <span className="font-bold text-green-700 text-sm text-center">
                                        {selectedBatch.actualQty || 0} {getYieldInfo(selectedBatch).yieldUom}
                                    </span>
                                </div>
                                {/* <div className="col-span-1">
                                    <span className="block text-slate-600 font-semibold text-xs text-center">Remaining</span>
                                    <span className="font-bold text-orange-700 text-sm block text-center">
                                        {Math.max(0, ((selectedBatch.quantity || 0) - (selectedBatch.returnedQty || 0)) - (selectedBatch.actualQty || 0))}
                                        <span className="text-[10px] text-slate-400 font-normal block">
                                            (Net Issued - Inwarded)
                                        </span>
                                    </span>
                                </div> */}
                                {/* <div className="col-span-1">
                                    <span className="block text-slate-600 font-semibold text-xs text-center">Remaining Yield</span>
                                    <span className="font-bold text-orange-700 text-sm block text-center">
                                        {(() => {
                                            const totalExpected = parseFloat(getYieldInfo(selectedBatch, true).displayYield);
                                            const alreadyInwarded = selectedBatch.actualQty || 0;
                                            const remainingYield = Math.max(0, totalExpected - alreadyInwarded);
                                            return remainingYield.toFixed(2);
                                        })()}
                                        <span className="text-[10px] text-slate-400 font-normal block">
                                            (Expected - Actual)
                                        </span>
                                    </span>
                                </div> */}
                                <div className="col-span-1">
                                    <span className="block text-slate-600 font-semibold text-xs text-right">BOM Name</span>
                                    <span className="font-bold text-slate-700 text-sm block text-right">
                                         {(selectedBatch.bomName && selectedBatch.bomName !== '-') ? selectedBatch.bomName : (allBOMs.find(b => b._id === selectedBatch.bomId)?.bomName || '-')}
                                    </span>
                                </div>
                            </div>
                            <div className="bg-blue-50 p-3 rounded-lg border border-blue-100 text-sm grid grid-cols-2 gap-4">
                                <div className="col-span-1">
                                    <span className="block text-slate-600 font-semibold text-xs">Expected Yield:</span>
                                    <span className="font-bold text-brand-red text-sm">
                                        {getYieldInfo(selectedBatch, true).displayYield} {getYieldInfo(selectedBatch, true).yieldUom}
                                    </span>
                                </div>
                                <div className="col-span-1 text-right">
                                    <span className="block text-slate-600 font-semibold text-xs">Remaining Yield:</span>
                                    <span className="font-bold text-orange-700 text-sm">
                                        {(() => {
                                            const totalExpected = parseFloat(getYieldInfo(selectedBatch, true).displayYield);
                                            const alreadyInwarded = selectedBatch.actualQty || 0;
                                            const remainingYield = Math.max(0, totalExpected - alreadyInwarded);
                                            return `${remainingYield.toFixed(2)} ${getYieldInfo(selectedBatch, true).yieldUom}`;
                                        })()}
                                    </span>
                                </div>
                            </div>
                        </div>
                    ) : (
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-blue-50 border border-blue-100 rounded-lg p-3 text-xs mb-2">
                            <div>
                                <span className="block text-slate-500">Batch ID</span>
                                <span className="font-bold text-base text-slate-800">BTH-{(selectedBatch._id).slice(-6).toUpperCase()}</span>
                            </div>
                            <div className="text-right">
                                <span className="block text-slate-500 text-center">BOM Name</span>
                                <span className="font-bold text-base text-slate-800 text-center truncate block max-w-[130px] ml-auto">
                                    {(selectedBatch.bomName && selectedBatch.bomName !== '-') ? selectedBatch.bomName : (allBOMs.find(b => b._id === selectedBatch.bomId)?.bomName || '-')}
                                </span>
                            </div>
                            <div>
                                <span className="block text-slate-500 text-center">Expected Yield Qty</span>
                                <span className="font-bold text-base block text-slate-800 text-center">{getYieldInfo(selectedBatch, true).displayYield} <span className="text-[10px] text-slate-400 text-center">{getYieldInfo(selectedBatch).yieldUom}</span></span>
                            </div>
                            <div className="text-right">
                                <span className="block text-slate-500">Total Actual Quantity</span>
                                <span className="font-bold text-base text-green-700">{Number(selectedBatch.actualQty || 0).toFixed(2)}</span>
                            </div>
                            <div className="col-span-4 grid grid-cols-2 gap-3 border-t border-blue-200 pt-2 mt-1">
                                <div>
                                    <span className="block text-slate-500 font-semibold">Expected Yield</span>
                                    <span className="font-bold text-base text-slate-800">
                                        {getYieldInfo(selectedBatch, true).displayYield} {getYieldInfo(selectedBatch, true).yieldUom}
                                    </span>
                                </div>
                                <div className="text-right">
                                    <span className="block text-slate-500 font-semibold">Remaining Yield</span>
                                    <span className="font-bold text-base text-orange-700">
                                        {(() => {
                                            const totalExpected = parseFloat(getYieldInfo(selectedBatch, true).displayYield);
                                            const alreadyInwarded = selectedBatch.actualQty || 0;
                                            const remainingYield = Math.max(0, totalExpected - alreadyInwarded);
                                            return `${remainingYield.toFixed(2)} ${getYieldInfo(selectedBatch, true).yieldUom}`;
                                        })()}
                                    </span>
                                </div>
                            </div>
                        </div>
                    )}

                    <div>
                        <label className="block text-sm font-semibold text-slate-700 mb-2">
                             Actual Quantity Received (Variants)
                        </label>
                        {variants.length > 0 ? (
                            <div className="space-y-3 bg-slate-50 p-3 rounded-lg border border-slate-100">
                                {variants.map((variant, idx) => (
                                    <div key={idx} className="flex items-center justify-between gap-3">
                                        <div className="w-1/3">
                                            <span className="block text-xs font-semibold text-slate-700 truncate" title={variant.name}>{variant.name}</span>
                                            {variant.packingSize && (
                                                <span className="text-[10px] text-slate-500">{variant.packingSize} {variant.unit}</span>
                                            )}
                                        </div>
                                        <div className="relative flex-1">
                                            <input 
                                                type="number"
                                                min="0"
                                                step="any"
                                                value={variant.qty}
                                                onChange={(e) => handleVariantChange(idx, e.target.value)}
                                                className="w-full pl-3 pr-10 py-1.5 text-sm border border-slate-200 rounded focus:outline-none focus:border-brand-red focus:ring-1 focus:ring-brand-red"
                                                placeholder="0"
                                            />
                                            <div className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 text-xs font-medium pointer-events-none uppercase">
                                               Unit
                                            </div>
                                        </div>
                                         {/* Calculation Display */}
                                        <div className="w-24 text-right">
                                            {(() => {
                                                const qty = Number(variant.qty) || 0;
                                                let pSize = parseFloat(variant.packingSize);
                                                if (isNaN(pSize) || pSize <= 0) pSize = parseFloat(variant.unit);
                                                const multiplier = !isNaN(pSize) && pSize > 0 ? pSize : 1;
                                                const subTotal = qty * multiplier;
                                                
                                                return (
                                                    <div className="flex flex-col">
                                                        <span className="text-xs font-bold text-slate-700">
                                                            = {subTotal.toFixed(2)} {getYieldInfo(selectedBatch).yieldUom}
                                                        </span>
                                                        <span className="text-[9px] text-slate-400">
                                                            {qty} x {multiplier}
                                                        </span>
                                                    </div>
                                                );
                                            })()}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        ) : (
                             <div className="text-xs text-slate-500 italic p-2 border border-dashed border-slate-200 rounded">
                                 No variants defined for this product.
                             </div>
                        )}
                        
                        <div className="flex justify-between items-center mt-3 px-1 border-t border-slate-200 pt-2">
                            <span className="text-sm font-bold text-slate-700">Total Actual Quantity:</span>
                            <span className="text-lg font-bold text-green-700">
                                {actualQty.toFixed(2)} <span className="text-xs text-slate-500 font-normal">{getYieldInfo(selectedBatch).yieldUom}</span>
                            </span>
                        </div>
                    </div>

                    {/* Performance / Variance Section */}
                    {actualQty > 0 && (
                        <div className={`p-3 rounded-lg border flex justify-between items-center ${
                            (() => {
                                const totalExpected = parseFloat(getYieldInfo(selectedBatch, true).displayYield);
                                const alreadyInwarded = selectedBatch.actualQty || 0;
                                const remainingExpected = Math.max(0, totalExpected - alreadyInwarded);
                                return (actualQty - remainingExpected) >= 0;
                            })()
                            ? 'bg-green-50 border-green-200 text-green-800' 
                            : 'bg-red-50 border-red-200 text-red-800'
                        }`}>
                            <div className="flex flex-col">
                                <span className="text-xs font-semibold">Production Variance</span>
                                <span className="text-[10px] opacity-75">Actual vs Remaining Expected</span>
                            </div>
                            <div className="text-right">
                                <span className="text-lg font-bold">
                                    {(() => {
                                        const totalExpected = parseFloat(getYieldInfo(selectedBatch, true).displayYield);
                                        const alreadyInwarded = selectedBatch.actualQty || 0;
                                        const remainingExpected = Math.max(0, totalExpected - alreadyInwarded);
                                        return (actualQty - remainingExpected).toFixed(2);
                                    })()}
                                </span>
                                <span className="text-xs ml-1 font-medium">{getYieldInfo(selectedBatch, true).yieldUom}</span>
                            </div>
                        </div>
                    )}

                    {/* Remarks Section */}
                    <div>
                        <label className="block text-xs font-semibold text-slate-500 mb-1">
                             Remarks / Loss Reason
                        </label>
                        <textarea
                            rows="2"
                            value={remarks}
                            onChange={(e) => setRemarks(e.target.value)}
                            className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-brand-red focus:ring-1 focus:ring-brand-red transition-all placeholder:text-slate-400"
                            placeholder="Enter any notes about this production batch (optional)..."
                        ></textarea>
                    </div>

                    </div>
                    <div className="p-4 border-t border-slate-100 bg-slate-50 flex-none flex gap-3">
                        <button 
                            type="button" 
                            onClick={() => setIsModalOpen(false)}
                            disabled={isSubmittingInward}
                            className="flex-1 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-100 rounded-lg border border-transparent transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                            Cancel
                        </button>
                        <button 
                            type="submit"
                            disabled={isSubmittingInward}
                            className="flex-1 py-2.5 text-sm font-bold text-white bg-green-600 hover:bg-green-700 rounded-lg shadow-lg shadow-green-900/10 transition-all active:scale-95 disabled:opacity-70 disabled:cursor-not-allowed disabled:active:scale-100 flex items-center justify-center gap-2"
                        >
                            {isSubmittingInward ? (
                              <>
                                <svg className="animate-spin h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                                </svg>
                                Saving...
                              </>
                            ) : (
                              "Confirm Inward"
                            )}
                        </button>
                    </div>
                </form>
           </div>
          </div>
      )}

      {/* Close Batch Confirmation Modal (Triggered by 'Close' button) */}
      {isCloseModalOpen && batchToClose && (
           <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
           <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm" onClick={() => setIsCloseModalOpen(false)}></div>
           <div className="relative w-full max-w-lg bg-white rounded-xl shadow-xl overflow-hidden animate-[scale_0.2s_ease-out] flex flex-col max-h-[90vh]">
                <div className="bg-slate-50 px-6 py-4 border-b border-slate-100 flex items-center justify-between flex-none">
                    <div>
                        <h3 className="text-lg font-bold text-slate-900">Close Batch</h3>
                        <p className="text-xs text-slate-500 mt-0.5">BTH-{(batchToClose._id).slice(-6).toUpperCase()} &middot; {batchToClose.fgName}</p>
                    </div>
                    <button onClick={() => setIsCloseModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                        <X className="w-5 h-5" />
                    </button>
                </div>
                
                <form onSubmit={handleCloseSubmit} className="flex flex-col flex-1 overflow-hidden">
                    <div className="p-6 space-y-4 overflow-y-auto flex-1">
                        
                        {/* Summary Stats */}
                        {isAdmin ? (
                            <div className="grid grid-cols-2 gap-3 bg-blue-50 border border-blue-100 rounded-lg p-3 text-xs">
                                <div>
                                    <span className="block text-slate-500">Lot Qty</span>
                                    <span className="font-bold text-lg text-slate-800">{Number(batchToClose.quantity || 0).toFixed(2)}</span>
                                </div>
                                <div className="text-right">
                                    <span className="block text-slate-500">Expected Yield</span>
                                    <span className="font-bold text-lg text-slate-800">{getYieldInfo(batchToClose, true).displayYield} <span className="text-[10px] text-slate-400">{getYieldInfo(batchToClose).yieldUom}</span></span>
                                </div>
                                <div>
                                    <span className="block text-slate-500">Total Actual Inward</span>
                                    <span className="font-bold text-lg text-green-700">{Number(batchToClose.actualQty || 0).toFixed(2)}</span>
                                </div>
                                <div className="text-right">
                                    <span className="block text-slate-500">Total Batch Issued</span>
                                    <span className="font-bold text-lg text-blue-700">{Number(batchToClose.issuedQty || 0).toFixed(2)}</span>
                                </div>
                                <div className="col-span-2 flex justify-between items-center border-t border-blue-200 pt-2 mt-1">
                                    <span className="block text-slate-500 font-semibold">Remaining Yield</span>
                                    <span className="font-bold text-base text-orange-700">
                                        {(() => {
                                            const totalExpected = parseFloat(getYieldInfo(batchToClose, true).displayYield);
                                            const alreadyInwarded = batchToClose.actualQty || 0;
                                            const remainingYield = Math.max(0, totalExpected - alreadyInwarded);
                                            return `${remainingYield.toFixed(2)} ${getYieldInfo(batchToClose, true).yieldUom}`;
                                        })()}
                                    </span>
                                </div>
                            </div>
                        ) : (
                            <div className="grid grid-cols-2 gap-3 bg-blue-50 border border-blue-100 rounded-lg p-3 text-xs">
                                <div>
                                    <span className="block text-slate-500">Batch ID</span>
                                    <span className="font-bold text-base text-slate-800">BTH-{(batchToClose._id).slice(-6).toUpperCase()}</span>
                                </div>
                                <div className="text-right">
                                    <span className="block text-slate-500">BOM Name</span>
                                    <span className="font-bold text-base text-slate-800 truncate block max-w-[130px] ml-auto">
                                        {(batchToClose.bomName && batchToClose.bomName !== '-') ? batchToClose.bomName : (allBOMs.find(b => b._id === batchToClose.bomId)?.bomName || '-')}
                                    </span>
                                </div>
                                <div>
                                    <span className="block text-slate-500">Expected Yield Qty</span>
                                    <span className="font-bold text-base text-slate-800">{getYieldInfo(batchToClose, true).displayYield} <span className="text-[10px] text-slate-400">{getYieldInfo(batchToClose).yieldUom}</span></span>
                                </div>
                                <div className="text-right">
                                    <span className="block text-slate-500">Total Actual Quantity</span>
                                    <span className="font-bold text-base text-green-700">{Number(batchToClose.actualQty || 0).toFixed(2)}</span>
                                </div>
                                <div className="col-span-2 flex justify-between items-center border-t border-blue-200 pt-2 mt-1">
                                    <span className="block text-slate-500 font-semibold">Remaining Yield</span>
                                    <span className="font-bold text-base text-orange-700">
                                        {(() => {
                                            const totalExpected = parseFloat(getYieldInfo(batchToClose, true).displayYield);
                                            const alreadyInwarded = batchToClose.actualQty || 0;
                                            const remainingExpected = Math.max(0, totalExpected - alreadyInwarded);
                                            return `${remainingExpected.toFixed(2)} ${getYieldInfo(batchToClose, true).yieldUom}`;
                                        })()}
                                    </span>
                                </div>
                            </div>
                        )}

                        {/* Close Batch Qty Input */}
                        <div>
                            <label className="block text-sm font-semibold text-slate-700 mb-1">
                                Close Batch Quantity <span className="text-xs text-slate-400 font-normal">(Qty to revert from Allocated to Stock)</span>
                            </label>
                            <input
                                type="number"
                                min="0"
                                step="any"
                                value={closeBatchQty}
                                onChange={(e) => setCloseBatchQty(e.target.value)}
                                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-brand-red focus:ring-1 focus:ring-brand-red"
                                placeholder={`Max: ${Number((batchToClose.quantity || 0) - (batchToClose.issuedQty || 0)).toFixed(2)}`}
                            />
                            {Number(closeBatchQty) > ((batchToClose.quantity || 0) - (batchToClose.issuedQty || 0)) && (
                                <p className="text-[10px] text-red-500 mt-1">Warning: Exceeds un-issued quantity ({((batchToClose.quantity || 0) - (batchToClose.issuedQty || 0)).toFixed(2)})</p>
                            )}
                        </div>

                        {/* Ingredient Breakdown */}
                        {Number(closeBatchQty) > 0 && batchToClose.bomSnapshot && (
                            <div>
                                <label className="block text-xs font-semibold text-slate-500 mb-2">Raw Material Stock to Revert</label>
                                <div className="bg-slate-50 border border-slate-100 rounded-lg overflow-hidden">
                                    <table className="w-full text-xs">
                                        <thead>
                                            <tr className="bg-slate-100 text-slate-600">
                                                <th className="px-3 py-1.5 text-left font-semibold">Ingredient</th>
                                                <th className="px-3 py-1.5 text-right font-semibold">Per Unit</th>
                                                <th className="px-3 py-1.5 text-right font-semibold">Total Revert</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-100">
                                            {(batchToClose.bomSnapshot.ingredients || batchToClose.bomSnapshot).map((item, idx) => {
                                                const perUnit = item.qty || 0;
                                                const totalRevert = perUnit * Number(closeBatchQty);
                                                const rmName = item.rmId?.name || item.name || 'Unknown';
                                                return (
                                                    <tr key={idx} className="bg-white hover:bg-slate-50">
                                                        <td className="px-3 py-1.5 text-slate-700 font-medium">{rmName}</td>
                                                        <td className="px-3 py-1.5 text-right text-slate-500">{perUnit} {item.uom || ''}</td>
                                                        <td className="px-3 py-1.5 text-right font-bold text-orange-600">{totalRevert.toFixed(3)}</td>
                                                    </tr>
                                                );
                                            })}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        )}

                        {/* Remarks */}
                        <div>
                            <label className="block text-xs font-semibold text-slate-500 mb-1">
                                 Closing Remarks (Required)
                            </label>
                            <textarea
                                rows="2"
                                value={closeRemarks}
                                onChange={(e) => setCloseRemarks(e.target.value)}
                                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-brand-red focus:ring-1 focus:ring-brand-red transition-all placeholder:text-slate-400"
                                placeholder="Reason for closing..."
                                required
                            ></textarea>
                        </div>

                        <p className="text-[10px] text-red-500 bg-red-50 border border-red-100 p-2 rounded">
                            This will remove the batch from the active list, prevent further inwards, and revert the specified allocated stock back to available inventory.
                        </p>
                    </div>

                    <div className="p-4 border-t border-slate-100 bg-slate-50 flex-none flex gap-3">
                        <button 
                            type="button" 
                            onClick={() => setIsCloseModalOpen(false)}
                            disabled={isSubmittingClose}
                            className="flex-1 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-100 rounded-lg border border-transparent transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                            Cancel
                        </button>
                        <button 
                            type="submit"
                            disabled={isSubmittingClose}
                            className="flex-1 py-2 text-sm font-bold text-white bg-red-600 hover:bg-red-700 rounded-lg shadow-lg shadow-red-900/10 transition-all active:scale-95 disabled:opacity-70 disabled:cursor-not-allowed disabled:active:scale-100 flex items-center justify-center gap-2"
                        >
                            {isSubmittingClose ? (
                              <>
                                <svg className="animate-spin h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                                </svg>
                                Closing...
                              </>
                            ) : (
                              "Confirm Close"
                            )}
                        </button>
                    </div>
                </form>
            </div>
          </div>
      )}

      {/* Edit Inward History Modal */}
      {isEditInwardOpen && editingInward && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm" onClick={() => setIsEditInwardOpen(false)} />
          <div className="relative w-full max-w-2xl bg-white rounded-xl shadow-xl overflow-hidden flex flex-col max-h-[90vh]">
            <div className="bg-slate-50 px-6 py-4 border-b border-slate-100 flex items-center justify-between flex-none">
              <div>
                <h3 className="text-base font-bold text-slate-900">Edit Inward Record</h3>
                <p className="text-xs text-slate-500 mt-0.5">Update inward quantities for <span className="font-semibold">{editingInward.fgName}</span></p>
              </div>
              <button onClick={() => setIsEditInwardOpen(false)} className="text-slate-400 hover:text-slate-600"><X className="w-5 h-5" /></button>
            </div>

            <form onSubmit={handleEditInwardSubmit} className="flex flex-col flex-1 overflow-hidden">
              <div className="p-6 space-y-4 overflow-y-auto flex-1">
                {/* Summary info */}
                <div className="bg-blue-50 border border-blue-100 rounded-lg p-3 text-xs grid grid-cols-2 gap-3">
                  <div>
                    <span className="block text-slate-500">Batch ID</span>
                    <span className="font-bold text-slate-700">BTH-{(editingInward.productionBatchId || editingInward._id).toString().slice(-6).toUpperCase()}</span>
                  </div>
                  <div className="text-right">
                    <span className="block text-slate-500">Current Actual Qty</span>
                    <span className="font-bold text-slate-700">{Number(editingInward.actualQty).toFixed(2)}</span>
                  </div>
                  <div>
                    <span className="block text-slate-500">Date</span>
                    <span className="font-bold text-slate-700">{editingInward.date}</span>
                  </div>
                  <div className="text-right">
                    <span className="block text-slate-500">Net Issued</span>
                    <span className="font-bold text-slate-700">{editingInward.plannedQty}</span>
                  </div>
                </div>

                {/* Variant qty inputs */}
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-2">Variant Quantities</label>
                  <div className="space-y-3 bg-slate-50 p-3 rounded-lg border border-slate-100">
                    {editVariants.map((v, idx) => {
                      const qty = Number(v.qty) || 0;
                      let pSize = parseFloat(v.packingSize);
                      if (isNaN(pSize) || pSize <= 0) pSize = parseFloat(v.unit);
                      const multiplier = !isNaN(pSize) && pSize > 0 ? pSize : 1;
                      const sub = qty * multiplier;
                      return (
                        <div key={idx} className="flex items-center gap-3">
                          <div className="w-1/3">
                            <span className="block text-xs font-semibold text-slate-700 truncate">{v.name}</span>
                            {v.packingSize && <span className="text-[10px] text-slate-500">{v.packingSize} {v.unit}</span>}
                          </div>
                          <div className="relative flex-1">
                            <input
                              type="number" min="0" step="any"
                              value={v.qty}
                              onChange={(e) => setEditVariants(prev => prev.map((ev, i) => i === idx ? { ...ev, qty: e.target.value } : ev))}
                              className="w-full pl-3 pr-10 py-1.5 text-sm border border-slate-200 rounded focus:outline-none focus:border-brand-red focus:ring-1 focus:ring-brand-red"
                              placeholder="0"
                            />
                            <div className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 text-xs font-medium pointer-events-none uppercase">Unit</div>
                          </div>
                          <div className="w-24 text-right">
                            <span className="text-xs font-bold text-slate-700">= {sub.toFixed(2)}</span>
                            <span className="block text-[9px] text-slate-400">{qty} × {multiplier}</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                  <div className="flex justify-between items-center mt-3 px-1 border-t border-slate-200 pt-2">
                    <span className="text-sm font-bold text-slate-700">New Total Actual Qty:</span>
                    <span className="text-lg font-bold text-green-700">{editActualQty.toFixed(2)}</span>
                  </div>
                </div>

                {/* Remarks */}
                <div>
                  <label className="block text-xs font-semibold text-slate-500 mb-1">Remarks</label>
                  <textarea rows="2" value={editRemarks} onChange={(e) => setEditRemarks(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-brand-red focus:ring-1 focus:ring-brand-red"
                    placeholder="Update remarks (optional)..."
                  />
                </div>
              </div>

              <div className="p-4 border-t border-slate-100 bg-slate-50 flex-none flex gap-3">
                <button type="button" onClick={() => setIsEditInwardOpen(false)}
                  disabled={isSubmittingEdit}
                  className="flex-1 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-100 rounded-lg border border-transparent transition-all disabled:opacity-50 disabled:cursor-not-allowed">
                  Cancel
                </button>
                <button type="submit"
                  disabled={isSubmittingEdit}
                  className="flex-1 py-2.5 text-sm font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-lg shadow-lg shadow-blue-900/10 transition-all active:scale-95 disabled:opacity-70 disabled:cursor-not-allowed disabled:active:scale-100 flex items-center justify-center gap-2">
                  {isSubmittingEdit ? (
                    <>
                      <svg className="animate-spin h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                      </svg>
                      Saving...
                    </>
                  ) : (
                    "Save Changes"
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirm Modal */}
      <AlertModal
        isOpen={confirmDialog.open}
        onClose={() => setConfirmDialog(prev => ({ ...prev, open: false }))}
        title={confirmDialog.title}
        message={confirmDialog.message}
        type="error"
        confirmText="Yes, Delete"
        onConfirm={confirmDialog.onConfirm}
      />

      {/* Export Process Modal */}
      {isExportModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm" onClick={() => setIsExportModalOpen(false)}></div>
          <div className="relative w-full max-w-sm bg-white rounded-xl shadow-xl p-6 animate-[scale_0.2s_ease-out]">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-lg font-bold text-slate-900">Export Production Data</h3>
              <button onClick={() => setIsExportModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>
            
            <p className="text-xs text-slate-500 mb-4">
              Select a date range to export {activeTab.replace('active', 'Active Batches').replace('completed', 'Inward History').replace('closed', 'Closed Batches')} data. Leave empty to export all.
            </p>

            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Start Date</label>
                <input
                  type="date"
                  value={exportDateRange.startDate}
                  onChange={(e) => setExportDateRange({ ...exportDateRange, startDate: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-brand-red focus:ring-1 focus:ring-brand-red"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">End Date</label>
                <input
                  type="date"
                  value={exportDateRange.endDate}
                  onChange={(e) => setExportDateRange({ ...exportDateRange, endDate: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-brand-red focus:ring-1 focus:ring-brand-red"
                />
              </div>
              <div className="pt-2 flex justify-end gap-2">
                 <button 
                  onClick={() => setIsExportModalOpen(false)}
                  className="px-4 py-2 text-sm font-semibold text-slate-600 bg-slate-100 rounded-lg hover:bg-slate-200"
                 >
                   Cancel
                 </button>
                 <button 
                  onClick={confirmExport}
                  className="px-4 py-2 text-sm font-semibold text-white bg-green-600 rounded-lg shadow-lg shadow-green-900/20 hover:bg-green-700 active:scale-95 transition-all"
                 >
                   Export CSV
                 </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
