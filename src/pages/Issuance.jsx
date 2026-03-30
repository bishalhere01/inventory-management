import { useState, useEffect } from "react";  
import { useStore } from "../store";
import {
  Plus,
  Search,
  X,
  Trash2,
  ChevronRight,
  User,
  AlertTriangle,
  Download,
  Calendar,
} from "lucide-react";
import Pagination from "../components/Pagination";
import AlertModal from "../components/AlertModal";

export default function Issuance() {
  const {
    issuanceData,
    setIssuanceData,
    setInwardData,
    rawMaterials,
    setRawMaterials,
    stockData,
    setStockData,
    addIssuance,
    getRMName,
    productionData,
    setProductionData,
    issueBatch,
    deleteTransaction,
    getAuthHeaders,
    getAuthHeadersWithWorkspace,
    currentWorkspace,
    API_URL,
    addDamagedWithRetry,
    damagedData,
    setDamagedData,

    addReturn,
    currentUser,
  } = useStore();

  const [allBOMs, setAllBOMs] = useState([]);
  const [categories, setCategories] = useState([]);


  const fetchIssuanceData = async () => {
    if (!currentWorkspace) return;
    try {
      const headers = getAuthHeadersWithWorkspace();
      
      // Single optimized API call instead of 4 separate calls
      const res = await fetch(`${API_URL}/inventory/issuance-page-data`, { headers });
      
      if (res.ok) {
        const data = await res.json();
        
        // Update all state variables from the single response
        const rawMats = data.rawMaterials || [];

        // Build a fast RM-id → category map so every issuance row gets a category
        const rmCategoryMap = {};
        rawMats.forEach(rm => {
          rmCategoryMap[String(rm._id)] = rm.category || '';
        });

        const issuanceTxns = (data.transactions.issuance || []).map(t => {
          // Resolve itemId whether it is a populated object or a plain string ID
          const rmId = String(t.itemId?._id || t.itemId || '');
          return {
            ...t,
            // Priority: transaction-level category → FG category (for batch issues) → RM category → lookup map
            category: t.category || t.productionBatchId?.fgId?.category || t.itemId?.category || rmCategoryMap[rmId] || ''
          };
        });

        setInwardData(data.transactions.inward || []);
        setIssuanceData(issuanceTxns);
        setDamagedData(data.transactions.damaged || []);
        setRawMaterials(rawMats);
        setStockData(data.stockMap || {});
        setProductionData(data.productionBatches || []);
        setAllBOMs(data.boms || []);
      }
    } catch (e) {
      console.error('Error fetching issuance data:', e);
    }
  };

  useEffect(() => {
    if (currentWorkspace) {
      fetchIssuanceData();
      fetchCategories();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentWorkspace]);

  const fetchCategories = async () => {
    try {
      const headers = getAuthHeaders();
      const res = await fetch(`${API_URL}/categories`, { headers });
      if (res.ok) {
        const data = await res.json();
        setCategories(data);
      }
    } catch (err) {
      console.error('Error fetching categories:', err);
    }
  };
  const [activeTab, setActiveTab] = useState("itemwise"); // 'itemwise' or 'batch'

  const [confirmDialog, setConfirmDialog] = useState({
    open: false,
    title: "",
    message: "",
    type: "confirm",
    confirmText: "OK",
    onConfirm: () => {},
  });

  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 20;



  // Itemwise Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  // Date Range State
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  useEffect(() => {
    setCurrentPage(1);
  }, [activeTab, searchTerm, startDate, endDate]);
  const [formData, setFormData] = useState({
    personName: "",
    category: "",
    purpose: "",
    items: [{ itemId: "", quantity: "" }],
  });

  // Batch Issue Modal State
  const [isBatchModalOpen, setIsBatchModalOpen] = useState(false);
  const [selectedBatch, setSelectedBatch] = useState(null);
  const [batchIssueQty, setBatchIssueQty] = useState("");

  // Batch Filter State
  const [batchSearchTerm, setBatchSearchTerm] = useState("");

  // Submit loading states
  const [isSubmittingIssue, setIsSubmittingIssue] = useState(false);
  const [isSubmittingBatchIssue, setIsSubmittingBatchIssue] = useState(false);
  const [isSubmittingDamaged, setIsSubmittingDamaged] = useState(false);

  // Damaged Item Modal State
  const [isDamagedModalOpen, setIsDamagedModalOpen] = useState(false);
  const [damagedForm, setDamagedForm] = useState({
    itemId: "",
    quantity: "",
    reason: "",
  });

  // Return Modal States
  const [isReturnModalOpen, setIsReturnModalOpen] = useState(false);
  const [returnForm, setReturnForm] = useState({
      itemId: "",
      itemName: "",
      originalQty: 0,
      quantity: "",
      reason: "",
      transactionId: null, // If returning against a specific transaction
      type: 'ITEMWISE'
  });

  const [isBatchReturnModalOpen, setIsBatchReturnModalOpen] = useState(false);
  const [batchReturnForm, setBatchReturnForm] = useState({
      batchId: "",
      fgName: "",
      items: [] // { itemId, itemName, issuedQty, returnQty }
  });

  // Export Modal State
  const [isExportModalOpen, setIsExportModalOpen] = useState(false);
  const [exportDateRange, setExportDateRange] = useState({
    startDate: "",
    endDate: "",
  });

  // ... Itemwise handlers ...
  const handleAddItem = () => {
    setFormData({
      ...formData,
      items: [...formData.items, { itemId: "", quantity: "" }],
    });
  };

  const handleRemoveItem = (index) => {
    const newItems = formData.items.filter((_, i) => i !== index);
    setFormData({ ...formData, items: newItems });
  };

  const handleItemChange = (index, field, value) => {
    const newItems = [...formData.items];
    newItems[index][field] = value;
    setFormData({ ...formData, items: newItems });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSubmittingIssue) return;
    const d = new Date();
    const today = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

    setIsSubmittingIssue(true);
    try {
      let success = true;
      for (const item of formData.items) {
        if (item.itemId && item.quantity) {
          const result = await addIssuance({
            date: today,
            personName: formData.personName,
            category: formData.category,
            purpose: formData.purpose,
            itemId: item.itemId,
            quantity: item.quantity,
          });
          if (!result) success = false;
        }
      }

      if (success) {
        await fetchIssuanceData();
      }

      setIsModalOpen(false);
      setFormData({ personName: "", category: "", purpose: "", items: [{ itemId: "", quantity: "" }] });
    } finally {
      setIsSubmittingIssue(false);
    }
  };

  const handleDelete = (itemId) => {
    setConfirmDialog({
      open: true,
      title: "Confirm Delete",
      message: "Are you sure you want to delete this issuance? This will return stock to inventory.",
      type: "confirm",
      confirmText: "Delete",
      onConfirm: async () => {
        setConfirmDialog((prev) => ({ ...prev, open: false }));
        try {
          await deleteTransaction(itemId);
          await fetchIssuanceData();
        } catch (err) {
          console.error("Failed to delete issuance:", err);
        }
      }
    });
  };

  // ... Batch handlers ...
  const openBatchModal = (batch) => {
    setSelectedBatch(batch);
    setBatchIssueQty(batch.quantity - (batch.issuedQty || 0) + (batch.returnedQty || 0));
    setIsBatchModalOpen(true);
  };

  const handleBatchSubmit = async (e) => {
    e.preventDefault();
    if (!selectedBatch || !batchIssueQty || isSubmittingBatchIssue) return;

    const currentIssued = selectedBatch.issuedQty || 0;
    const planned = selectedBatch.quantity || 0;
    const returned = selectedBatch.returnedQty || 0;
    const toIssue = Number(batchIssueQty);

    // Calculate pending: Planned - Issued + Returned
    const pendingQty = planned - currentIssued + returned;

    if (toIssue > pendingQty) {
      setConfirmDialog({
        open: true,
        title: "Cannot Issue",
        message: `Cannot issue more than pending quantity. Remaining: ${pendingQty}`,
        type: "error",
        confirmText: "OK",
        onConfirm: () => setConfirmDialog((prev) => ({ ...prev, open: false }))
      });
      return;
    }

    setIsSubmittingBatchIssue(true);
    try {
      const result = await issueBatch(
        selectedBatch._id || selectedBatch.id,
        batchIssueQty,
        selectedBatch._id
      );
      if (result) {
        await fetchIssuanceData();
      }
      setIsBatchModalOpen(false);
      setSelectedBatch(null);
      setBatchIssueQty("");
    } finally {
      setIsSubmittingBatchIssue(false);
    }
  };

  const handleDamagedSubmit = async (e) => {
    e.preventDefault();
    if (!damagedForm.itemId || !damagedForm.quantity || isSubmittingDamaged) return;

    setIsSubmittingDamaged(true);
    try {
      const result = await addDamagedWithRetry({
        itemId: damagedForm.itemId,
        quantity: damagedForm.quantity,
        issuedTo: damagedForm.reason || "Damaged",
      });

      if (result) {
        await fetchIssuanceData();
      }
      setIsDamagedModalOpen(false);
      setDamagedForm({ itemId: "", quantity: "", reason: "" });
    } finally {
      setIsSubmittingDamaged(false);
    }
  };

  // --- Return Handlers ---

  // 1. Itemwise Return Handler
  const openReturnModal = (item) => {
      setReturnForm({
          itemId: item.itemId._id || item.itemId, // Ensure we pass the ID string, not the populated object
          itemName: getRMName(item.itemId._id || item.itemId),
          originalQty: item.quantity,
          quantity: "",
          reason: "",
          transactionId: item._id, // Linking to original transaction if needed
          type: 'ITEMWISE',
          sourceIssuedTo: item.issuedTo,
          productionBatchId: item.productionBatchId?._id || item.productionBatchId || null // Capture batch ID
      });
      setIsReturnModalOpen(true);
  };

  const handleReturnSubmit = async (e) => {
      e.preventDefault();
      if(!returnForm.quantity) return;
      
      if(Number(returnForm.quantity) > Number(returnForm.originalQty)) {
          setConfirmDialog({
            open: true,
            title: "Invalid Return Quantity",
            message: `Cannot return more than issued (${returnForm.originalQty}).`,
            type: "error",
            confirmText: "OK",
            onConfirm: () => setConfirmDialog((prev) => ({ ...prev, open: false }))
          });
          return;
      }

      const res = await addReturn({
          type: 'RETURN',
          itemId: returnForm.itemId,
          quantity: Number(returnForm.quantity),
          reason: returnForm.reason || "Manual Return",
          source: 'ITEMWISE_RETURN',
          issuedTo: returnForm.sourceIssuedTo, // Keep the context
          productionBatchId: returnForm.productionBatchId // Pass the batch ID if it exists
      });

      if(res) {
          await fetchIssuanceData();
          setIsReturnModalOpen(false);
      }
  };

  const [successModal, setSuccessModal] = useState({ isOpen: false, message: "" });

  // 2. Batch Return Handler
  const openBatchReturnModal = (batch) => {
      // returnableBatchUnits = issuedQty - inwardedBatchQty - returnedQty
      // inwardedBatchQty is provided by the backend (issuance-page-data)
      const inwardedBatchQty = batch.inwardedBatchQty || 0;
      const returnableBatchUnits = Math.max(0,
          (batch.issuedQty || 0) - inwardedBatchQty - (batch.returnedQty || 0)
      );

      const batchIdShort = (batch._id || '').toString().slice(-6);

      // Handle both old (array) and new (object with ingredients) bomSnapshot structure
      const bomSnapshotData = Array.isArray(batch.bomSnapshot)
          ? batch.bomSnapshot
          : (batch.bomSnapshot?.ingredients || []);

      const items = bomSnapshotData.map(bomItem => {
          // Extract the raw material ID safely (can be object or plain string)
          const bomRmId = String(bomItem.rmId?._id || bomItem.rmId);

          // originalQty = BOM qty per batch-unit * RETURNABLE batch-units only
          // (not total issued — only the un-inwarded portion)
          const originalQty = (bomItem.qty || 0) * returnableBatchUnits;

          // Already returned for this ingredient in this batch (from transaction history)
          const alreadyReturned = issuanceData
              .filter(t => {
                  const tItemId = String(t.itemId?._id || t.itemId);
                  return t.type === "RETURN" &&
                         tItemId === bomRmId &&
                         (
                           (t.productionBatchId && String(t.productionBatchId._id || t.productionBatchId) === String(batch._id)) ||
                           (t.issuedTo || '').toLowerCase().includes(`batch #${(batch._id || '').toString().slice(-6)}`) ||
                           (t.issuedTo || '').includes(batchIdShort)
                         );
              })
              .reduce((sum, t) => sum + (Number(t.quantity) || 0), 0);

          const remainingQty = Math.max(0, originalQty - alreadyReturned);

          return {
             itemId: bomItem.rmId,
             itemName: getRMName(bomItem.rmId),
             bomQty: bomItem.qty || 0,
             originalQty: originalQty,
             alreadyReturned: alreadyReturned,
             remainingQty: remainingQty,
             returnQty: 0
          };
      });

      setBatchReturnForm({
          batchId: batch._id,
          fgName: batch.fgName,
          plannedQty: batch.quantity,
          issuedQty: batch.issuedQty || 0,
          returnedQty: batch.returnedQty || 0,
          actualQty: batch.actualQty || 0,
          inwardedBatchQty: inwardedBatchQty,
          returnableBatchUnits: returnableBatchUnits,
          items: items,
          batchReturnQty: ''
      });
      setIsBatchReturnModalOpen(true);
  };

  const handleBatchReturnQtyChange = (val) => {
      const qty = Number(val);
      setBatchReturnForm(prev => {
          const newItems = prev.items.map(item => {
               // Use BOM qty (per unit) directly as the ratio
               const ratio = item.bomQty || 0;
               
                // Proposed return = ratio * batchReturnQty
                const proposed = ratio * qty;
                
                // Calculate Net Issued for this specific item (Issued - Returned)
                // We use originalQty (Total Issued for this item) - alreadyReturned
                // This gives us the ceiling of what can be returned.
                const netIssuedItemQty = Math.max(0, (item.originalQty || 0) - (item.alreadyReturned || 0));

                // Determine Return Cap:
                // We cannot return more than what is Net Issued.
                const returnCap = netIssuedItemQty;
               
               // Cap at remainingQty? 
               // If remainingQty is 0 (because issuedQty was 0), user can't return.
               // BUT if user insists on returning, maybe we should trust the calculated value?
               // If we uncap it, we risk negative stock.
               // Let's cap it but if remainingQty is 0, let's assume they might know better if transaction history is broken?
               // No, safer to stick to remainingQty cap. If they want to return, they must ISSUE first!
               // However, if the issue data is lost (NaN), then remainingQty is 0.
               // Let's rely on calculation if remainingQty is 0 but we have BOM qty? 
               // No, that enables ghost returns.
               
               // FIX: If we assume the backend NaN issue is fixed, issuedQty will be correct for NEW batches.
               // For OLD batches, it might still be 0.
               // But we can't let them return what they don't have.
               return {
                   ...item,
                    returnQty: Math.min(proposed, returnCap).toFixed(3)
                    // Cap at Net Issued (remainingQty is essentially Net Issued based on previous calc)
               };
          });

          return { ...prev, batchReturnQty: val, items: newItems };
      });
  };

  const handleBatchReturnSubmit = async (e) => {
      e.preventDefault();
      
      // Update Batch Return Qty in Backend
      if (batchReturnForm.batchReturnQty && Number(batchReturnForm.batchReturnQty) > 0) {
           try {
              await fetch(`${API_URL}/production/batch-return-qty`, {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json', ...getAuthHeadersWithWorkspace() },
                  body: JSON.stringify({ batchId: batchReturnForm.batchId, quantity: batchReturnForm.batchReturnQty })
              });
           } catch (err) {
               console.error("Failed to update batch return qty", err);
           }
      }

      let success = true;
      for(const item of batchReturnForm.items) {
           if(item.returnQty > 0) {
               if(Number(item.returnQty) > Number(item.remainingQty)) {
                    setConfirmDialog({
                      open: true,
                      title: "Invalid Return Quantity",
                      message: `Cannot return more than returnable quantity (${item.remainingQty.toFixed(2)}) for ${item.itemName}`,
                      type: "error",
                      confirmText: "OK",
                      onConfirm: () => setConfirmDialog((prev) => ({ ...prev, open: false }))
                    });
                    return;
               }
               const res = await addReturn({
                  type: 'RETURN',
                  itemId: item.itemId,
                  quantity: Number(item.returnQty),
                  reason: `Batch Return: ${batchReturnForm.fgName}`,
                  source: 'BATCH_RETURN',
                  productionBatchId: batchReturnForm.batchId
              });
              if(!res) success = false;
           }
      }
      
      if(success) {
          await fetchIssuanceData();
          setIsBatchReturnModalOpen(false);
          setSuccessModal({ isOpen: true, message: "Batch return processed successfully!" });
          setTimeout(() => setSuccessModal({ isOpen: false, message: "" }), 3000);
      }
  };

  // Pending = batches that still need issuance (not fully issued, not completed)
  // 'Issued' = fully issued (nothing left to issue) so exclude from this list too
  const pendingBatches = productionData.filter((b) => b.status !== "Completed" && b.status !== "Issued");

  // Helper to format created at
  const formatDateTime = (dateStr) => {
    if (!dateStr) return "-";
    return new Date(dateStr).toLocaleString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const filteredIssuanceData = issuanceData.filter(
    (d) => {
      const matchesSearch = getRMName(d.itemId).toLowerCase().includes(searchTerm.toLowerCase()) ||
      (d.issuedTo &&
        d.issuedTo.toLowerCase().includes(searchTerm.toLowerCase())) ||
      (d.materialIssueId &&
        d.materialIssueId.toLowerCase().includes(searchTerm.toLowerCase())) ||
      (d.type === 'RETURN' && 'return'.includes(searchTerm.toLowerCase()));
      
      let matchesDate = true;
      if (startDate || endDate) {
        const itemDate = new Date(d.createdAt).setHours(0, 0, 0, 0);
        if (startDate) {
           matchesDate = matchesDate && itemDate >= new Date(startDate).setHours(0, 0, 0, 0);
        }
        if (endDate) {
           matchesDate = matchesDate && itemDate <= new Date(endDate).setHours(0, 0, 0, 0);
        }
      }
      return matchesSearch && matchesDate;
    }
  );

  const filteredDamagedData = damagedData.filter(
    (d) => {
      const matchesSearch = getRMName(d.itemId).toLowerCase().includes(searchTerm.toLowerCase()) ||
      (d.issuedTo &&
        d.issuedTo.toLowerCase().includes(searchTerm.toLowerCase()));

      let matchesDate = true;
      if (startDate || endDate) {
         const itemDate = new Date(d.createdAt).setHours(0, 0, 0, 0);
         if (startDate) {
            matchesDate = matchesDate && itemDate >= new Date(startDate).setHours(0, 0, 0, 0);
         }
         if (endDate) {
            matchesDate = matchesDate && itemDate <= new Date(endDate).setHours(0, 0, 0, 0);
         }
      }
      return matchesSearch && matchesDate;
    }
  );

  const filteredPendingBatches = pendingBatches.filter(b => {
      let matchesDate = true;
      if (startDate || endDate) {
         const batchDate = new Date(b.date).setHours(0, 0, 0, 0); // Assuming b.date is parsable
         if (startDate) {
            matchesDate = matchesDate && batchDate >= new Date(startDate).setHours(0, 0, 0, 0);
         }
         if (endDate) {
            matchesDate = matchesDate && batchDate <= new Date(endDate).setHours(0, 0, 0, 0);
         }
      }

      // Search Filter
      const term = batchSearchTerm.toLowerCase();
      const batchIdShort = `BTH-${(b._id || '').toString().slice(-6).toUpperCase()}`;
      const matchesSearch = !term || (
          (batchIdShort && batchIdShort.toLowerCase().includes(term)) ||
          (b.fgName && b.fgName.toLowerCase().includes(term)) || 
          (b.status && b.status.toLowerCase().includes(term))
      );

      return matchesDate && matchesSearch;
  });

  const filteredFullyIssuedBatches = productionData
    .filter((b) => (b.issuedQty || 0) >= b.quantity)
    .filter(b => {
      let matchesDate = true;
      if (startDate || endDate) {
         const batchDate = new Date(b.date).setHours(0, 0, 0, 0);
         if (startDate) {
            matchesDate = matchesDate && batchDate >= new Date(startDate).setHours(0, 0, 0, 0);
         }
         if (endDate) {
            matchesDate = matchesDate && batchDate <= new Date(endDate).setHours(0, 0, 0, 0);
         }
      }

      const term = batchSearchTerm.toLowerCase();
      const batchIdShort = `BTH-${(b._id || '').toString().slice(-6).toUpperCase()}`;
      const matchesSearch = !term || (
          (batchIdShort && batchIdShort.toLowerCase().includes(term)) ||
          (b.fgName && b.fgName.toLowerCase().includes(term)) || 
          (b.status && b.status.toLowerCase().includes(term))
      );

      return matchesDate && matchesSearch;
  });


  // Export Handler - Opens Modal
  const handleExport = () => {
    setExportDateRange({ startDate: "", endDate: "" });
    setIsExportModalOpen(true);
  };

  // Confirm Export - Generates CSV based on active tab & date range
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

    if (activeTab === "itemwise") {
       // Filter from FULL issuanceData, not filteredIssuanceData
       const sourceData = issuanceData.filter(d => isWithinRange(d.createdAt));

       headers = ["Issue ID", "Type", "Date", "Time", "FG Name / Person Name", "Category", "Purpose", "Item Name", "Quantity", "UOM", "Created By"];
       data = sourceData.map(d => {
         // Determine what to show in FG Name / Person Name column
         let nameValue = "-";
         if (d.personName) {
           nameValue = d.personName;
         } else if (d.issuedTo && d.issuedTo.includes("Batch #")) {
           nameValue = d.issuedTo.match(/\(([^)]+)\)/)?.[1] || "-";
         }
         
         return [
           d.materialIssueId || "-",
           d.type || "ISSUANCE",
           new Date(d.createdAt).toLocaleDateString("en-IN"),
           d.createdAt ? new Date(d.createdAt).toLocaleTimeString("en-IN") : "-",
           nameValue,
           d.category || "-",
           d.purpose || "-",
           getRMName(d.itemId),
           d.type === 'RETURN' ? `+${Number(d.quantity).toFixed(2)}` : `-${Number(d.quantity).toFixed(2)}`,
           d.itemId?.issuanceUom || "kg",
           d.createdBy?.name || "System"
         ];
       });
       filename = `Issuance_Report_${new Date().toISOString().split('T')[0]}.csv`;

    } else if (activeTab === "batch") {
       // Filter from pendingBatches
       const sourceData = pendingBatches.filter(b => isWithinRange(b.date || b.createdAt));

       headers = ["Batch ID", "Date", "Product", "BOM Name", "Lot Qty", "Issued Qty", "Returned Qty", "Pending Qty", "Status"];
       data = sourceData.map(b => {
         let bomName = b.bomName || 'No BOM';
         if (!b.bomName && b.bomId) {
            const foundBOM = allBOMs.find(bom => bom._id === b.bomId);
            if (foundBOM) bomName = foundBOM.bomName;
         }
         return [
           `BTH-${(b._id || '').toString().slice(-6).toUpperCase()}`,
           b.date || "-",
           b.fgName || "-",
           bomName,
           Number(b.quantity).toFixed(2),
           Number(b.issuedQty || 0).toFixed(2),
           Number(b.returnedQty || 0).toFixed(2),
           Number(b.quantity - (b.issuedQty || 0) + (b.returnedQty || 0)).toFixed(2),
           b.status
         ];
       });
       filename = `Pending_Batches_Report_${new Date().toISOString().split('T')[0]}.csv`;

    } else if (activeTab === "completed_batches") {
        // Filter from productionData where status is Completed
        const sourceData = productionData.filter(b => 
            (b.status === "Completed" || (b.issuedQty || 0) >= b.quantity) && // Covering logic for "Completed Batches" tab
            isWithinRange(b.date || b.createdAt)
        );

        headers = ["Batch ID", "Date", "Product", "BOM Name", "Lot Qty", "Issued Qty", "Returned Qty", "Status"];
        data = sourceData.map(b => {
            let bomName = b.bomName || 'No BOM';
            if (!b.bomName && b.bomId) {
               const foundBOM = allBOMs.find(bom => bom._id === b.bomId);
               if (foundBOM) bomName = foundBOM.bomName;
            }
            return [
              `BTH-${(b._id || '').toString().slice(-6).toUpperCase()}`,
              b.date || "-",
              b.fgName || "-",
              bomName,
              Number(b.quantity).toFixed(2),
              Number(b.issuedQty || 0).toFixed(2),
              Number(b.returnedQty || 0).toFixed(2),
              b.status
            ];
          });
          filename = `Completed_Batches_Report_${new Date().toISOString().split('T')[0]}.csv`;

    } else if (activeTab === "damaged") {
       // Filter from damagedData
       const sourceData = damagedData.filter(d => isWithinRange(d.createdAt));

       headers = ["Date", "Time", "Item Name", "Quantity", "Reason", "Reported By"];
       data = sourceData.map(d => [
         new Date(d.createdAt).toLocaleDateString("en-IN"),
         d.createdAt ? new Date(d.createdAt).toLocaleTimeString("en-IN") : "-",
         getRMName(d.itemId),
         Number(d.quantity).toFixed(2),
         d.issuedTo || "-", 
         d.createdBy?.name || "System"
       ]);
       filename = `Damaged_Stock_Report_${new Date().toISOString().split('T')[0]}.csv`;
    }

    if (data.length === 0) {
        setConfirmDialog({
          open: true,
          title: "No Data Found",
          message: "No data found for the selected date range.",
          type: "warning",
          confirmText: "OK",
          onConfirm: () => setConfirmDialog((prev) => ({ ...prev, open: false }))
        });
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

  return (
    <div className="text-gray-900 bg-gray-50">
      <AlertModal
        isOpen={confirmDialog.open}
        type={confirmDialog.type || "confirm"}
        title={confirmDialog.title}
        message={confirmDialog.message}
        confirmText={confirmDialog.confirmText || "OK"}
        cancelText="Cancel"
        onClose={() => setConfirmDialog((prev) => ({ ...prev, open: false }))}
        onConfirm={confirmDialog.onConfirm}
      />
      {/* Header & Tabs */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-1">
        <div>
          <h1 className="text-lg font-semibold text-gray-900">Issuance Register</h1>
          <p className="text-gray-600 text-xs">
            Track stock issued to kitchen/production
          </p>
        </div>
      </div>
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between">
      <div className="bg-slate-100 p-1 rounded-xl flex flex-nowrap overflow-x-auto no-scrollbar gap-1 mb-2 w-full sm:w-fit border border-slate-200">
        <button
          onClick={() => setActiveTab("itemwise")}
          className={`px-4 py-1.5 text-sm font-semibold rounded-lg transition-all whitespace-nowrap ${activeTab === "itemwise" ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-700"}`}
        >
          Itemwise Issue
        </button>
        <button
          onClick={() => setActiveTab("batch")}
          className={`px-4 py-1.5 text-sm font-semibold rounded-lg transition-all whitespace-nowrap ${activeTab === "batch" ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-700"}`}
        >
          Batch Issue
        </button>
        <button
          onClick={() => setActiveTab("completed_batches")}
          className={`px-4 py-1.5 text-sm font-semibold rounded-lg transition-all whitespace-nowrap ${activeTab === "completed_batches" ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-700"}`}
        >
          Completed Batches
        </button>
        <button
          onClick={() => setActiveTab("damaged")}
          className={`px-4 py-1.5 text-sm font-semibold rounded-lg transition-all whitespace-nowrap ${activeTab === "damaged" ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-700"}`}
        >
          Damaged Log
        </button>
      </div>

      {/* Toolbar for Date & CSV */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 mb-2 bg-white p-1 rounded-xl shadow-sm border border-slate-100 overflow-hidden">
         <div className="flex items-center gap-1.5 w-full sm:w-auto min-w-0">
            <span className="text-xs font-semibold text-slate-600 shrink-0">From:</span>
            <input 
               type="date"
               value={startDate}
               onChange={(e) => setStartDate(e.target.value)}
               className="min-w-0 w-full sm:w-auto px-1.5 sm:px-3 py-1 text-xs font-semibold bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-brand-red focus:ring-1 focus:ring-brand-red transition-all text-slate-900 cursor-pointer"
            />
            <span className="text-xs font-semibold text-slate-600 shrink-0">To:</span>
            <input 
               type="date"
               value={endDate}
               onChange={(e) => setEndDate(e.target.value)}
               className="min-w-0 w-full sm:w-auto px-1.5 sm:px-3 py-1 text-xs font-semibold bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-brand-red focus:ring-1 focus:ring-brand-red transition-all text-slate-900 cursor-pointer"
            />
         </div>
          <button onClick={handleExport} className="inline-flex items-center justify-center w-full sm:w-auto gap-2 px-4 py-1 bg-green-600 text-white text-sm font-semibold rounded-lg hover:bg-green-700 transition-all shadow-lg shadow-green-900/20 active:scale-95 shrink-0">
             <Download className="w-4 h-4" />
             Export CSV
          </button>
      </div>
      </div>

      {/* Content Area */}
      {activeTab === "itemwise" ? (
        <div className="bg-white rounded-xl shadow-xs border border-slate-200 overflow-hidden">
          <div className="p-1 border-b border-slate-100 flex flex-col md:flex-row gap-2 sm:gap-4 items-center justify-between bg-gray-50">
            <div className="flex gap-2 w-full md:w-auto">
              <div className="relative w-full md:w-80 group">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 group-focus-within:text-brand-red transition-colors" />
                <input
                  type="text"
                  placeholder="Search item or person..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full pl-10 pr-4 py-1 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-brand-red focus:ring-1 focus:ring-brand-red transition-all placeholder:text-slate-400"
                />
              </div>
              <button
                onClick={() => {
                  setSearchTerm('');
                  setStartDate('');
                  setEndDate('');
                }}
                disabled={!searchTerm && !startDate && !endDate}
                className={`px-3 py-1 text-sm font-semibold rounded-lg border transition-colors flex items-center justify-center ${
                  searchTerm || startDate || endDate
                    ? "text-slate-500 hover:text-slate-700 bg-slate-200 hover:bg-slate-200 border-slate-200 cursor-pointer" 
                    : "text-slate-800 bg-slate-300 border-slate-100 cursor-not-allowed"
                }`}
              >
                Reset
              </button>
            </div>
            {/* <div className="flex items-center gap-3 w-full md:w-auto">
              <span className="text-xs text-slate-500">
                <span className="font-semibold text-slate-700">
                  {filteredIssuanceData.length}
                </span>{" "}
                Records
              </span>
            </div> */}
            <button
              onClick={() => setIsDamagedModalOpen(true)}
              className="inline-flex items-center w-full md:w-auto justify-center gap-2 bg-orange-100 hover:bg-orange-200 text-orange-700 px-5 py-1 rounded-lg text-sm font-semibold transition-all active:scale-95"
            >
              <AlertTriangle className="w-4 h-4" />
              Report Damaged
            </button>
            <button
              onClick={() => setIsModalOpen(true)}
              className="inline-flex items-center w-full md:w-auto justify-center gap-2 bg-brand-red hover:bg-red-700 text-white px-5 py-1 rounded-lg text-sm font-semibold shadow-lg shadow-red-900/20 transition-all active:scale-95"
            >
              <Plus className="w-4 h-4" />
              Issue Material
            </button>
          </div>

            <div className="overflow-x-auto max-h-[calc(100vh-250px)] overflow-y-auto custom-scrollbar border-b border-slate-200">
            <table className="w-full table-auto text-left border-collapse">
              <thead className="sticky top-0 z-10 shadow-sm">
                <tr className="text-gray-700 text-xs">
                  <th className="bg-gray-200 px-2 sm:px-4 py-2 min-w-20 whitespace-nowrap sticky top-0 bg-gray-50 z-20">Date & Time</th>
                  <th className="bg-gray-200 px-2 sm:px-4 py-2 min-w-16 whitespace-nowrap sticky top-0 bg-gray-50 z-20">Ref ID</th>
                  <th className="bg-gray-200 px-2 sm:px-4 py-2 min-w-16 whitespace-nowrap sticky top-0 bg-gray-50 z-20">Type</th>
                  <th className="bg-gray-200 px-2 sm:px-4 py-2 min-w-16 whitespace-nowrap sticky top-0 bg-gray-50 z-20">Batch ID</th>
                  <th className="bg-gray-200 px-2 sm:px-4 py-2 min-w-16 whitespace-nowrap sticky top-0 bg-gray-50 z-20">FG Name / Person Name</th>
                  <th className="bg-gray-200 px-2 sm:px-4 py-2 min-w-16 whitespace-nowrap sticky top-0 bg-gray-50 z-20">Category</th>
                  <th className="bg-gray-200 px-2 sm:px-4 py-2 min-w-16 whitespace-nowrap sticky top-0 bg-gray-50 z-20">Purpose</th>
                  <th className="bg-gray-200 px-2 sm:px-4 py-2 min-w-16 whitespace-nowrap sticky top-0 bg-gray-50 z-20">BOM Name</th>
                  <th className="bg-gray-200 px-2 sm:px-4 py-2 min-w-16 whitespace-nowrap sticky top-0 bg-gray-50 z-20">Item Name</th>
                  <th className="bg-gray-200 px-2 sm:px-4 py-2 w-24 text-center whitespace-nowrap sticky top-0 bg-gray-50 z-20">
                    Quantity
                  </th>
                  <th className="bg-gray-200 px-2 sm:px-4 py-2 min-w-16 text-center whitespace-nowrap sticky top-0 bg-gray-50 z-20">
                    Created By
                  </th>
                  <th className="bg-gray-200 px-2 sm:px-4 py-2 w-20 text-center whitespace-nowrap sticky top-0 bg-gray-50 z-20">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody>
                {filteredIssuanceData.length === 0 ? (
                  <tr>
                    <td
                      colSpan="12"
                      className="px-4 py-10 text-center text-slate-500"
                    >
                      <div className="flex flex-col items-center justify-center gap-2">
                        <div className="w-12 h-12 rounded-full bg-slate-50 flex items-center justify-center mb-2">
                          <Search className="w-6 h-6 text-slate-300" />
                        </div>
                        <p className="text-xs sm:text-sm">
                          No issuance records found.
                        </p>
                      </div>
                    </td>
                  </tr>
                ) : (
                  filteredIssuanceData.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage).map((item) => (
                    <tr
                      key={item._id}
                      className="group hover:bg-slate-50 transition-colors duration-200 border-b border-slate-200"
                    >
                      <td className=" border-r border-slate-200 px-1 sm:px-1 py-1 text-xs text-slate-600 whitespace-nowrap">
                        {formatDateTime(item.createdAt)}
                      </td>
                      <td className=" border-r border-slate-200 px-1 sm:px-1 py-1">
                        <span className="inline-flex px-2 py-0.5 text-[10px] rounded text-gray-700 whitespace-nowrap">
                          {item.materialIssueId || "-"}
                        </span>
                      </td>
                      <td className=" border-r border-slate-200 px-1 sm:px-1 py-1">
                         {item.type === 'RETURN' ? (
                            <span className="inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold bg-green-100 text-green-700 border border-green-200">
                                RETURN
                            </span>
                        ) : (
                            <span className="inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold bg-orange-100 text-orange-700 border border-orange-200">
                                ISSUE
                            </span>
                        )}
                      </td>
                      <td className=" border-r border-slate-200 px-1 sm:px-1 py-1">
                        {item.issuedTo && item.issuedTo.includes("Batch #") ? (
                            <span className="inline-flex px-2 py-0.5 text-[10px] font-bold rounded bg-purple-100 text-purple-800 whitespace-nowrap w-fit">
                              BTH-{item.issuedTo.match(/Batch #(\w+)/)?.[1]?.slice(-6).toUpperCase() || ""}
                            </span>
                        ) : (
                          <span className="text-xs sm:text-sm text-slate-800 truncate">
                            -
                          </span>
                        )}
                      </td>
                      <td className=" border-r border-slate-200 px-1 sm:px-1 py-1 text-xs sm:text-xs text-center text-slate-800 truncate">
                         {item.personName ? (
                            item.personName
                         ) : item.issuedTo && item.issuedTo.includes("Batch #") ? (
                            item.issuedTo.match(/\(([^)]+)\)/)?.[1] || "-"
                         ) : (
                            item.issuedTo || "-"
                         )}
                      </td>
                      <td className=" border-r border-slate-200 px-1 sm:px-1 py-1 text-xs sm:text-xs text-center text-slate-800 truncate">
                         {item.category || "-"}
                      </td>
                      <td className=" border-r border-slate-200 px-1 sm:px-1 py-1 text-xs sm:text-xs text-center text-slate-800 truncate">
                         {item.purpose || "-"}
                      </td>
                      <td className=" border-r border-slate-200 px-1 sm:px-1 py-1 text-xs sm:text-xs text-slate-800 truncate">
                         {item.productionBatchId?.bomName || "-"}
                      </td>
                      <td className=" border-r border-slate-200 px-1 sm:px-1 py-1 text-xs sm:text-xs text-slate-900 truncate">
                        {getRMName(item.itemId)}
                      </td>
                      <td className=" border-r border-slate-200 px-1 whitespace-nowrap sm:px-1 py-1 text-xs text-orange-600 text-center">{item.type === 'RETURN' ? '+' : '-'}{Number(item.quantity || 0).toFixed(2)} {item.itemId?.issuanceUom || "kg"}
                      </td>
                      <td className=" border-r border-slate-200 px-1 sm:px-1 py-1 text-xs text-slate-600 text-center">
                         <div className="flex items-center justify-center gap-1">
                            <User className="w-3 h-3 text-slate-400 shrink-0" />
                            <span className="truncate">
                                {item.createdBy?.name || "System"}
                            </span>
                         </div>
                      </td>
                      <td className=" border-r border-slate-200 px-1 sm:px-1 py-1 text-center">
                        <div className="flex items-center justify-center gap-1 transition-opacity">
                          {item.type !== 'RETURN' && (
                              <button
                                onClick={() => openReturnModal(item)}
                                className="p-1 px-2 text-xs bg-white hover:bg-red-300 text-red-600 rounded-lg border border-red-600"
                                title="Return Material"
                            >
                                Return
                            </button>
                          )}
                          {currentUser.role !== 'qr-scan' && (
                            <button
                                onClick={() => handleDelete(item._id || item.id)}
                                className="p-1.5 text-slate-700 hover:text-red-600 hover:bg-red-100 rounded-lg transition-all"
                                title="Delete Entry"
                            >
                                <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          <Pagination 
            currentPage={currentPage}
            totalPages={Math.ceil(filteredIssuanceData.length / itemsPerPage)}
            onPageChange={setCurrentPage}
            itemsPerPage={itemsPerPage}
            totalItems={filteredIssuanceData.length}
        />
        </div>
      ) : activeTab === "batch" ? (
        <div className="bg-white rounded-xl shadow-xs border border-slate-100 overflow-hidden">
          <div className="p-1 border-b border-slate-100 bg-slate-50 flex flex-col md:flex-row items-center justify-between gap-4">
             <div className="flex flex-col sm:flex-row gap-2 w-full md:w-auto">
                <div className="flex items-center gap-2">
                    <h3 className="text-lg font-bold text-slate-800">
                    Pending Production Batches
                    </h3>
                    <span className="text-xs text-slate-500 bg-white border border-slate-200 px-2 py-0.5 rounded-full">
                    {filteredPendingBatches.length} Active
                    </span>
                 </div>
             </div>
             
             <div className="flex gap-2 w-full md:w-auto">
              <div className="relative w-full md:w-80 group">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 group-focus-within:text-brand-red transition-colors" />
                <input
                  type="text"
                  placeholder="Search batch, product..."
                  value={batchSearchTerm}
                  onChange={(e) => setBatchSearchTerm(e.target.value)}
                  className="w-full pl-10 pr-4 py-1 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-brand-red focus:ring-1 focus:ring-brand-red transition-all placeholder:text-slate-400"
                />
              </div>
              <button
                onClick={() => setBatchSearchTerm('')}
                disabled={!batchSearchTerm}
                className={`px-3 py-1 text-sm font-semibold rounded-lg border transition-colors flex items-center justify-center ${
                  batchSearchTerm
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
                  <th className="bg-gray-200 px-2 sm:px-4 py-2 min-w-[80px] whitespace-nowrap sticky top-0 bg-gray-50 z-20">Date & Time</th>
                  <th className="bg-gray-200 px-2 sm:px-4 py-2 min-w-[100px] whitespace-nowrap sticky top-0 bg-gray-50 z-20">Batch ID</th>
                  <th className="bg-gray-200 px-2 sm:px-4 py-2 min-w-[130px] whitespace-nowrap sticky top-0 bg-gray-50 z-20">
                    Batch Product
                  </th>
                  <th className="bg-gray-200 px-2 sm:px-4 py-2 min-w-[120px] whitespace-nowrap sticky top-0 bg-gray-50 z-20">
                    BOM Name
                  </th>
                  <th className="bg-gray-200 px-2 sm:px-4 py-2 min-w-[100px] whitespace-nowrap sticky top-0 bg-gray-50 z-20">
                    Created By
                  </th>
                  <th className="bg-gray-200 px-2 sm:px-4 py-2 w-16 text-right whitespace-nowrap sticky top-0 bg-gray-50 z-20">Planned</th>
                  <th className="bg-gray-200 px-2 sm:px-4 py-2 w-16 text-right whitespace-nowrap sticky top-0 bg-gray-50 z-20">Issued</th>
                  <th className="bg-gray-200 px-2 sm:px-4 py-2 w-16 text-right whitespace-nowrap sticky top-0 bg-gray-50 z-20">Returned</th>
                  {/* <th className="bg-gray-200 px-2 sm:px-4 py-2 w-16 text-right whitespace-nowrap sticky top-0 bg-gray-50 z-20">Inwarded</th> */}
                  <th className="bg-gray-200 px-2 sm:px-4 py-2 w-16 text-right whitespace-nowrap sticky top-0 bg-gray-50 z-20">Pending</th>
                  <th className="bg-gray-200 px-2 sm:px-1 py-2 w-30 text-center whitespace-nowrap sticky top-0 bg-gray-50 z-20">Status</th>
                  <th className="bg-gray-200 px-2 sm:px-4 py-2 w-32 text-center whitespace-nowrap sticky top-0 bg-gray-50 z-20">Action</th>
                </tr>
              </thead>
              <tbody>
                {filteredPendingBatches.length === 0 ? (
                  <tr>
                    <td
                      colSpan="8"
                      className="px-4 py-10 text-center text-slate-500"
                    >
                      <div className="flex flex-col items-center justify-center gap-2">
                        <div className="w-12 h-12 rounded-full bg-slate-50 flex items-center justify-center mb-2">
                          <Search className="w-6 h-6 text-slate-300" />
                        </div>
                        <p className="text-xs sm:text-sm">
                          No pending batches for issuance.
                        </p>
                      </div>
                    </td>
                  </tr>
                ) : (
                  filteredPendingBatches.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage).map((batch) => {
                    const pending = batch.quantity - (batch.issuedQty || 0) + (batch.returnedQty || 0);
                    const batchIdShort = `BTH-${(batch._id || '').toString().slice(-6).toUpperCase()}`;
                    let bomName = batch.bomName || 'No BOM';
                    if (!batch.bomName && batch.bomId) {
                      const foundBOM = allBOMs.find(b => b._id === batch.bomId);
                      if (foundBOM) bomName = foundBOM.bomName;
                    }
                    return (
                      <tr
                        key={batch._id}
                        className="group hover:bg-slate-50 transition-colors duration-200 border-b border-slate-200"
                      >
                        <td className="border-r border-slate-200 px-1 sm:px-1 py-1 text-xs text-slate-600 whitespace-nowrap">
                          {formatDateTime(batch.createdAt)}
                        </td>
                        <td className="border-r border-slate-200 px-1 sm:px-1 py-1">
                          <span className="inline-flex px-2 py-0.5 text-[10px] font-bold rounded bg-purple-100 text-purple-800 whitespace-nowrap">
                            {batchIdShort}
                          </span>
                        </td>
                        <td className="border-r border-slate-200 px-1 sm:px-1 py-1 font-medium text-xs sm:text-xs text-slate-900 truncate">
                          {batch.fgName}
                        </td>
                        <td className="border-r border-slate-200 px-1 sm:px-1 py-1 font-medium text-xs sm:text-xs text-slate-700 truncate">
                          {bomName}
                        </td>
                        <td className="border-r border-slate-200 px-1 sm:px-1 py-1 whitespace-nowrap text-xs sm:text-xs text-slate-600">
                          {batch.createdBy?.name || "System"}
                        </td>
                        <td className="border-r border-slate-200 px-1 sm:px-1 py-1 text-xs sm:text-xs text-right">
                          {Number(batch.quantity).toFixed(2)}
                        </td>
                        <td className="border-r border-slate-200 px-1 sm:px-1 py-1 text-xs sm:text-xs text-right text-slate-600">
                          {Number(batch.issuedQty || 0).toFixed(2)}
                        </td>
                        <td className="border-r border-slate-200 px-1 sm:px-1 py-1 text-xs sm:text-xs text-right text-slate-600">
                          {Number(batch.returnedQty || 0).toFixed(2)}
                        </td>
                        {/* <td className="border-r border-slate-200 px-1 sm:px-1 py-1 text-xs sm:text-xs text-right text-blue-600 font-medium">{Number(batch.inwardedBatchQty || 0).toFixed(2)}</td> */}
                        <td className="border-r border-slate-200 px-1 sm:px-1 py-1 text-xs sm:text-xs text-right font-medium text-slate-600">
                          {Number(batch.quantity - (batch.issuedQty || 0) + (batch.returnedQty || 0)).toFixed(2)}
                        </td>
                        <td className="border-r border-slate-200 px-1 sm:px-1 text-center">
                          <span
                            className={`px-1 py-0.5 rounded text-[7px] whitespace-nowrap uppercase font-bold ${batch.status === "Allocated" ? "bg-blue-100 text-blue-700" : "bg-orange-100 text-orange-700"}`}
                          >
                            {batch.status}
                          </span>
                        </td>
                        <td className="border-r border-slate-200 px-1 sm:px-1 py-1 text-center">
                          <div className="flex items-center justify-center gap-2">
                              <button
                                onClick={() => openBatchModal(batch)}
                                disabled={batch.status === 'Production Closed' || pending === 0}
                                title={batch.status === 'Production Closed' ? 'Issuance is disabled — Production is Closed' : pending === 0 ? 'No pending quantity to issue' : 'Issue materials for this batch'}
                                className={`px-3 py-1 text-xs rounded-lg transition-all whitespace-nowrap ${
                                  batch.status === 'Production Closed' || pending === 0
                                    ? 'bg-gray-200 text-gray-400 cursor-not-allowed shadow-none'
                                    : 'bg-brand-red hover:bg-red-700 text-white shadow-lg shadow-red-900/20 active:scale-95'
                                }`}
                              >
                                Issue
                              </button>
                               <button
                                 onClick={() => openBatchReturnModal(batch)}
                                  className="px-2 py-1 bg-white border border-brand-red text-brand-red hover:bg-red-50 text-xs rounded-lg transition-all active:scale-95"
                               >
                                 Return
                               </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
          <Pagination 
            currentPage={currentPage}
            totalPages={Math.ceil(filteredPendingBatches.length / itemsPerPage)}
            onPageChange={setCurrentPage}
            itemsPerPage={itemsPerPage}
            totalItems={filteredPendingBatches.length}
        />
        </div>
      ) : activeTab === "completed_batches" ? (
        <div className="bg-white rounded-xl shadow-xs border border-slate-100 overflow-hidden">
          <div className="p-1 border-b border-slate-100 bg-slate-50 flex flex-col md:flex-row items-center justify-between gap-4">
             <div className="flex flex-col sm:flex-row gap-2 w-full md:w-auto">
                <div className="flex items-center gap-2">
                    <h3 className="text-lg font-bold text-slate-800">
                    Fully Issued Batches
                    </h3>
                    <span className="text-xs text-slate-500 bg-white border border-slate-200 px-2 py-0.5 rounded-full">
                    {filteredFullyIssuedBatches.length} Completed
                    </span>
                 </div>
             </div>
             
             <div className="flex gap-2 w-full md:w-auto">
              <div className="relative w-full md:w-80 group">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 group-focus-within:text-brand-red transition-colors" />
                <input
                  type="text"
                  placeholder="Search batch, product..."
                  value={batchSearchTerm}
                  onChange={(e) => setBatchSearchTerm(e.target.value)}
                  className="w-full pl-10 pr-4 py-1 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-brand-red focus:ring-1 focus:ring-brand-red transition-all placeholder:text-slate-400"
                />
              </div>
              <button
                onClick={() => setBatchSearchTerm('')}
                disabled={!batchSearchTerm}
                className={`px-3 py-1 text-sm font-semibold rounded-lg border transition-colors flex items-center justify-center ${
                  batchSearchTerm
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
                  <th className="bg-gray-200 px-2 sm:px-4 py-2 min-w-[80px] whitespace-nowrap sticky top-0 bg-gray-50 z-20">Date & Time</th>
                  <th className="bg-gray-200 px-2 sm:px-4 py-2 min-w-[100px] whitespace-nowrap sticky top-0 bg-gray-50 z-20">Batch ID</th>
                  <th className="bg-gray-200 px-2 sm:px-4 py-2 min-w-[150px] whitespace-nowrap sticky top-0 bg-gray-50 z-20">
                    Batch Product
                  </th>
                  <th className="bg-gray-200 px-2 sm:px-4 py-2 min-w-[130px] whitespace-nowrap sticky top-0 bg-gray-50 z-20">
                    BOM Name
                  </th>
                  <th className="bg-gray-200 px-2 sm:px-4 py-2 min-w-[100px] whitespace-nowrap sticky top-0 bg-gray-50 z-20">
                    Created By
                  </th>
                  <th className="bg-gray-200 px-2 sm:px-4 py-2 w-24 text-right whitespace-nowrap sticky top-0 bg-gray-50 z-20">Planned</th>
                  <th className="bg-gray-200 px-2 sm:px-4 py-2 w-24 text-right whitespace-nowrap sticky top-0 bg-gray-50 z-20">Issued</th>
                  <th className="bg-gray-200 px-2 sm:px-4 py-2 w-24 text-right whitespace-nowrap sticky top-0 bg-gray-50 z-20">Returned</th>
                  {/* <th className="bg-gray-200 px-2 sm:px-4 py-2 w-24 text-right whitespace-nowrap sticky top-0 bg-gray-50 z-20">Inwarded</th> */}
                  <th className="bg-gray-200 px-2 sm:px-4 py-2 w-28 text-center whitespace-nowrap sticky top-0 bg-gray-50 z-20">Status</th>
                  <th className="bg-gray-200 px-2 sm:px-4 py-2 w-32 text-center whitespace-nowrap sticky top-0 bg-gray-50 z-20">Action</th>
                </tr>
              </thead>
              <tbody>
                {filteredFullyIssuedBatches.length === 0 ? (
                  <tr>
                    <td
                      colSpan="8"
                      className="px-4 py-10 text-center text-slate-500"
                    >
                      <div className="flex flex-col items-center justify-center gap-2">
                        <div className="w-12 h-12 rounded-full bg-slate-50 flex items-center justify-center mb-2">
                          <Search className="w-6 h-6 text-slate-300" />
                        </div>
                        <p className="text-xs sm:text-sm">
                          No fully issued batches found.
                        </p>
                      </div>
                    </td>
                  </tr>
                ) : (
                  filteredFullyIssuedBatches.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage).map((batch) => {
                    const batchIdShort = `BTH-${(batch._id || '').toString().slice(-6).toUpperCase()}`;
                    let bomName = batch.bomName || 'No BOM';
                    if (!batch.bomName && batch.bomId) {
                      const foundBOM = allBOMs.find(b => b._id === batch.bomId);
                      if (foundBOM) bomName = foundBOM.bomName;
                    }

                    return (
                      <tr
                        key={batch._id}
                        className="group hover:bg-slate-50 transition-colors duration-200 border-b border-slate-200"
                      >
                        <td className="border-r border-slate-200 px-2 sm:px-4 py-1 text-xs text-slate-600 whitespace-nowrap">
                          {formatDateTime(batch.createdAt)}
                        </td>
                        <td className="border-r border-slate-200 px-2 sm:px-4 py-1">
                          <span className="inline-flex px-2 py-0.5 text-[10px] font-bold rounded bg-purple-100 text-purple-800 whitespace-nowrap">
                            {batchIdShort}
                          </span>
                        </td>
                        <td className="border-r border-slate-200 px-2 sm:px-4 py-1 font-medium text-xs sm:text-xs text-slate-900 truncate">
                          {batch.fgName}
                        </td>
                        <td className="border-r border-slate-200 px-2 sm:px-4 py-1 font-medium text-xs sm:text-xs text-slate-700 truncate">
                          {bomName}
                        </td>
                        <td className="border-r border-slate-200 whitespace-nowrap px-2 sm:px-4 py-1 text-xs sm:text-xs text-slate-600">
                          {batch.createdBy?.name || "System"}
                        </td>
                        <td className="border-r border-slate-200 px-2 sm:px-4 py-1 text-xs sm:text-sm text-right">
                          {Number(batch.quantity).toFixed(2)}
                        </td>
                        <td className="border-r border-slate-200 px-2 sm:px-4 py-1 text-xs sm:text-sm text-right text-slate-600">
                          {Number(batch.issuedQty || 0).toFixed(2)}
                        </td>
                        <td className="border-r border-slate-200 px-2 sm:px-4 py-1 text-xs sm:text-sm text-right text-slate-600">
                          {Number(batch.returnedQty || 0).toFixed(2)}
                        </td>
                        {/* <td className="border-r border-slate-200 px-2 sm:px-4 py-1 text-xs sm:text-xs text-right text-blue-600 font-medium">{Number(batch.inwardedBatchQty || 0).toFixed(2)}</td> */}
                        <td className="border-r border-slate-200 px-2 sm:px-4 py-1 text-center">
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] uppercase font-bold ${batch.status === "Allocated" ? "bg-blue-100 text-blue-700" : "bg-green-100 text-green-700"}`}
                          >
                            {batch.status}
                          </span>
                        </td>
                        <td className="border-r border-slate-200 px-2 sm:px-4 py-1 text-center">
                          <div className="flex items-center justify-center gap-2">
                               <button
                                 onClick={() => openBatchReturnModal(batch)}
                                  className="px-2 py-1 bg-white border border-brand-red text-brand-red hover:bg-red-50 text-xs rounded-lg transition-all active:scale-95"
                               >
                                 Return
                               </button>
                           </div>
                         </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
          <Pagination 
            currentPage={currentPage}
            totalPages={Math.ceil(filteredFullyIssuedBatches.length / itemsPerPage)}
            onPageChange={setCurrentPage}
            itemsPerPage={itemsPerPage}
            totalItems={filteredFullyIssuedBatches.length}
        />
        </div>
      ) : (
        <div className="bg-white rounded-xl shadow-xs border border-slate-100 overflow-hidden">
          <div className="p-1 border-b border-slate-100 flex flex-col md:flex-row gap-2 items-center justify-between bg-white">
            <div className="flex gap-2 w-full md:w-auto">
              <div className="relative w-full md:w-80 group">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 group-focus-within:text-brand-red transition-colors" />
                <input
                  type="text"
                  placeholder="Search damaged items..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full pl-10 pr-4 py-1 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-brand-red focus:ring-1 focus:ring-brand-red transition-all placeholder:text-slate-400"
                />
              </div>
              <button
                onClick={() => setSearchTerm('')}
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
            {/* <div className="flex items-center gap-3 w-full md:w-auto">
              <span className="text-xs text-slate-500">
                <span className="font-semibold text-slate-700">
                  {filteredDamagedData.length}
                </span>{" "}
                Records
              </span>
            </div> */}
            <button
              onClick={() => setIsDamagedModalOpen(true)}
              className="inline-flex items-center w-full md:w-auto justify-center gap-2 bg-orange-100 hover:bg-orange-200 text-orange-700 px-5 py-1 rounded-lg text-sm font-semibold transition-all active:scale-95"
            >
              <AlertTriangle className="w-4 h-4" />
              Report Damaged
            </button>
          </div>
          <div className="overflow-x-auto max-h-[calc(100vh-250px)] overflow-y-auto custom-scrollbar border-b border-slate-200">
            <table className="w-full table-auto text-left border-collapse">
              <thead className="sticky top-0 z-10 shadow-sm">
                <tr className="text-gray-700 text-xs">
                  <th className="bg-gray-200 px-2 sm:px-4 py-2 min-w-30 whitespace-nowrap sticky top-0 bg-gray-50 z-20">Date & Time</th>
                  <th className="bg-gray-200 px-2 sm:px-4 py-2 min-w-30 whitespace-nowrap sticky top-0 bg-gray-50 z-20">Item Name</th>
                  <th className="bg-gray-200 px-2 sm:px-4 py-2 w-24 text-center whitespace-nowrap sticky top-0 bg-gray-50 z-20">
                    Quantity
                  </th>
                  <th className="bg-gray-200 px-2 sm:px-4 py-2 min-w-25 whitespace-nowrap sticky top-0 bg-gray-50 z-20">Reason / Note</th>
                  <th className="bg-gray-200 px-2 sm:px-4 py-2 min-w-30 text-center whitespace-nowrap sticky top-0 bg-gray-50 z-20">
                    Reported By
                  </th>
                  <th className="bg-gray-200 px-2 sm:px-4 py-2 w-20 text-center whitespace-nowrap sticky top-0 bg-gray-50 z-20">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody>
                {filteredDamagedData.length === 0 ? (
                  <tr>
                    <td
                      colSpan="6"
                      className="px-4 py-10 text-center text-slate-500"
                    >
                      <div className="flex flex-col items-center justify-center gap-2">
                        <div className="w-12 h-12 rounded-full bg-slate-50 flex items-center justify-center mb-2">
                          <AlertTriangle className="w-6 h-6 text-slate-300" />
                        </div>
                        <p className="text-xs sm:text-sm">
                          No damaged records found.
                        </p>
                      </div>
                    </td>
                  </tr>
                ) : (
                  filteredDamagedData.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage).map((item) => (
                    <tr
                      key={item._id}
                      className="group hover:bg-slate-50 transition-colors duration-200 border-b border-slate-200"
                    >
                      <td className="border-r border-slate-200 px-2 sm:px-4 py-1 text-xs text-slate-600 whitespace-nowrap">
                        {formatDateTime(item.createdAt)}
                      </td>
                      <td className="border-r border-slate-200 px-2 sm:px-4 py-1 text-xs sm:text-xs font-semibold text-slate-900 truncate">
                        {getRMName(item.itemId)}
                      </td>
                      <td className="border-r border-slate-200 px-2 sm:px-4 py-1 text-xs font-semibold text-red-600 text-center">
                        -{Number(item.quantity).toFixed(2)}
                      </td>
                      <td className="border-r border-slate-200 px-2 sm:px-4 py-1 text-xs sm:text-sm text-slate-600 truncate">
                        {item.issuedTo || "-"}
                      </td>
                      <td className="border-r border-slate-200 px-2 sm:px-4 py-1 text-xs text-slate-600 text-center">
                        <div className="flex items-center justify-center gap-1">
                          <User className="w-3 h-3 text-slate-400 shrink-0" />
                          <span className="truncate">
                            {item.createdBy?.name || "System"}
                          </span>
                        </div>
                      </td>
                      <td className="border-r border-slate-200 px-2 sm:px-4 py-1 text-center">
                        <div className="flex items-center justify-center gap-1 transition-opacity">
                          {currentUser.role !== 'qr-scan' && (
                              <button
                                onClick={() => handleDelete(item._id || item.id)}
                                className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-100 rounded-lg transition-all"
                                title="Delete Entry"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          <Pagination 
            currentPage={currentPage}
            totalPages={Math.ceil(filteredDamagedData.length / itemsPerPage)}
            onPageChange={setCurrentPage}
            itemsPerPage={itemsPerPage}
            totalItems={filteredDamagedData.length}
        />
        </div>
      )}

      {/* Return Modal (Itemwise) */}
      {isReturnModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
           <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm" onClick={() => setIsReturnModalOpen(false)}></div>
           <div className="relative w-full max-w-sm bg-white rounded-xl shadow-xl p-6 animate-[scale_0.2s_ease-out]">
                <h3 className="text-lg font-bold text-slate-900 mb-1">Return Material</h3>
                <p className="text-xs text-slate-500 mb-4">Returning {returnForm.itemName}</p>
                
                <form onSubmit={handleReturnSubmit} className="space-y-4">
                    <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">Return Quantity</label>
                         <input 
                                type="number"
                                required
                                min="0.01"
                                max={returnForm.originalQty}
                                step="any"
                                value={returnForm.quantity}
                                onChange={(e) => {
                                    const val = e.target.value;
                                    if(Number(val) > Number(returnForm.originalQty)) return;
                                    setReturnForm({...returnForm, quantity: val})
                                }}
                                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:border-brand-red focus:ring-1 focus:ring-brand-red outline-none"
                                placeholder={`Max ${returnForm.originalQty}`}
                            />
                    </div>
                     <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">Reason</label>
                         <input 
                                type="text"
                                value={returnForm.reason}
                                onChange={(e) => setReturnForm({...returnForm, reason: e.target.value})}
                                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:border-brand-red focus:ring-1 focus:ring-brand-red outline-none"
                                placeholder="Reason (e.g. Excess)"
                            />
                    </div>
                     <div className="flex justify-end gap-2 pt-2">
                        <button type="button" onClick={() => setIsReturnModalOpen(false)} className="px-3 py-2 text-sm text-slate-600 hover:bg-slate-100 rounded-lg">Cancel</button>
                        <button type="submit" className="px-4 py-2 text-sm bg-brand-red text-white font-semibold rounded-lg hover:bg-red-700">Confirm Return</button>
                    </div>
                </form>
           </div>
          </div>
      )}

       {/* Batch Return Modal */}
{isBatchReturnModalOpen && (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4">
        <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm" onClick={() => setIsBatchReturnModalOpen(false)}></div>
        <div className="relative w-full max-w-3xl bg-white rounded-xl shadow-xl overflow-hidden animate-[scale_0.2s_ease-out] flex flex-col max-h-[90vh] sm:max-h-[80vh]">
            
            {/* Header Section */}
            <div className="p-4 border-b border-slate-100 bg-slate-50 flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                <div className="flex-1">
                    <h3 className="text-lg font-bold text-slate-900 mb-2">Return Batch Ingredients</h3>
                    
                    {/* Responsive Stats Pills */}
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="font-semibold text-slate-700 bg-white px-2 py-1 rounded border border-slate-200">
                            Batch: {batchReturnForm.fgName}
                        </span>
                        <span className="text-slate-600 bg-slate-100 px-2 py-1 rounded">
                            Planned: {batchReturnForm.plannedQty}
                        </span>
                        <span className="text-slate-600 bg-slate-100 px-2 py-1 rounded">
                            Issued: {Number(batchReturnForm.issuedQty).toFixed(2)}
                        </span>
                        <span className="text-blue-700 bg-blue-50 px-2 py-1 rounded border border-blue-100">
                            Inwarded: {Number(batchReturnForm.inwardedBatchQty || 0).toFixed(2)}
                        </span>
                        <span className="text-red-700 bg-red-50 px-2 py-1 rounded border border-red-100">
                            Returned: {Number(batchReturnForm.returnedQty).toFixed(2)}
                        </span>
                        <span className="font-bold text-orange-700 bg-orange-50 px-2 py-1 rounded border border-orange-200">
                            Returnable: {Number(batchReturnForm.returnableBatchUnits || 0).toFixed(2)}
                        </span>
                    </div>
                </div>

                {/* Return Input */}
                <div className="flex items-center gap-2 bg-white p-2 rounded-lg border border-slate-200 shadow-sm sm:shrink-0 w-full sm:w-auto justify-between sm:justify-start">
                    <label className="text-sm font-semibold text-slate-700 whitespace-nowrap">Return Qty:</label>
                    <input 
                        type="number" 
                        min="0"
                        step="any"
                        max={(batchReturnForm.returnableBatchUnits || 0)}
                        className="w-24 px-2 py-1.5 text-sm border border-slate-300 rounded focus:border-brand-red focus:ring-1 focus:ring-brand-red outline-none"
                        placeholder="Qty"
                        value={batchReturnForm.batchReturnQty || ''}
                        onChange={(e) => {
                            const val = Number(e.target.value);
                            const maxVal = batchReturnForm.returnableBatchUnits || 0;
                            if (val > maxVal) return;
                            handleBatchReturnQtyChange(e.target.value);
                        }}
                    />
                </div>
            </div>
            
            {/* Content Section - Responsive Table/Cards */}
            <div className="p-4 overflow-y-auto bg-slate-50/50">
                {/* Desktop Table View (Hidden on Mobile) */}
                <div className="hidden md:block bg-white border border-slate-200 rounded-lg overflow-hidden">
                    <table className="w-full text-left text-sm">
                        <thead className="bg-slate-100 text-slate-600 text-xs uppercase font-semibold border-b border-slate-200">
                            <tr>
                                <th className="px-4 py-3">Item</th>
                                <th className="px-4 py-3 text-center">In Hand</th>
                                <th className="px-4 py-3 text-center">Est. Consumption</th>
                                <th className="px-4 py-3 text-center text-red-600">Returned</th>
                                <th className="px-4 py-3 w-32">Return Qty</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {batchReturnForm.items.map((item, idx) => (
                                <tr key={idx} className="hover:bg-slate-50 transition-colors">
                                    <td className="px-4 py-3 font-medium text-slate-700">{item.itemName}</td>
                                    <td className="px-4 py-3 text-center text-slate-500 text-xs">
                                        {(() => {
                                            const lookupId = String(item.itemId?._id || item.itemId);
                                            const stock = stockData ? stockData[lookupId] : null;
                                            return stock ? (
                                                <span className={(stock.inHand || 0) > 0 ? 'text-green-600 font-bold bg-green-50 px-2 py-0.5 rounded' : 'text-red-500 bg-red-50 px-2 py-0.5 rounded'}>
                                                    {(stock.inHand || 0).toFixed(2)}
                                                </span>
                                            ) : '-';
                                        })()}
                                    </td>
                                    <td className="px-4 py-3 text-center text-slate-500">{Number(item.originalQty).toFixed(2)}</td>
                                    <td className="px-4 py-3 text-center text-red-500 font-medium">{Number(item.alreadyReturned).toFixed(2)}</td>
                                    <td className="px-4 py-3">
                                        <input
                                            type="number"
                                            value={item.returnQty}
                                            placeholder={Number(item.remainingQty) <= 0 ? "-" : `Max ${item.remainingQty.toFixed(2)}`}
                                            disabled={true}
                                            readOnly
                                            className="w-full px-2 py-1.5 text-sm border rounded bg-slate-100 text-slate-500 border-slate-200 cursor-not-allowed"
                                        />
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>

                {/* Mobile Card View (Hidden on Desktop) */}
                <div className="md:hidden flex flex-col gap-3">
                    {batchReturnForm.items.map((item, idx) => (
                        <div key={idx} className="bg-white p-3 rounded-lg border border-slate-200 shadow-sm flex flex-col gap-3">
                            <div className="flex justify-between items-start border-b border-slate-100 pb-2">
                                <span className="font-bold text-slate-800">{item.itemName}</span>
                                <div className="text-right">
                                    <div className="text-[10px] text-slate-500 uppercase font-semibold">In Hand</div>
                                    {(() => {
                                        const lookupId = String(item.itemId?._id || item.itemId);
                                        const stock = stockData ? stockData[lookupId] : null;
                                        return stock ? (
                                            <span className={(stock.inHand || 0) > 0 ? 'text-green-600 font-bold text-sm' : 'text-red-500 text-sm'}>
                                                {(stock.inHand || 0).toFixed(2)}
                                            </span>
                                        ) : <span className="text-slate-400">-</span>;
                                    })()}
                                </div>
                            </div>
                            
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-sm">
                                <div className="bg-slate-50 p-2 rounded border border-slate-100">
                                    <div className="text-[10px] text-slate-500 uppercase mb-1">Est. Planned</div>
                                    <div className="font-medium text-slate-700">{Number(item.originalQty).toFixed(2)}</div>
                                </div>
                                <div className="bg-red-50 p-2 rounded border border-red-100">
                                    <div className="text-[10px] text-red-500 uppercase mb-1">Already Returned</div>
                                    <div className="font-medium text-red-700">{Number(item.alreadyReturned).toFixed(2)}</div>
                                </div>
                            </div>

                            <div className="mt-1">
                                <div className="text-[10px] text-slate-500 uppercase mb-1 font-semibold">Return Amount</div>
                                <input
                                    type="number"
                                    value={item.returnQty}
                                    placeholder={Number(item.remainingQty) <= 0 ? "-" : `Max ${item.remainingQty.toFixed(2)}`}
                                    disabled={true}
                                    readOnly
                                    className="w-full px-3 py-2 text-sm border rounded bg-slate-100 text-slate-500 border-slate-200 cursor-not-allowed"
                                />
                            </div>
                        </div>
                    ))}
                </div>
            </div>

            {/* Footer Section */}
            <div className="p-4 border-t border-slate-200 flex flex-col-reverse sm:flex-row justify-end gap-2 bg-white">
                <button 
                    type="button" 
                    onClick={() => setIsBatchReturnModalOpen(false)} 
                    className="w-full sm:w-auto px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100 rounded-lg transition-colors border border-slate-200 sm:border-transparent"
                >
                    Cancel
                </button>
                <button 
                    onClick={handleBatchReturnSubmit} 
                    disabled={(batchReturnForm.returnableBatchUnits || 0) <= 0} 
                    className={`w-full sm:w-auto px-6 py-2 text-sm font-semibold rounded-lg transition-all shadow-sm ${
                        (batchReturnForm.returnableBatchUnits || 0) <= 0 
                        ? 'bg-slate-200 text-slate-400 cursor-not-allowed' 
                        : 'bg-brand-red text-white hover:bg-red-700 hover:shadow-md'
                    }`}
                >
                    Process Return
                </button>
            </div>
        </div>
    </div>
)}

       {/* Success Modal */}
       {successModal.isOpen && (
           <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
               <div className="absolute inset-0 bg-slate-900/20 backdrop-blur-sm"></div>
               <div className="relative bg-white rounded-xl shadow-2xl p-6 flex flex-col items-center animate-[scale_0.2s_ease-out] w-full max-w-xs text-center border border-green-100">
                   <div className="w-12 h-12 bg-green-100 rounded-full flex items-center justify-center mb-3">
                       <svg className="w-6 h-6 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                           <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7"></path>
                       </svg>
                   </div>
                   <h3 className="text-lg font-bold text-slate-900 mb-1">Success</h3>
                   <p className="text-sm text-slate-600 font-medium">{successModal.message}</p>
               </div>
           </div>
       )}

      {/* Itemwise Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="absolute inset-0 backdrop-blur-xs bg-black/50 transition-opacity"
            onClick={() => setIsModalOpen(false)}
          ></div>
          <div className="relative w-full max-w-lg bg-white rounded-2xl shadow-2xl overflow-hidden animate-[scale_0.2s_ease-out]">
            <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
              <div>
                <h3 className="text-lg font-bold text-slate-900">
                  Issue Material
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Deduct stock for kitchen use.
                </p>
              </div>
              <button
                onClick={() => setIsModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 hover:bg-slate-100 p-2 rounded-lg transition-colors"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form
              onSubmit={handleSubmit}
              className="p-4 space-y-3 max-h-[60vh] overflow-y-auto"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <InputGroup
                  label="Person Name"
                  required
                  value={formData.personName}
                  onChange={(e) =>
                    setFormData({ ...formData, personName: e.target.value })
                  }
                  placeholder="e.g. John Doe"
                />
                
                <SelectGroup
                  label="Category"
                  required
                  value={formData.category}
                  onChange={(e) =>
                    setFormData({ ...formData, category: e.target.value })
                  }
                >
                  <option value="">Select Category</option>
                  {categories.map((cat) => (
                    <option key={cat._id} value={cat.name}>
                      {cat.name}
                    </option>
                  ))}
                </SelectGroup>
              </div>

              <InputGroup
                label="Purpose"
                required
                value={formData.purpose}
                onChange={(e) =>
                  setFormData({ ...formData, purpose: e.target.value })
                }
                placeholder="e.g. Daily cooking"
              />

              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-semibold text-slate-700">
                    Items to Issue
                  </label>
                  <button
                    type="button"
                    onClick={handleAddItem}
                    className="text-xs text-brand-red font-semibold hover:text-red-700 flex items-center gap-1"
                  >
                    <Plus className="w-3 h-3" /> Add Item
                  </button>
                </div>

                {formData.items.map((item, index) => (
                  <div
                    key={index}
                    className="space-y-3 bg-slate-50 p-3 rounded-lg border border-slate-100"
                  >
                    <h4 className="text-sm font-semibold text-slate-700 text-center">
                      Item {index + 1}
                    </h4>
                    <div className="flex flex-col-2 gap-2">
                      <SelectGroup
                        label="Item"
                        required
                        value={item.itemId}
                        onChange={(e) =>
                          handleItemChange(index, "itemId", e.target.value)
                        }
                      >
                        <option value="">Select Item</option>
                        {rawMaterials
                          .sort((a, b) => a.name.localeCompare(b.name))
                          .map((rm) => (
                            <option key={rm._id} value={rm._id}>
                              {rm.name} ({rm.issuanceUom || "gram"})
                            </option>
                          ))}
                      </SelectGroup>
                      {item.itemId && stockData[item.itemId] && (
                        <div className="text-xs text-right mt-1">
                            <span className="text-slate-500 mr-1">In Hand:</span>
                            <span className={`font-bold ${(stockData[item.itemId].inHand || 0) > 0 ? 'text-green-600' : 'text-red-600'}`}>
                                {(stockData[item.itemId].inHand || 0).toFixed(2)} {rawMaterials.find(r => r._id === item.itemId)?.issuanceUom || 'kg'}
                            </span>
                        </div>
                      )}
                    <InputGroup
                      label="Quantity"
                      type="number"
                      step="any"
                      required
                      value={item.quantity}
                      onChange={(e) =>
                        handleItemChange(index, "quantity", e.target.value)
                      }
                      placeholder="Qty"
                    />
                    </div>
                      {formData.items.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleRemoveItem(index)}
                        className="w-full text-sm font-semibold text-red-600 hover:text-red-700 py-1.5 rounded-lg hover:bg-red-50 transition-colors flex items-center justify-center gap-2"
                      >
                        <Trash2 className="w-4 h-4" /> Remove This Item
                      </button>
                    )}
                  </div>
                ))}
              </div>

              <button
                type="button"
                onClick={handleAddItem}
                className="w-full flex items-center justify-center gap-2 text-sm font-semibold text-brand-red hover:text-red-700 py-2 rounded-lg hover:bg-red-50 transition-colors"
              >
                <Plus className="w-4 h-4" /> Add Another Item
              </button>

              <div className="pt-2 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  disabled={isSubmittingIssue}
                  className="px-4 py-2 text-sm font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 hover:text-slate-900 transition-all shadow-sm disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingIssue}
                  className="px-4 py-2 text-sm font-semibold text-white bg-brand-red rounded-lg shadow-lg shadow-red-900/20 hover:bg-red-700 hover:shadow-red-900/30 transition-all active:scale-95 disabled:opacity-70 disabled:cursor-not-allowed disabled:active:scale-100 flex items-center gap-2"
                >
                  {isSubmittingIssue ? (
                    <>
                      <svg className="animate-spin h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                      </svg>
                      Issuing...
                    </>
                  ) : (
                    "Confirm Issue"
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Batch Issue Modal */}
      {isBatchModalOpen && selectedBatch && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="absolute inset-0 backdrop-blur-xs bg-black/50 transition-opacity"
            onClick={() => setIsBatchModalOpen(false)}
          ></div>
          <div className="relative w-full max-w-lg bg-white rounded-2xl shadow-2xl overflow-hidden animate-[scale_0.2s_ease-out]">
            <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-lg font-bold text-slate-900">
                    Issue Batch Stock
                  </h3>
                  <span className="inline-flex px-2 py-0.5 text-[10px] font-bold rounded bg-purple-100 text-purple-800 whitespace-nowrap">
                    BTH-{(selectedBatch._id || '').toString().slice(-6).toUpperCase()}
                  </span>
                </div>
                <p className="text-xs text-slate-500 mt-0.5">
                  For {selectedBatch.fgName}
                </p>
              </div>
              <button
                onClick={() => setIsBatchModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 hover:bg-slate-100 p-2 rounded-lg transition-colors"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleBatchSubmit} className="p-4 space-y-4">
              <div className="flex items-center gap-4 text-sm text-slate-500 bg-slate-50 px-3 py-2 rounded-lg">
                <div>
                  Planned:{" "}
                  <span className="font-semibold text-slate-700">
                    {selectedBatch.quantity}
                  </span>
                </div>
                <div className="border-l border-slate-200 pl-1 sm:pl-4">
                  Issued:{" "}
                  <span className="font-semibold text-slate-700">
                    {selectedBatch.issuedQty || 0}
                  </span>
                </div>
                <div className="border-l border-slate-200 pl-1 sm:pl-4">
                  Inwarded:{" "}
                  <span className="font-semibold text-blue-600">
                    {Number(selectedBatch.actualQty || 0).toFixed(2)}
                  </span>
                </div>
                <div className="border-l border-slate-200 pl-1 sm:pl-4">
                  Returned:{" "}
                  <span className="font-semibold text-slate-700">
                    {selectedBatch.returnedQty || 0}
                  </span>
                </div>
                <div className="border-l border-slate-200 pl-1 sm:pl-4">
                  Pending:{" "}
                  <span className="font-semibold text-green-600">
                    {selectedBatch.quantity - (selectedBatch.issuedQty || 0) + (selectedBatch.returnedQty || 0)}
                  </span>
                </div>
              </div>
              
              <InputGroup
                label="Issue Quantity (To Kitchen)"
                type="number"
                min="0.01"
                step="any"
                 max={selectedBatch.quantity - (selectedBatch.issuedQty || 0) + (selectedBatch.returnedQty || 0)}
                value={batchIssueQty}
                onChange={(e) => setBatchIssueQty(e.target.value)}
                required
              />

              {/* Materials Consumption Preview */}
              {batchIssueQty && Number(batchIssueQty) > 0 && selectedBatch.bomSnapshot?.ingredients?.length > 0 && (
                <div className="bg-amber-50 border border-amber-200 rounded-lg overflow-hidden">
                  <div className="px-3 py-2 bg-amber-100 border-b border-amber-200">
                    <h4 className="text-xs font-bold text-amber-800 flex items-center gap-1.5">
                      <ChevronRight className="w-3 h-3" />
                      Materials to be Consumed/Issued
                    </h4>
                    <p className="text-[10px] text-amber-700 mt-0.5">
                      For {batchIssueQty} units of {selectedBatch.fgName}
                    </p>
                  </div>
                  <div className="max-h-48 overflow-y-auto">
                    <table className="w-full text-xs">
                      <thead>
                        <tr className="bg-amber-100/50 text-amber-800">
                          <th className="px-3 py-1.5 text-left font-semibold">Material</th>
                          <th className="px-3 py-1.5 text-center font-semibold">In Hand</th>
                          <th className="px-3 py-1.5 text-right font-semibold">Per Unit</th>
                          <th className="px-3 py-1.5 text-right font-semibold">Total Issue</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-amber-100">
                        {selectedBatch.bomSnapshot.ingredients.map((item, idx) => {
                          const materialName = item.rmId?.name || 'Unknown';
                          const rmId = item.rmId?._id || item.rmId;
                          const perUnitQty = item.qty || 0;
                          const totalConsumed = perUnitQty * Number(batchIssueQty);
                          
                          return (
                            <tr key={idx} className="bg-white hover:bg-amber-50">
                              <td className="px-3 py-1.5">
                                <span className="text-slate-800 font-medium">{materialName}</span>
                              </td>
                              <td className="px-3 py-1.5 text-center">
                                 {(() => {
                                     const lookupId = String(rmId);
                                     const stock = stockData ? stockData[lookupId] : null;
                                     return stock ? (
                                         <span className={`text-[10px] font-bold ${(stock.inHand || 0) > 0 ? 'text-green-600' : 'text-red-500'}`}>
                                             {(stock.inHand || 0).toFixed(2)}
                                         </span>
                                     ) : '-';
                                 })()}
                              </td>
                              <td className="px-3 py-1.5 text-right text-slate-600">
                                {perUnitQty.toFixed(3)} {item.uom || 'kg'}
                              </td>
                              <td className="px-3 py-1.5 text-right font-semibold text-orange-600">
                                {totalConsumed.toFixed(3)} {item.uom || 'kg'}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              <div className="pt-2 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setIsBatchModalOpen(false)}
                  disabled={isSubmittingBatchIssue}
                  className="px-4 py-2 text-sm font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 hover:text-slate-900 transition-all shadow-sm disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingBatchIssue}
                  className="px-4 py-2 text-sm font-semibold text-white bg-brand-red rounded-lg shadow-lg shadow-red-900/20 hover:bg-red-700 hover:shadow-red-900/30 transition-all active:scale-95 disabled:opacity-70 disabled:cursor-not-allowed disabled:active:scale-100 flex items-center gap-2"
                >
                  {isSubmittingBatchIssue ? (
                    <>
                      <svg className="animate-spin h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                      </svg>
                      Issuing...
                    </>
                  ) : (
                    "Confirm Issue"
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Damaged Modal */}
      {isDamagedModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="absolute inset-0 backdrop-blur-xs bg-black/50 transition-opacity"
            onClick={() => setIsDamagedModalOpen(false)}
          ></div>
          <div className="relative w-full max-w-sm bg-white rounded-2xl shadow-2xl overflow-hidden animate-[scale_0.2s_ease-out]">
            <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
              <div>
                <h3 className="text-lg font-bold text-slate-900">
                  Report Damaged Item
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Record waste or damaged stock.
                </p>
              </div>
              <button
                onClick={() => setIsDamagedModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 hover:bg-slate-100 p-2 rounded-lg transition-colors"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleDamagedSubmit} className="p-4 space-y-3">
              <SelectGroup
                label="Item"
                required
                value={damagedForm.itemId}
                onChange={(e) =>
                  setDamagedForm({ ...damagedForm, itemId: e.target.value })
                }
              >
                <option value="">Select Item</option>
                {rawMaterials
                  .sort((a, b) => a.name.localeCompare(b.name))
                  .map((rm) => (
                    <option key={rm._id || rm.id} value={rm._id || rm.id}>
                      {rm.name} ({rm.uom})
                    </option>
                  ))}
              </SelectGroup>
              <InputGroup
                label="Quantity"
                type="number"
                min="0.01"
                step="any"
                value={damagedForm.quantity}
                onChange={(e) =>
                  setDamagedForm({ ...damagedForm, quantity: e.target.value })
                }
                required
              />
              <InputGroup
                label="Reason (Optional)"
                value={damagedForm.reason}
                onChange={(e) =>
                  setDamagedForm({ ...damagedForm, reason: e.target.value })
                }
                placeholder="e.g. Spoiled, Dropped"
              />
              <div className="pt-2 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setIsDamagedModalOpen(false)}
                  disabled={isSubmittingDamaged}
                  className="px-4 py-2 text-sm font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 hover:text-slate-900 transition-all shadow-sm disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingDamaged}
                  className="px-4 py-2 text-sm font-semibold text-white bg-brand-red rounded-lg shadow-lg shadow-red-900/20 hover:bg-red-700 hover:shadow-red-900/30 transition-all active:scale-95 disabled:opacity-70 disabled:cursor-not-allowed disabled:active:scale-100 flex items-center gap-2"
                >
                  {isSubmittingDamaged ? (
                    <>
                      <svg className="animate-spin h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                      </svg>
                      Saving...
                    </>
                  ) : (
                    "Confirm"
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Export Process Modal */}
      {isExportModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm" onClick={() => setIsExportModalOpen(false)}></div>
          <div className="relative w-full max-w-sm bg-white rounded-xl shadow-xl p-6 animate-[scale_0.2s_ease-out]">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-lg font-bold text-slate-900">Export Issuance Data</h3>
              <button onClick={() => setIsExportModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>
            
            <p className="text-xs text-slate-500 mb-4">
              Select a date range to export {activeTab.replace('_', ' ')} data. Leave empty to export all records.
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
