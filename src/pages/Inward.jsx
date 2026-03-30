import { useState, useEffect, Fragment } from "react"; 
import { useStore } from "../store";
import { Plus, Search, X, Trash2, Pencil, User, ChevronRight, ChevronDown, CreditCard, FileDown } from "lucide-react";
import AlertModal from "../components/AlertModal";
import Pagination from "../components/Pagination";

export default function Inward() {
  const {
    inwardData,
    setInwardData,
    setIssuanceData,
    rawMaterials,
    setRawMaterials,
    setStockData,
    addInward,
    getRMName,
    deleteTransaction,
    getAuthHeaders,
    getAuthHeadersWithWorkspace,
    currentWorkspace,
    API_URL,
    suppliers,
    setSuppliers,
    currentUser,
  } = useStore();

  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 20;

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

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isEditMode, setIsEditMode] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [modalTimestamp, setModalTimestamp] = useState("");

  // Purchase order inward
  const [pendingPOs, setPendingPOs] = useState([]);
  const [selectedPoId, setSelectedPoId] = useState("");
  const [poInwardSummary, setPoInwardSummary] = useState(null);

  const fetchRawMaterials = async () => {
    try {
      const rmRes = await fetch(`${API_URL}/raw-materials`, {
        headers: getAuthHeadersWithWorkspace(),
      });
      if (rmRes.ok) {
        const rmData = await rmRes.json();
        setRawMaterials(rmData);

        const stockMap = {};
        rmData.forEach((rm) => (stockMap[rm._id] = rm.stock));
        setStockData(stockMap);
      }
    } catch (err) {
      console.error("Failed to fetch raw materials", err);
    }
  };

  const fetchSuppliers = async () => {
    try {
      const res = await fetch(`${API_URL}/suppliers`, {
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

  const fetchTransactions = async () => {
    try {
      console.log("Fetching transactions...");
      const res = await fetch(`${API_URL}/inventory/transactions`, {
        headers: getAuthHeadersWithWorkspace(),
      });
      console.log("Fetch status:", res.status);
      if (res.ok) {
        const data = await res.json();
        console.log("Fetched transactions:", data.length);
        setInwardData(data.filter((t) => t.type === "INWARD"));
        setIssuanceData(data.filter((t) => t.type === "ISSUANCE"));
      } else {
        console.error("Fetch failed:", res.status, res.statusText);
      }
    } catch (err) {
      console.error("Failed to fetch transactions", err);
    }
  };

  const fetchPendingPOs = async () => {
    try {
      const res = await fetch(`${API_URL}/purchase-orders`, { headers: getAuthHeadersWithWorkspace() });
      if (res.ok) {
        const list = await res.json();
        setPendingPOs((list || []).filter((po) => po.status !== "complete"));
      }
    } catch (err) {
      console.error("Failed to fetch POs", err);
    }
  };

  useEffect(() => {
    if (currentWorkspace) {
      fetchRawMaterials();
      fetchTransactions();
      fetchSuppliers();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentWorkspace]);

  useEffect(() => {
    if (isModalOpen && !isEditMode) {
        fetchPendingPOs();
        setModalTimestamp(new Date().toLocaleString("en-IN", {
            day: "2-digit",
            month: "short",
            year: "numeric",
            hour: "2-digit",
            minute: "2-digit",
            hour12: true
        }));
    }
  }, [isModalOpen, isEditMode]);

  // Updated state for multi-item inward with UOM support
  const [formData, setFormData] = useState({
    supplierName: "",
    invoiceNo: "",
    invoiceDate: new Date().toLocaleDateString("en-CA"),
    totalInvoiceAmount: "",
    transportCharges: "",
    loadUnloadCharges: "",
    poStatus: "Open", // 'Open', 'Close', 'Cancel'
    statusReason: "",
    items: [
      {
        itemId: "",
        quantity: "",
        invoiceAmount: "",
        purchaseUom: "",
        unitSize: 1,
        conversionToKg: 1,
        amountPerProduct: "",
        gstPercent: "",
      },
    ],
  });
  // Payment Status State
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
  const [paymentFormData, setPaymentFormData] = useState({
    invoiceNo: "",
    supplierName: "",
    transactionId: "",
    payAmount: "",
    paymentStatus: "",
    transportCharges: "",
    loadUnloadCharges: ""
  });
  
  // Status Reason Modal State
  const [isReasonModalOpen, setIsReasonModalOpen] = useState(false);
  const [tempStatus, setTempStatus] = useState(""); // To hold status while capturing reason

  const [expandedInvoices, setExpandedInvoices] = useState(new Set()); // keys: "supplier|invoiceNo"

  const handleAddItem = () => {
    setFormData({
      ...formData,
      items: [
        ...formData.items,
        {
          itemId: "",
          quantity: "",
          invoiceAmount: "",
          purchaseUom: "",
          unitSize: 1,
          conversionToKg: 1,
          amountPerProduct: "",
        },
      ],
    });
  };

  const handleRemoveItem = (index) => {
    const newItems = formData.items.filter((_, i) => i !== index);
    setFormData({ ...formData, items: newItems });
  };

  const handleItemChange = (index, field, value) => {
    const newItems = [...formData.items];
    newItems[index][field] = value;

    // When item is selected, set default UOM to first purchase UOM or base unit
    if (field === "itemId") {
      const rm = rawMaterials.find((r) => (r._id || r.id) === value);
      if (rm) {
        // Default to first purchaseUom or base unit
        const defaultUom = rm.purchaseUoms?.[0]?.unit || rm.baseUnit || "kg";
        let defaultConversion = 1;

        if (defaultUom === "gram" || defaultUom === "ml") {
          defaultConversion = 0.001;
        } else if (rm.purchaseUoms?.[0]) {
          defaultConversion = rm.purchaseUoms[0].conversionToKg || 1;
        }

        newItems[index].purchaseUom = defaultUom;
        newItems[index].conversionToKg = defaultConversion;
        newItems[index].unitSize = 1; // Reset unit size to 1
        newItems[index].gstPercent = rm.gst || 0;
      }
    }

    // When UOM is changed, lookup the conversion factor
    if (field === "purchaseUom") {
      const rm = rawMaterials.find(
        (r) => (r._id || r.id) === newItems[index].itemId,
      );
      if (rm) {
        if (value === "gram") {
          newItems[index].conversionToKg = 0.001;
        } else if (value === "ml") {
          newItems[index].conversionToKg = 0.001;
        } else if (value === "kg" || value === "ltr" || value === "pcs") {
          newItems[index].conversionToKg = 1;
        } else {
          const pUom = rm.purchaseUoms?.find((p) => p.unit === value);
          newItems[index].conversionToKg = pUom
            ? Number(pUom.conversionToKg)
            : 1;
        }
      }
    }

    // Calculate Item Total Amount
    if (["quantity", "amountPerProduct", "unitSize", "gstPercent", "itemId"].includes(field) || field === "purchaseUom") {
       const qty = newItems[index].quantity;
       const rate = newItems[index].amountPerProduct;
       const size = newItems[index].unitSize;
       const gst = newItems[index].gstPercent;
       
       if (qty && rate) {
           // Formula: (Quantity * UnitSize * Rate) * (1 + GST/100)
           const base = Number(qty) * Number(size || 1) * Number(rate);
           const tax = base * (Number(gst || 0) / 100);
           newItems[index].invoiceAmount = Math.round(base + tax);
       } else {
           newItems[index].invoiceAmount = "";
       }
    }

    const totalItems = newItems.reduce((sum, item) => sum + Number(item.invoiceAmount || 0), 0);
    const charges = Number(formData.transportCharges || 0) + Number(formData.loadUnloadCharges || 0);

    setFormData({ ...formData, items: newItems, totalInvoiceAmount: totalItems + charges });
  };

  const handleChargeChange = (field, value) => {
      const charges = field === 'transportCharges' 
          ? Number(value || 0) + Number(formData.loadUnloadCharges || 0)
          : Number(formData.transportCharges || 0) + Number(value || 0);

      const totalItems = formData.items.reduce((sum, item) => sum + Number(item.invoiceAmount || 0), 0);
      
      setFormData({
          ...formData,
          [field]: value,
          totalInvoiceAmount: totalItems + charges
      });
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setIsEditMode(false);
    setEditingId(null);
    setSelectedPoId("");
    setPoInwardSummary(null);
    setFormData({
      supplierName: "",
      invoiceNo: "",
      invoiceDate: new Date().toLocaleDateString("en-CA"),
      totalInvoiceAmount: "",
      transportCharges: "",
      loadUnloadCharges: "",
      poStatus: "Open",
      statusReason: "",
      items: [
        {
          itemId: "",
          quantity: "",
          invoiceAmount: "",
          purchaseUom: "",
          unitSize: 1,
          conversionToKg: 1,
          amountPerProduct: "",
        },
      ],
    });
  };

  const toggleInvoiceExpand = (key) => {
    setExpandedInvoices((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const onSelectPO = async (poId) => {
    setSelectedPoId(poId || "");
    if (!poId) {
      setPoInwardSummary(null);
      return;
    }
    try {
      const res = await fetch(`${API_URL}/purchase-orders/${poId}/inward-summary`, { headers: getAuthHeadersWithWorkspace() });
      if (res.ok) {
        const summary = await res.json();
        setPoInwardSummary(summary);
        const supplierName = summary.supplierName || pendingPOs.find((p) => p._id === poId)?.supplierSnapshot?.name || "";
        
        // Get conversion factor based on unit
        const getConversionFactor = (unit) => {
          const unitLower = (unit || 'kg').toLowerCase();
          if (unitLower === 'gram' || unitLower === 'g') return 0.001;
          if (unitLower === 'ml') return 0.001;
          return 1;
        };
        
        // Map PO items to inward form items
        // Backend now returns orderedQty/inwardedQty/remainingQty in order UOM (not kg)
        const items = (summary.items || []).filter(it => it.remainingQty > 0).map((it) => {
          const conversionFactor = getConversionFactor(it.unit);
          
          return {
            itemId: it.rawMaterialId,
            // quantity = noOfUnits from PO (e.g., 10 units)
            quantity: it.noOfUnits || 1,
            invoiceAmount: "",
            purchaseUom: it.unit || "kg",
            // unitSize = sizePerUnit from PO (e.g., 500 grams per unit)
            unitSize: it.sizePerUnit || 1,
            conversionToKg: conversionFactor,
            // Additional info from PO (these are now in order UOM, not kg)
            orderedQty: it.orderedQty,
            inwardedQty: it.inwardedQty,
            remainingQty: it.remainingQty,
            unit: it.unit || 'kg',
            amountPerProduct: "",
            gstPercent: rawMaterials.find(r => (r._id || r.id) === it.rawMaterialId)?.gst || 0,
          };
        });
        
        setFormData((prev) => ({
          ...prev,
          supplierName,
          items: items.length ? items : prev.items,
        }));
      } else {
        setPoInwardSummary(null);
      }
    } catch (err) {
      console.error("Error fetching PO summary:", err);
      setPoInwardSummary(null);
    }
  };


  const handleEdit = (item) => {
    setIsEditMode(true);
    setEditingId(item._id);

    const itemId = item.itemId?._id || item.itemId;
    
    const transportCharges = item.transportCharges || 0;
    const loadUnloadCharges = item.loadUnloadCharges || 0;
    const invoiceAmount = item.amount || 0;
    
    // Calculate total invoice amount
    const totalInvoiceAmount = Number(invoiceAmount) + Number(transportCharges) + Number(loadUnloadCharges);

    setFormData({
      supplierName: item.supplier || "",
      invoiceNo: item.invoiceNo || "",
      invoiceDate: item.date || "",
      totalInvoiceAmount: totalInvoiceAmount,
      transportCharges: transportCharges,
      loadUnloadCharges: loadUnloadCharges,
      items: [
        {
          itemId: itemId,
          quantity: item.enteredQty || item.quantity,
          invoiceAmount: invoiceAmount,
          purchaseUom: item.enteredUom || "kg",
          conversionToKg: 1,
          amountPerProduct: item.amountPerProduct || "",
          // Ensure unitSize is populated if available (from backend response) or default to 1. 
          // Backend might not return unitSize directly if not saved explicitly or if we are relying on getRMName to show it.
          // For now, let's assume we need to calculate or fetch it. If it's saved in transaction, use it.
          unitSize: item.unitSize || (item.actualInwardQty && item.noOfUnits ? item.actualInwardQty / item.noOfUnits : 1),
          gstPercent: item.gstPercent || 0,
        },
      ],
    });
    setIsModalOpen(true);
  };

  const handleDeleteClick = (item) => {
    setConfirmDialog({
      open: true,
      title: "Confirm Delete",
      message:
        "Are you sure you want to delete this entry? This will reverse the stock addition.",
      onConfirm: () => executeDelete(item._id),
    });
  };

  const executeDelete = async (id) => {
    setConfirmDialog((prev) => ({ ...prev, open: false }));
    const success = await deleteTransaction(id);
    if (success) {
      fetchTransactions();
      fetchRawMaterials();
      setAlertInfo({
        open: true,
        title: "Deleted",
        message: "Transaction deleted successfully.",
        type: "success",
      });
    } else {
      setAlertInfo({
        open: true,
        title: "Error",
        message: "Failed to delete transaction.",
        type: "error",
      });
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!isEditMode && !formData.invoiceNo?.trim()) {
      setAlertInfo({ open: true, title: "Validation", message: "Invoice No is required.", type: "error" });
      return;
    }

    try {
      if (isEditMode) {
        // Update Single Transaction
        const item = formData.items[0];
        const res = await fetch(
          `${API_URL}/inventory/transaction/${editingId}`,
          {
            method: "PUT",
            headers: {
              "Content-Type": "application/json",
              ...getAuthHeadersWithWorkspace(),
            },
            body: JSON.stringify({
              date: formData.invoiceDate,
              supplier: formData.supplierName,
              invoiceNo: formData.invoiceNo,
              itemId: item.itemId,
              quantity: Number(item.quantity),
              amount: Number(item.invoiceAmount || 0),
              amountPerProduct: Number(item.amountPerProduct || 0),
              gstPercent: Number(item.gstPercent || 0),
              // Send charges during update too
              transportCharges: Number(formData.transportCharges || 0),
              loadUnloadCharges: Number(formData.loadUnloadCharges || 0),
            }),
          },
        );

        if (res.ok) {
          setAlertInfo({
            open: true,
            title: "Success",
            message: "Transaction updated successfully.",
            type: "success",
          });
        } else {
          throw new Error("Update failed");
        }
      } else {
        // ── Pre-flight: block duplicate invoice numbers ──
        const invoiceNoTrim = formData.invoiceNo?.trim();
        if (invoiceNoTrim) {
          const duplicateInvoice = inwardData.find(
            (t) => t.invoiceNo?.trim().toLowerCase() === invoiceNoTrim.toLowerCase()
          );
          if (duplicateInvoice) {
            setAlertInfo({
              open: true,
              title: "Duplicate Invoice",
              message: `Invoice No "${invoiceNoTrim}" already exists in this workspace (Supplier: ${duplicateInvoice.supplier || 'Unknown'}). Please use a unique invoice number.`,
              type: "error",
            });
            return;
          }
        }

        // Same flow for free inward and PO inward: one form, submit each item
        const remainingByItem = selectedPoId && poInwardSummary?.items
          ? Object.fromEntries(poInwardSummary.items.map((it) => [it.rawMaterialId, { remaining: it.remainingQty, ordered: it.orderedQty }]))
          : {};
        for (const item of formData.items) {
          if (!item.itemId || !item.quantity) continue;
          
          // Calculate quantity in the order UOM (not kg) for validation
          const qtyInOrderUOM = Number(item.quantity) * Number(item.unitSize || 1);
          
          // For PO validation, compare in order UOM
          if (selectedPoId && remainingByItem[item.itemId] != null) {
            const { remaining, ordered } = remainingByItem[item.itemId]; // Both in order UOM
            
            // Check if trying to inward more than remaining quantity
            if (qtyInOrderUOM > remaining) {
              setAlertInfo({
                open: true,
                title: "Validation Error",
                message: `Cannot inward ${qtyInOrderUOM.toFixed(2)} ${item.purchaseUom || 'units'} for ${getRMName(item.itemId)}. Only ${remaining.toFixed(2)} ${item.purchaseUom || 'units'} remaining from ordered ${ordered.toFixed(2)} ${item.purchaseUom || 'units'}.`,
                type: "error",
              });
              return;
            }
          }
          const payload = {
            supplier: formData.supplierName,
            invoiceNo: formData.invoiceNo,
            date: formData.invoiceDate,
            itemId: item.itemId,
            quantity: Number(item.quantity) * Number(item.unitSize || 1),
            purchaseUom: item.purchaseUom,
            conversionToKg: Number(item.conversionToKg),
            noOfUnits: Number(item.quantity),
            unitSize: Number(item.unitSize || 1),
            amount: Number(item.invoiceAmount || 0),
            amountPerProduct: Number(item.amountPerProduct || 0),
            gstPercent: Number(item.gstPercent || 0),
            transportCharges: Number(formData.transportCharges || 0),
            loadUnloadCharges: Number(formData.loadUnloadCharges || 0),
          };
          if (selectedPoId) payload.purchaseOrderId = selectedPoId;
          const result = await addInward(payload);
          if (!result?.ok) {
            setAlertInfo({ open: true, title: "Error", message: result?.message || "Inward failed", type: "error" });
            return;
          }
        }
        
        // Handle PO Status Change (Close/Cancel)
        if (selectedPoId && (formData.poStatus === "Cancel" || formData.poStatus === "Close")) {
             try {
                 const statusPayload = {
                     status: formData.poStatus === "Cancel" ? "cancelled" : "closed", // Backend likely expects lowercase
                     reason: formData.statusReason
                 };
                 
                 const statusRes = await fetch(`${API_URL}/purchase-orders/${selectedPoId}/status`, {
                     method: 'PUT',
                     headers: { 
                         'Content-Type': 'application/json',
                         ...getAuthHeadersWithWorkspace() 
                     },
                     body: JSON.stringify(statusPayload)
                 });
                 
                 if (!statusRes.ok) {
                     console.error("Failed to update PO status");
                 }
             } catch (err) {
                 console.error("Error updating PO status:", err);
             }
        }

        setAlertInfo({
          open: true,
          title: "Success",
          message: selectedPoId
            ? `Inward entries added.${formData.poStatus !== "Open" ? ` PO marked as ${formData.poStatus}.` : ""}`
            : "Inward entries added successfully.",
          type: "success",
        });
      }

      // Refresh Data
      fetchTransactions();
      fetchRawMaterials();
      closeModal();
    } catch (error) {
      console.error(error);
      setAlertInfo({
        open: true,
        title: "Error",
        message: "Operation failed.",
        type: "error",
      });
    }
  };

  const handlePaymentClick = (group, e) => {
    e.stopPropagation();
    setPaymentFormData({
      invoiceNo: group.invoiceNo || "",
      supplierName: group.supplier || "",
      transactionId: group.transactionId || "",
      payAmount: group.paidAmount || "",
      paymentStatus: group.paymentStatus || "Pending",
    });
    setIsPaymentModalOpen(true);
  };

  const handlePaymentSubmit = async (e) => {
    e.preventDefault();
    try {
      // Use the new backend endpoint to update payment status for all transactions in this invoice
      const res = await fetch(`${API_URL}/inventory/payment-status`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          ...getAuthHeadersWithWorkspace(),
        },
        body: JSON.stringify({
          invoiceNo: paymentFormData.invoiceNo,
          supplierName: paymentFormData.supplierName,
          transactionId: paymentFormData.transactionId,
          paidAmount: Number(paymentFormData.payAmount),
          paymentStatus: paymentFormData.paymentStatus,
        }),
      });

      if (res.ok) {
        const data = await res.json();
        setAlertInfo({
          open: true,
          title: "Success",
          message: data.message || "Payment status updated successfully.",
          type: "success",
        });
        
        setIsPaymentModalOpen(false);
        fetchTransactions(); // Refresh data
      } else {
        const error = await res.json();
        throw new Error(error.message || "Update failed");
      }
    } catch (err) {
      console.error("Payment update failed", err);
      setAlertInfo({
        open: true,
        title: "Error",
        message: err.message || "Failed to update payment status.",
        type: "error",
      });
    }
  };

  // CSV Export
  const downloadCsv = () => {
    const headers = ["Invoice No", "PO No", "Date", "Time", "Supplier", "Item Name", "Quantity", "UOM", "Amount", "Payment Status"];
    
    // Sort logic same as display
    const sortedData = [...filteredTransactions].sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));

    const data = sortedData.map(d => [
      d.invoiceNo || "-",
      d.purchaseOrder?.poNumber || "-",
      new Date(d.createdAt).toLocaleDateString("en-IN"),
      new Date(d.createdAt).toLocaleTimeString("en-IN", { hour: '2-digit', minute: '2-digit' }),
      d.supplier || "-",
      d.itemId?.name || getRMName(d.itemId),
      d.quantity,
      d.purchaseUom || "kg",
      d.amount || 0,
      d.paymentStatus || "-"
    ]);

    const csvContent = [headers.join(","), ...data.map(row => row.map(cell => `"${cell || ''}"`).join(","))].join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const link = document.createElement("a");
    const url = URL.createObjectURL(blob);
    link.setAttribute("href", url);
    link.setAttribute("download", `Inward_Report_${new Date().toISOString().split('T')[0]}.csv`);
    link.style.visibility = "hidden";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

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

  const searchLower = searchTerm.toLowerCase().trim();
  const filteredTransactions = inwardData.filter((d) => {
      // Search Filter
      const matchesSearch = !searchLower || (
        String(d.supplier || "").toLowerCase().includes(searchLower) ||
        String(d.invoiceNo || "").toLowerCase().includes(searchLower)
      );

      // Date Filter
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
  });

  const groupedByInvoice = filteredTransactions.reduce((acc, t) => {
    const key = `${t.supplier || ""}|${t.invoiceNo || ""}`;
    if (!acc[key]) {
      acc[key] = { 
        key, 
        supplier: t.supplier, 
        invoiceNo: t.invoiceNo, 
        date: t.date, 
        createdAt: t.createdAt, 
        amount: 0,
        // Capture payment info from the first transaction in group (assuming consistency)
        paymentStatus: t.paymentStatus,
        transactionId: t.transactionId,
        paidAmount: t.paidAmount,
        transportCharges: t.transportCharges,
        loadUnloadCharges: t.loadUnloadCharges,
        items: [] 
      };
    }
    acc[key].amount += Number(t.amount || 0);
    acc[key].items.push(t);
    return acc;
  }, {});
  const invoiceGroups = Object.values(groupedByInvoice).sort(
    (a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0)
  );
  const paginatedGroups = invoiceGroups.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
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

      <div className="flex flex-row items-center justify-between gap-3 mb-2">
        <div>
          <h1 className="text-lg font-semibold text-gray-900">Inward Register</h1>
          <p className="text-gray-600 text-xs">
            Track incoming stock and invoices
          </p>
        </div>
        <button
          onClick={() => {
            closeModal();
            setIsModalOpen(true);
          }}
          className="flex justify-center items-center gap-1.5 px-3 py-1 bg-brand-red text-white rounded-lg hover:bg-red-700 transition-colors text-sm font-semibold"
        >
          <Plus className="w-3.5 h-3.5" />
          Add Inward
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
         <button onClick={downloadCsv} className="inline-flex items-center justify-center w-full sm:w-auto gap-2 px-4 py-1 bg-green-600 text-white text-sm font-semibold rounded-lg hover:bg-green-700 transition-all shadow-lg shadow-green-900/20 active:scale-95 shrink-0">
            <FileDown className="w-4 h-4" />
            Export CSV
         </button>
      </div>

      <div className="bg-white rounded-xl shadow-xs border border-slate-100 overflow-hidden">
        <div className="p-1 border-b border-slate-100 flex flex-col md:flex-row gap-4 items-center justify-between bg-gray-50">
          <div className="flex gap-2 w-full md:w-auto">
            <div className="relative w-full md:w-80 group">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 group-focus-within:text-brand-red transition-colors" />
              <input
                type="text"
                placeholder="Search invoice or supplier..."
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
                {invoiceGroups.length}
              </span>{" "}
              Invoices
            </span>
          </div> */}
        </div>

        <div className="overflow-x-auto max-h-[calc(100vh-250px)] overflow-y-auto custom-scrollbar border-b border-slate-200">
          <table className="w-full table-auto text-left border-collapse">
            <thead className="sticky top-0 z-10 shadow-sm">
              <tr className="text-gray-700 text-xs">
                <th className="bg-gray-200 px-2 sm:px-4 py-2 w-10 whitespace-nowrap sticky top-0  z-20" />
                <th className="bg-gray-200 px-2 sm:px-4 py-2 min-w-[120px] whitespace-nowrap sticky top-0  z-20">Date & Time</th>
                <th className="bg-gray-200 px-2 sm:px-4 py-2 min-w-[100px] whitespace-nowrap sticky top-0  z-20">Invoice No</th>
                <th className="bg-gray-200 px-2 sm:px-4 py-2 min-w-[100px] whitespace-nowrap sticky top-0  z-20">PO No</th>
                <th className="bg-gray-200 px-2 sm:px-4 py-2 min-w-[140px] whitespace-nowrap sticky top-0  z-20">Supplier</th>
                <th className="bg-gray-200 px-2 sm:px-4 py-2 min-w-[80px] text-right whitespace-nowrap sticky top-0  z-20">Total Amount</th>
                <th className="bg-gray-200 px-2 sm:px-4 py-2 w-20 text-center whitespace-nowrap sticky top-0  z-20">Items</th>
                <th className="bg-gray-200 px-2 sm:px-4 py-2 min-w-[120px] text-center whitespace-nowrap sticky top-0  z-20">Payment Status</th>
              </tr>
            </thead>
            <tbody className="">
              {invoiceGroups.length === 0 ? (
                <tr>
                  <td colSpan="8" className="px-4 py-10 text-center text-slate-500">
                    <div className="flex flex-col items-center justify-center gap-2">
                      <div className="w-12 h-12 rounded-full bg-slate-50 flex items-center justify-center mb-2">
                        <Search className="w-6 h-6 text-slate-300" />
                      </div>
                      <p className="text-xs sm:text-sm">No inward records found.</p>
                    </div>
                  </td>
                </tr>
              ) : (
                paginatedGroups.map((group) => {
                  const isExpanded = expandedInvoices.has(group.key);
                  const firstItem = group.items[0];
                  const poNumber = firstItem?.purchaseOrder?.poNumber || "-";
                  return (
                    <Fragment key={group.key}>
                      <tr
                        className="bg-white hover:bg-slate-100 transition-colors cursor-pointer border-b border-slate-300"
                        onClick={() => toggleInvoiceExpand(group.key)}
                      >
                        <td className="border-r border-gray-200 px-2 sm:px-4 py-1 text-slate-600">
                          {isExpanded ? (
                            <ChevronDown className="w-4 h-4" />
                          ) : (
                            <ChevronRight className="w-4 h-4" />
                          )}
                        </td>
                        <td className="border-r border-gray-200 whitespace-nowrap px-2 sm:px-4 py-1 text-xs text-slate-600">
                          {formatDateTime(firstItem?.createdAt)}
                        </td>
                        <td className="border-r border-gray-200 px-2 sm:px-4 py-1 text-xs text-slate-900">
                          {group.invoiceNo || "-"}
                        </td>
                        <td className="border-r border-gray-200 px-2 sm:px-4 py-1 text-xs font-medium text-blue-600">
                          {poNumber}
                        </td>
                        <td className="border-r border-gray-200 whitespace-nowrap px-2 sm:px-4 py-1 text-xs text-slate-800">
                          {group.supplier || "-"}
                        </td>
                        <td className="border-r border-gray-200 px-2 sm:px-4 py-1 text-xs text-slate-700 text-right">
                          {group.amount != null && group.amount !== "" ? `₹${Number(group.amount).toLocaleString()}` : "-"}
                          
                          {/* Display additional charges if any */}
                          {group.transportCharges > 0 && (
                             <div className="text-[10px] text-slate-500">
                                + Transport: ₹{Number(group.transportCharges).toLocaleString()}
                             </div>
                          )}
                          {group.loadUnloadCharges > 0 && (
                             <div className="text-[10px] text-slate-500">
                                + Load/Unload: ₹{Number(group.loadUnloadCharges).toLocaleString()}
                             </div>
                          )}
                        </td>
                        <td className="border-r border-gray-200 whitespace-nowrap px-2 sm:px-4 py-1 text-xs text-slate-600 text-center">
                          {group.items.length} item{group.items.length !== 1 ? "s" : ""}
                        </td>
                        <td className="px-2 sm:px-4 py-1 text-center">
                          <button
                            onClick={(e) => handlePaymentClick(group, e)}
                            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold ring-1 ring-inset ${
                              group.paymentStatus === "Paid"
                                ? "bg-green-50 text-green-700 ring-green-600/20 hover:bg-green-100"
                                : group.paymentStatus === "Partial"
                                ? "bg-yellow-50 text-yellow-700 ring-yellow-600/20 hover:bg-yellow-100"
                                : "bg-red-50 text-red-700 ring-red-600/10 hover:bg-red-100"
                            }`}
                          >
                            <CreditCard className="w-3 h-3" />
                            {group.paymentStatus || "Update"}
                          </button>
                        </td>
                      </tr>
                      {isExpanded &&
                        group.items.map((item) => (
                          <tr
                            key={item._id}
                            className="hover:bg-slate-50 transition-colors bg-white border-b border-slate-200"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <td className="px-2 sm:px-4 py-1" />
                            <td className="px-2 sm:px-4 py-1 pl-6 text-xs text-slate-500" colSpan="3">
                              {getRMName(item.itemId)}
                              {item.noOfUnits && item.actualInwardQty && (
                                <div className="text-[10px] text-slate-400 mt-0.5">
                                  {item.noOfUnits} units × {(item.actualInwardQty / item.noOfUnits).toFixed(2)} {item.enteredUom || "kg"} = {item.actualInwardQty.toFixed(2)} {item.enteredUom || "kg"}
                                </div>
                              )}
                              {/* Payment Details */}
                              {item.transactionId && (
                                <div className="text-[10px] text-blue-600 mt-1 flex items-center gap-1">
                                  <span className="font-medium">Txn ID:</span> {item.transactionId}
                                </div>
                              )}
                              {item.paidAmount > 0 && (
                                <div className="text-[10px] text-green-600 mt-0.5">
                                  <span className="font-medium">Paid:</span> ₹{item.paidAmount.toLocaleString()}
                                </div>
                              )}
                            </td>
                            <td className="px-2 sm:px-4 py-1 text-xs font-semibold text-green-600">
                              +{item.actualInwardQty ? `${item.actualInwardQty.toFixed(2)} ${item.enteredUom || "kg"}` : `${(item.enteredQty || item.quantity).toFixed(2)} ${item.enteredUom || item.itemId?.baseUnit || "kg"}`}
                              <div className="text-[9px] text-slate-500">
                                (Stock: {item.quantity.toFixed(3)} kg)
                              </div>
                            </td>
                            <td className="px-2 sm:px-4 py-1 text-right text-xs text-slate-700 font-medium">
                                {item.amount ? `₹${item.amount.toLocaleString()}` : "-"}
                                {item.amountPerProduct && (
                                    <div className="text-[10px] text-slate-500 font-normal">
                                        (@ ₹{item.amountPerProduct}/{item.enteredUom || item.purchaseUom || "unit"})
                                    </div>
                                )}
                            </td>
                            <td className="px-2 sm:px-4 py-1 text-xs text-slate-600">
                                <div className="flex items-center justify-center gap-1">
                                    <User className="w-3 h-3 text-slate-400 shrink-0" />
                                    <span className="truncate max-w-[80px]" title={item.createdBy?.name || "System"}>
                                        {item.createdBy?.name || "System"}
                                    </span>
                                </div>
                            </td>
                            <td className="px-2 sm:px-4 py-1 text-center">
                              <div className="flex items-center justify-center gap-1">
                                <button
                                  onClick={() => handleEdit(item)}
                                  className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-blue-100 rounded-lg transition-all"
                                  title="Edit Entry"
                                >
                                  <Pencil className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  onClick={() => handleDeleteClick(item)}
                                  className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-100 rounded-lg transition-all"
                                  title="Delete Entry"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                    </Fragment>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        <Pagination
          currentPage={currentPage}
          totalPages={Math.ceil(invoiceGroups.length / itemsPerPage)}
          onPageChange={setCurrentPage}
          itemsPerPage={itemsPerPage}
          totalItems={invoiceGroups.length}
        />
      </div>

      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="absolute inset-0 backdrop-blur-xs bg-black/50 transition-opacity"
            onClick={closeModal}
          ></div>

          <div className="relative w-full max-w-lg lg:max-w-5xl bg-white rounded-2xl shadow-2xl overflow-hidden animate-[scale_0.2s_ease-out]">
            <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
              <div>
                <h3 className="text-lg font-bold text-slate-900">
                  {isEditMode ? "Edit Inward Entry" : "Add Inward Entry"}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  {isEditMode
                    ? "Modify transaction details."
                    : "Record new stock arrival."}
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
              onSubmit={handleSubmit}
              className="p-4 space-y-3 max-h-[60vh] overflow-y-auto"
            >
              {/* Purchase Order (optional) – selecting PO auto-fills supplier and items */}
              {!isEditMode && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {/* Purchase Order (optional) */}
                  <div className="max-w-full">
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Purchase Order (optional)</label>
                    <select
                      value={selectedPoId}
                      onChange={(e) => onSelectPO(e.target.value)}
                      className="block w-full text-xs rounded-lg border border-slate-200 bg-white px-3 py-2 pr-8 text-slate-900 focus:border-brand-red focus:ring-1 focus:ring-brand-red focus:outline-none h-[34px]"
                    >
                      <option value="">Select PO (Optional)</option>
                      {pendingPOs.map((po) => (
                        <option key={po._id} value={po._id}>
                          {po.poNumber} – {po.supplierSnapshot?.name || po.supplier?.name || ""}
                        </option>
                      ))}
                    </select>
                    {selectedPoId && poInwardSummary && (
                      <p className="text-[10px] text-slate-500 mt-0.5 truncate">Auto-filled from PO.</p>
                    )}
                  </div>

                   {/* Entry Time */}
                   <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">Entry Time</label>
                        <input
                            type="text"
                            readOnly
                            value={modalTimestamp}
                            className="block w-full text-xs font-medium rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-slate-600 cursor-not-allowed focus:outline-none h-[34px]"
                        />
                    </div>
                     {/* Entered By */}
                     <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">Entered By</label>
                        <div className="flex items-center gap-2 px-3 border border-slate-200 bg-slate-50 rounded-lg h-[34px]">
                            <div className="w-4 h-4 rounded-full bg-brand-red/10 flex items-center justify-center text-[9px] font-bold text-brand-red shrink-0">
                                {currentUser?.username?.[0]?.toUpperCase() || 'U'}
                            </div>
                            <span className="text-xs font-medium text-slate-700 truncate">
                                {currentUser?.username || 'Unknown User'}
                            </span>
                        </div>
                    </div>
                </div>
              )}

              {/* PO Status Dropdown (Only when PO selected) */}
              {selectedPoId && (
                <div className="bg-blue-50/50 p-2 rounded-lg border border-blue-100 flex items-center gap-4">
                  <span className="text-xs font-semibold text-slate-700">PO Status:</span>
                  <div className="flex items-center gap-4">
                      {["Open", "Close", "Cancel"].map(status => (
                        <label key={status} className="flex items-center gap-1.5 cursor-pointer">
                          <input
                            type="radio"
                            name="poStatus"
                            value={status}
                            checked={formData.poStatus === status}
                            onChange={(e) => {
                                const newStatus = e.target.value;
                                if (newStatus !== "Open") {
                                    setTempStatus(newStatus);
                                    setIsReasonModalOpen(true);
                                } else {
                                    setFormData({ ...formData, poStatus: "Open", statusReason: "" });
                                }
                            }}
                            className={`
                                w-3.5 h-3.5 cursor-pointer
                                appearance-none
                                rounded-full
                                border border-slate-400
                                bg-white
                                checked:border-transparent
                                checked:bg-brand-red
                                ${status === "Cancel" ? "checked:bg-red-600" : ""}
                                ${status === "Close" ? "checked:bg-green-600" : ""}
                                relative
                                before:content-['']
                                before:absolute
                                before:top-1/2
                                before:left-1/2
                                before:w-1.5
                                before:h-1.5
                                before:-translate-x-1/2
                                before:-translate-y-1/2
                                before:rounded-full
                                before:bg-white
                                before:opacity-0
                                checked:before:opacity-100
                            `}
                            />

                          <span className={`text-xs font-medium ${status === "Cancel" ? "text-red-700" : status === "Close" ? "text-green-700" : "text-slate-700"}`}>
                            {status}
                          </span>
                        </label>
                      ))}
                  </div>
                   {formData.statusReason && (formData.poStatus === "Close" || formData.poStatus === "Cancel") && (
                      <span className="text-[10px] text-slate-500 italic max-w-[200px] truncate">
                        Reason: {formData.statusReason}
                      </span>
                   )}
                </div>
              )}

              {/* Header Details – same form for free and PO inward */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Supplier Name <span className="text-red-500">*</span></label>
                  {selectedPoId ? (
                    <input
                      type="text"
                      readOnly
                      value={formData.supplierName}
                      className="block w-full text-sm rounded-lg border border-slate-200 bg-slate-100 px-3 py-1.5 text-slate-700 cursor-not-allowed"
                    />
                  ) : (
                    <select
                      required
                      value={formData.supplierName}
                      onChange={(e) => setFormData({ ...formData, supplierName: e.target.value })}
                      className="block w-full text-sm rounded-lg border border-slate-200 bg-white px-3 py-1.5 pr-8 text-slate-900 focus:border-brand-red focus:ring-1 focus:ring-brand-red focus:outline-none"
                    >
                      <option value="">Select Supplier</option>
                      {suppliers.map((s) => (
                        <option key={s._id} value={s.name}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
                <InputGroup
                  label="Invoice No"
                  required
                  value={formData.invoiceNo}
                  onChange={(e) =>
                    setFormData({ ...formData, invoiceNo: e.target.value })
                  }
                  placeholder="e.g. INV-2024-001"
                />
                <InputGroup
                label="Invoice Date"
                type="date"
                required
                value={formData.invoiceDate}
                onChange={(e) =>
                  setFormData({ ...formData, invoiceDate: e.target.value })
                }
              />
              </div>

              {/* Items Section */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-semibold text-slate-700">
                    {isEditMode ? "Item Details" : "Items Received"}
                  </label>
                  {!isEditMode && !selectedPoId && (
                    <button
                      type="button"
                      onClick={handleAddItem}
                      className="text-xs text-brand-red font-semibold hover:text-red-700 flex items-center gap-1"
                    >
                      <Plus className="w-3 h-3" /> Add Item
                    </button>
                  )}
                </div>

                {formData.items.map((item, index) => (
                  <div
                    key={index}
                    className="space-y-3 bg-slate-50 p-1 rounded-lg border border-slate-100"
                  >
                    {!isEditMode && (
                      <h4 className="text-sm underline text-red-600 font-semibold text-left">
                        Item {index + 1}
                      </h4>
                    )}
                    {selectedPoId ? (
                        /* Read-only view for PO items */
                        <div className="grid grid-cols-1 md:grid-cols-8 gap-3 items-start">
                            <div className="md:col-span-1">
                                <label className="block text-xs font-semibold text-slate-700 mb-1">Item</label>
                                <input
                                type="text"
                                readOnly
                                value={getRMName(item.itemId)}
                                className="block w-full text-sm rounded-lg border border-slate-200 bg-slate-100 px-3 py-1.5 text-slate-700 cursor-not-allowed"
                                />
                            </div>
                            
                            <div className="md:col-span-1">
                                <label className="block text-xs font-semibold text-slate-700 mb-1">Purchase UOM</label>
                                <input type="text" readOnly value={item.purchaseUom || "kg"} className="block w-full text-sm rounded-lg border border-slate-200 bg-slate-100 px-3 py-1.5 text-slate-700 cursor-not-allowed" />
                            </div>

                            <div className="md:col-span-1">
                                <label className="block text-xs font-semibold text-slate-700 mb-1">Ordered Qty</label>
                                <input type="text" readOnly value={`${(item.orderedQty || 0).toFixed(2)} ${item.unit || 'kg'}`} className="block w-full text-sm rounded-lg border border-slate-200 bg-slate-100 px-3 py-1.5 text-slate-700 cursor-not-allowed" />
                            </div>

                             {/* Col 4: No of Units (Editable) */}
                             <div className="md:col-span-1">
                                <InputGroup
                                    label="No. of Units"
                                    type="number"
                                    step="any"
                                    required
                                    value={item.quantity}
                                    onChange={(e) =>
                                        handleItemChange(index, "quantity", e.target.value)
                                    }
                                    placeholder="e.g. 10"
                                />
                             </div>

                             <div className="md:col-span-1">
                                <InputGroup
                                    label={`Size/(${item.purchaseUom || "units"})`}
                                    type="number"
                                    step="any"
                                    required
                                    value={item.unitSize}
                                    onChange={(e) =>
                                        handleItemChange(index, "unitSize", e.target.value)
                                    }
                                    placeholder="e.g. 500"
                                />
                            </div>

                             {/* Col 5: Amount Per Product (Editable even in PO Inward) */}
                             <div className="md:col-span-1">
                                <InputGroup
                                    label="Amount/Product"
                                    type="number"
                                    step="any"
                                    value={item.amountPerProduct}
                                    onChange={(e) =>
                                        handleItemChange(index, "amountPerProduct", e.target.value)
                                    }
                                    placeholder="0.00"
                                />
                             </div>

                            {/* Col 6: GST % */}
                            <div className="md:col-span-1">
                                <InputGroup
                                    label="GST %"
                                    type="number"
                                    step="any"
                                    readOnly
                                    value={item.gstPercent}
                                    placeholder="0"
                                    className="bg-slate-100 cursor-not-allowed"
                                />
                             </div>

                             {/* Col 7: Total Amount (Calculated) */}
                             <div className="md:col-span-1">
                                <InputGroup
                                    label="Total Price"
                                    type="number"
                                    readOnly
                                    value={item.invoiceAmount}
                                    placeholder="0"
                                    className="bg-slate-100 cursor-not-allowed"
                                />
                             </div>
                        </div>
                    ) : (
                        /* Editable Layout for Manual Entry */
                        <div className="grid grid-cols-1 md:grid-cols-8 gap-3 items-start">
                             {/* Col 1: Item Select */}
                             <div className="md:col-span-2">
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
                                    <option key={rm._id || rm.id} value={rm._id || rm.id}>
                                        {rm.name}
                                    </option>
                                    ))}
                                </SelectGroup>
                             </div>

                             {/* Col 2: Purchase UOM */}
                             <div className="md:col-span-1">
                                {item.itemId ? (
                                    <SelectGroup
                                        label="Purchase UOM"
                                        required
                                        value={item.purchaseUom}
                                        onChange={(e) =>
                                        handleItemChange(index, "purchaseUom", e.target.value)
                                        }
                                    >
                                        {(() => {
                                        const rm = rawMaterials.find(
                                            (r) => (r._id || r.id) === item.itemId,
                                        );
                                        if (!rm) return <option value="">-</option>;

                                        if (!rm.purchaseUoms || rm.purchaseUoms.length === 0) {
                                            return (
                                            <option value={rm.baseUnit || "kg"}>
                                                {rm.baseUnit || "kg"}
                                            </option>
                                            );
                                        }

                                        return rm.purchaseUoms.map((p, i) => (
                                            <option key={i} value={p.unit}>
                                            {p.unit}
                                            {p.conversionToKg && p.conversionToKg !== 1
                                                ? ` (1 = ${p.conversionToKg} kg)`
                                                : ""}
                                            </option>
                                        ));
                                        })()}
                                    </SelectGroup>
                                ) : (
                                    <div className="opacity-50 pointer-events-none">
                                         <label className="block text-xs font-semibold text-slate-700 mb-1">Purchase UOM <span className="text-red-500">*</span></label>
                                         <select disabled className="block w-full text-sm rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-slate-500"><option>-</option></select>
                                    </div>
                                )}
                             </div>

                             {/* Col 3: No of Units */}
                             <div className="md:col-span-1">
                                <InputGroup
                                    label="No. of Units"
                                    type="number"
                                    step="any"
                                    required
                                    value={item.quantity}
                                    onChange={(e) =>
                                    handleItemChange(index, "quantity", e.target.value)
                                    }
                                    placeholder="e.g. 10"
                                />
                             </div>

                             {/* Col 4: Unit Size */}
                             <div className="md:col-span-1">
                                <InputGroup
                                    label={`Size/(${item.purchaseUom || "units"})`}
                                    type="number"
                                    step="any"
                                    required
                                    value={item.unitSize}
                                    onChange={(e) =>
                                        handleItemChange(index, "unitSize", e.target.value)
                                    }
                                    placeholder="e.g. 500"
                                />
                             </div>

                             {/* Col 5: Amount Per Product */}
                             <div className="md:col-span-1">
                                <InputGroup
                                    label="Amount/Product"
                                    type="number"
                                    step="any"
                                    value={item.amountPerProduct}
                                    onChange={(e) =>
                                        handleItemChange(index, "amountPerProduct", e.target.value)
                                    }
                                    placeholder="0.00"
                                />
                             </div>

                            {/* Col 6: GST % */}
                            <div className="md:col-span-1">
                                <InputGroup
                                    label="GST %"
                                    type="number"
                                    step="any"
                                    readOnly
                                    value={item.gstPercent}
                                    placeholder="0"
                                    className="bg-slate-100 cursor-not-allowed"
                                />
                             </div>

                             {/* Col 7: Total Amount */}
                             <div className="md:col-span-1">
                                <InputGroup
                                    label="Total Price"
                                    type="number"
                                    readOnly
                                    value={item.invoiceAmount}
                                    placeholder="0"
                                    className="bg-slate-100 cursor-not-allowed"
                                />
                             </div>
                        </div>
                    )}

                    {/* Show calculated total in kg */}
                    {item.quantity && item.unitSize && item.conversionToKg && (
                      <div className="bg-green-50 border border-green-200 rounded-lg p-2 text-center flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-4 flex-wrap">
                        <span className="text-xs text-green-700 font-medium whitespace-nowrap">
                          {item.quantity} units × {item.unitSize}{" "}
                          {item.purchaseUom} ={" "}
                          {(
                            Number(item.quantity) * Number(item.unitSize)
                          ).toFixed(2)}{" "}
                          {item.purchaseUom}
                        </span>
                        
                        <div className="flex items-center gap-1">
                            <span className="text-xs text-green-700 font-medium whitespace-nowrap">
                            Stock Addition:{" "}
                            </span>
                            <span className="text-sm font-bold text-green-800 whitespace-nowrap">
                            {(
                                Number(item.quantity) *
                                Number(item.unitSize) *
                                Number(item.conversionToKg)
                            ).toFixed(3)}{" "}
                            kg
                            </span>
                        </div>
                      </div>
                    )}

                    {!isEditMode && !selectedPoId && formData.items.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleRemoveItem(index)}
                        className="w-full md:w-auto text-sm font-semibold text-red-600 hover:text-red-700 py-1.5 px-3 rounded-lg hover:bg-red-50 transition-colors flex items-center justify-center gap-2"
                      >
                        <Trash2 className="w-4 h-4" /> Remove This Item
                      </button>
                    )}
                  </div>
                ))}
              </div>

              {!isEditMode && !selectedPoId && (
                <button
                  type="button"
                  onClick={handleAddItem}
                  className="w-full md:w-auto flex items-center justify-center gap-2 text-sm font-semibold text-brand-red hover:text-red-700 py-2 px-4 rounded-lg hover:bg-red-50 transition-colors"
                >
                  <Plus className="w-4 h-4" /> Add Another Item
                </button>
              )}

               {/* Charges & Totals (Moved Below Items) */}
               <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-slate-50 p-3 rounded-lg border border-slate-100 mt-4">
                  <InputGroup
                    label="Transport Charges (₹)"
                    type="number"
                    min="0"
                    step="any"
                    value={formData.transportCharges}
                    onChange={(e) => handleChargeChange('transportCharges', e.target.value)}
                    placeholder="e.g. 500"
                  />
                  <InputGroup
                    label="Load/Unload Charges (₹)"
                    type="number"
                    min="0"
                    step="any"
                    value={formData.loadUnloadCharges}
                    onChange={(e) => handleChargeChange('loadUnloadCharges', e.target.value)}
                    placeholder="e.g. 200"
                  />
                  
                  <InputGroup
                    label="Total Invoice Amount (₹)"
                    type="number"
                    min="0"
                    step="any"
                    readOnly
                    value={formData.totalInvoiceAmount}
                    placeholder="Auto-calculated"
                    className="bg-slate-200 cursor-not-allowed font-bold"
                  />
              </div>

              <div className="pt-2 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={closeModal}
                  className="px-4 py-2 text-sm font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 hover:text-slate-900 transition-all shadow-sm"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!formData.totalInvoiceAmount || Number(formData.totalInvoiceAmount) <= 0}
                  className="px-4 py-2 text-sm font-semibold text-white bg-brand-red rounded-lg shadow-lg shadow-red-900/20 hover:bg-red-700 hover:shadow-red-900/30 transition-all active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:bg-brand-red"
                >
                  {isEditMode ? "Update Entry" : "Save Inward"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Reason Modal for PO Closure/Cancellation */}
      {isReasonModalOpen && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
             <div className="absolute inset-0 bg-black/50" onClick={() => setIsReasonModalOpen(false)}></div>
             <div className="relative w-full max-w-sm bg-white rounded-xl shadow-2xl overflow-hidden animate-[scale_0.2s_ease-out] p-4">
                <h3 className="text-lg font-bold text-slate-900 mb-2">
                    {tempStatus === "Cancel" ? "Cancel Purchase Order" : "Close Purchase Order"}
                </h3>
                <p className="text-xs text-slate-500 mb-3">
                    Please provide a reason for {tempStatus === "Cancel" ? "cancelling" : "closing"} this PO. This action cannot be undone.
                </p>
                <textarea
                    autoFocus
                    className="w-full text-sm border border-slate-200 rounded-lg p-2 focus:outline-none focus:border-brand-red focus:ring-1 focus:ring-brand-red min-h-[80px]"
                    placeholder="Enter reason here..."
                    value={formData.statusReason}
                    onChange={(e) => setFormData({ ...formData, statusReason: e.target.value })}
                />
                 <div className="flex justify-end gap-2 mt-4">
                    <button 
                        onClick={() => {
                            setIsReasonModalOpen(false);
                            setFormData({ ...formData, poStatus: "Open", statusReason: "" }); // Revert if cancelled
                        }}
                        className="px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 rounded-lg border border-transparent"
                    >
                        Back
                    </button>
                    <button 
                        onClick={() => {
                             if (!formData.statusReason.trim()) {
                                 alert("Reason is required.");
                                 return;
                             }
                             setFormData({ ...formData, poStatus: tempStatus });
                             setIsReasonModalOpen(false);
                        }}
                        className="px-3 py-1.5 text-xs font-semibold text-white bg-brand-red rounded-lg hover:bg-red-700"
                    >
                        Confirm {tempStatus}
                    </button>
                 </div>
             </div>
        </div>
      )}

      {/* Payment Status Modal */}
      {isPaymentModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-black/50 transition-opacity"
            onClick={() => setIsPaymentModalOpen(false)}
          ></div>

          <div className="relative w-full max-w-md bg-white rounded-2xl shadow-2xl overflow-hidden animate-[scale_0.2s_ease-out]">
            <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
              <div>
                <h3 className="text-lg font-bold text-slate-900">Update Payment Status</h3>
                <p className="text-xs text-slate-500 mt-0.5">Record payment details for this invoice.</p>
              </div>
              <button
                onClick={() => setIsPaymentModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 hover:bg-slate-100 p-2 rounded-lg transition-colors"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handlePaymentSubmit} className="p-4 space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                   <label className="block text-xs font-semibold text-slate-700 mb-1">Invoice No</label>
                   <input
                     type="text"
                     readOnly
                     value={paymentFormData.invoiceNo}
                     className="block w-full text-sm rounded-lg border border-slate-200 bg-slate-100 px-3 py-1.5 text-slate-700 cursor-not-allowed"
                   />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Supplier</label>
                  <input
                    type="text"
                    readOnly
                    value={paymentFormData.supplierName}
                    className="block w-full text-sm rounded-lg border border-slate-200 bg-slate-100 px-3 py-1.5 text-slate-700 cursor-not-allowed"
                  />
                </div>
              </div>

               <InputGroup
                label="Transaction ID / Reference No"
                value={paymentFormData.transactionId}
                onChange={(e) => setPaymentFormData({ ...paymentFormData, transactionId: e.target.value })}
                placeholder="e.g. UPI-1234567890"
              />

              <div className="grid grid-cols-2 gap-4">
                <InputGroup
                  label="Pay Amount (₹)"
                  type="number"
                  min="0"
                  step="any"
                  value={paymentFormData.payAmount}
                  onChange={(e) => setPaymentFormData({ ...paymentFormData, payAmount: e.target.value })}
                  placeholder="0.00"
                />
                
                <SelectGroup
                  label="Payment Status"
                  value={paymentFormData.paymentStatus}
                  onChange={(e) => setPaymentFormData({ ...paymentFormData, paymentStatus: e.target.value })}
                >
                  <option value="Pending">Pending</option>
                  <option value="Partial">Partial</option>
                  <option value="Paid">Paid</option>
                </SelectGroup>
              </div>

              <div className="pt-2 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setIsPaymentModalOpen(false)}
                  className="px-4 py-2 text-sm font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-all"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-sm font-semibold text-white bg-brand-red rounded-lg shadow-lg shadow-red-900/20 hover:bg-red-700 transition-all"
                >
                  Update Payment
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

function InputGroup({ label, required = false, type = "text", className = "", ...props }) {
  return (
    <div>
      <label className="block text-xs font-semibold text-slate-700 mb-1">
        {label} {required && <span className="text-red-500">*</span>}
      </label>
      <input
        type={type}
        required={required}
        className={`block w-full text-sm rounded-lg border border-slate-200 px-3 py-1.5 text-slate-900 placeholder:text-slate-400 focus:border-brand-red focus:ring-1 focus:ring-brand-red focus:outline-none transition-all shadow-sm hover:border-slate-300 ${className} ${!className.includes('bg-') ? 'bg-white' : ''}`}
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
