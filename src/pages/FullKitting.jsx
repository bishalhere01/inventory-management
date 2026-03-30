import { useState, useEffect } from "react"; 
import { useStore } from "../store";
import {
  Calculator,
  ChevronRight,
  ChevronDown,
  Box,
  ArrowRight,
  History,
  Calendar,
  Trash2,
  CheckCircle,
  Printer,
  X,
  AlertTriangle,
} from "lucide-react";
import AlertModal from "../components/AlertModal";
import FullKittingToolbar from "../components/FullKittingToolbar";
import QRCode from "react-qr-code";

// QR Code Modal Component
const QRModal = ({ isOpen, onClose, data }) => {
  if (!isOpen || !data) return null;

  const { batchId, fgName, bomName, quantity, date, ingredients } = data;
  const qty = parseInt(quantity) || 0;
  
  // Generate array for iteration
  // Generate array for iteration
  const items = Array.from({ length: qty }, (_, i) => i + 1);

  // Calculate Batch Weight (Per Unit)
  const batchWeight = (ingredients || []).reduce((sum, item) => {
    let q = Number(item.qty) || 0;
    const uom = (item.uom || '').toLowerCase();
    if (uom === 'g' || uom === 'ml' || uom === 'gram') q /= 1000;
    // item.qty is per unit, so we just sum it up for 1 unit/batch
    return sum + q;
  }, 0).toFixed(3);

  const handlePrint = () => {
    const printContent = document.getElementById("printable-qr-area");
    const windowUrl = window.location.href;
    const windowName = "Print QR Codes";
    const printWindow = window.open(windowUrl, windowName, 'height=600,width=800');
    
    if (printWindow) {
      printWindow.document.write('<html><head><title>Print QR Codes</title>');
      printWindow.document.write('<link href="https://cdn.jsdelivr.net/npm/tailwindcss@2.2.19/dist/tailwind.min.css" rel="stylesheet">'); 
      printWindow.document.write(`
        <style>
          @media print {
            @page { size: 50mm 70mm; margin: 0; }
            body { margin: 0; padding: 0; }
            .grid { display: block !important; }
            .avoid-break { 
              break-inside: avoid; 
              page-break-after: always;
              width: 50mm;
              height: 65mm;
              max-height: 65mm;
              overflow: hidden;
              display: flex;
              flex-direction: column;
              align-items: center;
              justify-content: center;
              border: none !important;
              padding: 1px 2px;
              box-sizing: border-box;
            }
            .avoid-break .label-top {
              font-size: 7pt;
              font-weight: 700;
              text-align: center;
              line-height: 1.2;
              margin-bottom: 1mm;
            }
            .avoid-break .label-sub {
              font-size: 6pt;
              text-align: center;
              line-height: 1.2;
              margin-bottom: 2mm;
            }
            .avoid-break .qr-wrap {
              margin: 0;
              padding: 0;
            }
            .avoid-break .label-id {
              font-size: 6.5pt;
              font-weight: 700;
              text-align: center;
              margin-top: 1.5mm;
              line-height: 1.2;
            }
            .avoid-break .label-date {
              font-size: 5.5pt;
              text-align: center;
              line-height: 1.2;
            }
            .avoid-break .label-weight {
              font-size: 5.5pt;
              font-weight: 600;
              text-align: center;
              margin-top: 0.5mm;
              line-height: 1.2;
            }
          }
        </style>
      `);
      printWindow.document.write('</head><body class="p-8">');
      printWindow.document.write(printContent.innerHTML);
      printWindow.document.write('</body></html>');
      
      printWindow.document.close();
      printWindow.focus();
      
      // Delay to allow styles to load
      setTimeout(() => {
        printWindow.print();
        printWindow.close();
      }, 500);
    }
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/50" onClick={onClose}></div>
      <div className="relative w-full max-w-4xl bg-white rounded-2xl shadow-xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50">
          <div>
            <h3 className="text-lg font-bold text-slate-900">Batch QR Codes</h3>
            <p className="text-sm text-slate-500">
              Generated {qty} QR codes for Batch {batchId}
            </p>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-slate-200 rounded-full transition-colors">
            <X className="w-5 h-5 text-slate-500" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-6 bg-slate-100">
             {/* Printable Area */}
             <div id="printable-qr-area" className="bg-white p-6 rounded-xl shadow-sm border border-slate-200">
                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
                    {items.map((num) => (
                        <div key={num} className="avoid-break flex flex-col items-center p-4 border-2 border-dashed border-slate-200 rounded-lg bg-white">
                            <div className="mb-2 text-center">
                                <span className="label-top block text-xs uppercase text-slate-600 font-bold tracking-wider">{bomName}</span>
                                <span className="label-sub block text-[10px] font-medium text-slate-500 leading-tight mt-0.5">{fgName}</span>
                            </div>
                            <div className="qr-wrap p-2 bg-white rounded">
                                <QRCode 
                                    value={`${window.location.protocol}//${window.location.host}/scan-public/${data._id}`}  
                                    size={80}
                                    level="M"
                                    style={{ height: '94px' }}
                                />
                            </div>
                            <div className="mt-2 text-center">
                                <span className="label-id block text-xs font-mono font-bold text-slate-600">{batchId}-{String(num).padStart(3, '0')}</span>
                                <span className="label-date block text-[12px] text-slate-400">{date}</span>
                                <span className="label-weight block text-[12px] text-slate-500 font-medium mt-0.5">{batchWeight} kg</span>
                            </div>
                        </div>
                    ))}
                </div>
             </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-slate-100 bg-white flex justify-end gap-3">
          <button
            onClick={onClose}
            className="px-4 py-2 text-sm font-semibold text-slate-600 hover:text-slate-800 hover:bg-slate-100 rounded-lg transition-colors"
          >
             Close
          </button>
          <button
            onClick={handlePrint}
            className="px-4 py-2 bg-slate-900 hover:bg-black text-white text-sm font-semibold rounded-lg shadow-lg shadow-slate-900/20 flex items-center gap-2"
          >
            <Printer className="w-4 h-4" />
            Print QR Codes
          </button>
        </div>
      </div>
    </div>
  );
};

export default function FullKitting() {
  const {
    finishedGoods,
    setFinishedGoods,
    setRawMaterials,
    getRMName,
    allocateStock,
    issueBatch,
    productionData,
    setProductionData,
    cancelProduction,
    getAuthHeaders,
    getAuthHeadersWithWorkspace,
    currentWorkspace,
    API_URL,
    stockData,
    setStockData,
  } = useStore();

  // State for all BOMs
  const [allBOMs, setAllBOMs] = useState([]);
  const [selectedBOMId, setSelectedBOMId] = useState("");

  const fetchFullKittingData = async () => {
    if (!currentWorkspace) return;
    try {
      const headers = getAuthHeadersWithWorkspace();

      // 1. Fetch Issuance Page Data (Returns StockMap, RawMaterials, BOMs, ProductionBatches)
      const issuanceRes = await fetch(`${API_URL}/inventory/issuance-page-data`, { headers });
      if (issuanceRes.ok) {
        const data = await issuanceRes.json();
        setRawMaterials(data.rawMaterials || []);
        setAllBOMs(data.boms || []);
        setProductionData(data.productionBatches || []);
        setStockData(data.stockMap || {});
      }

      // 2. Fetch Finished Goods (Not in issuance data)
      const fgRes = await fetch(`${API_URL}/finished-goods`, { headers });
      if (fgRes.ok) {
        setFinishedGoods(await fgRes.json());
      }
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    if (currentWorkspace) {
      fetchFullKittingData();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentWorkspace]);

  const [quantity, setQuantity] = useState("");

  // QR Modal State
  const [showQRModal, setShowQRModal] = useState(false);
  const [qrModalData, setQrModalData] = useState(null);
  
  // Scanning State
  const [scanInput, setScanInput] = useState("");
  
  const handleScan = async (e) => {
      if (e.key === 'Enter') {
          e.preventDefault();
          let code = scanInput.trim();
          setScanInput(""); // Clear immediately
          
          let targetUid = null;

          // Try Parsing URL first
          if (code.includes("scan_uid=")) {
              try {
                  const urlObj = new URL(code); // Works if it's a full URL
                  targetUid = urlObj.searchParams.get("scan_uid");
              } catch (e) {
                  // Fallback for partial string
                  const match = code.match(/scan_uid=([^&]*)/);
                  if (match) targetUid = match[1];
              }
          } 
          // Try Parsing JSON (Legacy/Direct)
          else if (code.startsWith("{")) {
              try {
                  const parsed = JSON.parse(code);
                  if (parsed.uid) targetUid = parsed.uid;
              } catch (e) { /* ignore */ }
          }
           // Direct ID fallback? (Assuming 24 char hex)
          else if (code.length === 24 && /^[0-9a-fA-F]{24}$/.test(code)) {
              targetUid = code;
          }

          if (targetUid) {
                  // Issue 1 unit
                  const result = await issueBatch(targetUid, 1);
                  if (result && result.success) {
                      setAlertState({
                          isOpen: true,
                          title: "Issued Successfully",
                          message: `Successfully issued 1 unit (Batch ID: ${targetUid.slice(-6)}).`,
                          type: "success"
                      });
                      await fetchFullKittingData(); // Refresh to update counts
                  } else {
                      setAlertState({
                          isOpen: true,
                          title: "Issue Failed",
                          message: result?.message || "Could not issue transaction.",
                          type: "error"
                      });
                  }
          } else {
               setAlertState({
                  isOpen: true,
                  title: "Invalid Scan",
                  message: "Could not identify a valid Batch ID from the scan.",
                  type: "error"
              });
          }
      }
  };

  // Handle URL Scan Params (Mobile Scan Logic) - Added after handleScan to ensure cleaner flow
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const scanUid = params.get("scan_uid");
    
    if (scanUid) {
        // Auto-scan logic
        const autoIssue = async () => {
             const result = await issueBatch(scanUid, 1);
             if (result && result.success) {
                  setAlertState({
                      isOpen: true,
                      title: "Scan Successful",
                      message: `Successfully issued 1 unit from mobile scan.`,
                      type: "success"
                  });
                  await fetchFullKittingData();
             } else {
                  setAlertState({
                      isOpen: true,
                      title: "Scan Failed",
                      message: result?.message || "Could not issue transaction.",
                      type: "error"
                  });
             }
             // Clean URL
             window.history.replaceState({}, document.title, window.location.pathname);
        };
        autoIssue();
    }
  }, []);


  // Alert & Confirm States
  const [alertState, setAlertState] = useState({
    isOpen: false,
    title: "",
    message: "",
    type: "success",
  });
  const [confirmState, setConfirmState] = useState({
    isOpen: false,
    title: "",
    message: "",
    data: null,
  });

  // Issue Modal State
  const [isIssueModalOpen, setIsIssueModalOpen] = useState(false);
  const [selectedBatch, setSelectedBatch] = useState(null);
  const [issueQty, setIssueQty] = useState("");
  const [isSubmittingIssue, setIsSubmittingIssue] = useState(false);
  const [isSubmittingPlan, setIsSubmittingPlan] = useState(false);

  // Tab state for production history
  const [historyTab, setHistoryTab] = useState("active");
  const [searchTerm, setSearchTerm] = useState("");

  const handleExport = ({ startDate, endDate }) => {
    // Determine source data based on active tab
    // Treat "Issued" as "Completed"
    const sourceData = historyTab === "active" 
        ? productionData.filter(p => p.status !== "Completed" && p.status !== "Issued") 
        : productionData.filter(p => p.status === "Completed" || p.status === "Issued");

    if (!startDate || !endDate) {
        alert("Please select both start and end dates.");
        return;
    }

    const start = new Date(startDate);
    start.setHours(0, 0, 0, 0);
    const end = new Date(endDate);
    end.setHours(23, 59, 59, 999);

    const filtered = sourceData.filter(item => {
        const itemDate = new Date(item.createdAt);
        return itemDate >= start && itemDate <= end;
    });

    if (filtered.length === 0) {
        alert("No records found for the selected date range.");
        return;
    }

    // CSV Generation
    const headers = [
        "Date", 
        "Batch ID", 
        "Product Name", 
        "Recipe (BOM)", 
        "Created By", 
        "Lot Qty", 
        "Issued Qty", 
        "Returned Qty", 
        "Pending Qty", 
        "Status"
    ];

    const rows = filtered.map(item => {
        const pending = item.quantity - (item.issuedQty || 0) + (item.returnedQty || 0);
        return [
            new Date(item.createdAt).toLocaleDateString('en-GB'),
            `BTH-${(item._id || '').slice(-6).toUpperCase()}`,
            `"${item.fgName || ''}"`, // Quote strings that might have commas
            `"${item.bomName || ''}"`, 
            `"${item.createdBy?.name || 'System'}"`,
            item.quantity,
            item.issuedQty || 0,
            item.returnedQty || 0,
            pending > 0 ? pending : 0,
            item.status
        ].join(",");
    });

    const csvContent = "data:text/csv;charset=utf-8," + [headers.join(","), ...rows].join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `production_${historyTab}_${startDate}_to_${endDate}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Helper function to display status (Issued shows as Completed)
  const getDisplayStatus = (status) => {
    return status === "Issued" ? "Completed" : status;
  };

  // Main Tab State (Full Kitting vs Production History)
  const [activeMainTab, setActiveMainTab] = useState("kitting");

  // Expanded rows for production history
  const [expandedRows, setExpandedRows] = useState(new Set());

  const toggleRowExpand = (logId) => {
    const newExpanded = new Set(expandedRows);
    if (newExpanded.has(logId)) {
      newExpanded.delete(logId);
    } else {
      newExpanded.add(logId);
    }
    setExpandedRows(newExpanded);
  };

  // Selected BOM Object
  const selectedBOMObject = allBOMs.find(b => b._id === selectedBOMId);

  // Derive Linked FG from Selected BOM
  const selectedFGId = selectedBOMObject?.connectedFG?._id || selectedBOMObject?.connectedFG;
  const selectedFG = finishedGoods.find(
    (f) => f._id === selectedFGId || f.id == selectedFGId,
  );
  
  // Available BOMs (For consistency in display logic if we wanted to show others, but here we just focus on selected)
  const availableBOMs = selectedBOMObject ? [selectedBOMObject] : [];

  
  // Ingredients from selected BOM
  const selectedBOM = selectedBOMObject?.ingredients || [];

  // Output yield from selected BOM
  const selectedOutputYield = selectedBOMObject?.outputYield || { qty: 1, uom: "kg" };
  const totalOutputQty = selectedOutputYield && quantity ? (parseFloat(quantity) * (selectedOutputYield.qty || 1)).toFixed(2) : null;
  const totalOutputUom = selectedOutputYield?.uom || "kg";

  const handleProcessProduction = () => {
    if (!selectedFG || !quantity || !selectedBOM) return;

    // Output yield is already calculated in selectedOutputYield derived state
    const oq = selectedOutputYield?.qty ?? 1;
    const ou = selectedOutputYield?.uom ?? "kg";
    const totalOut = (parseFloat(quantity) * oq).toFixed(2);
    const outputLine = totalOut && ou ? ` Total output: ${totalOut} ${ou}.` : "";
    setConfirmState({
      isOpen: true,
      title: "Confirm Production Plan",
      message: `Are you sure you want to plan production for ${quantity} units of ${selectedFG.name}?${outputLine} This will ALLOCATE stock immediately.`,
      data: { fgId: selectedFGId, qty: quantity, bom: selectedBOM, bomId: selectedBOMObject?._id, bomName: selectedBOMObject?.bomName || 'Unknown' },
    });
  };

  const handleProceedProduction = async () => {
    if (isSubmittingPlan) return;
    const { fgId, qty, bom, bomId, bomName } = confirmState.data;

    setIsSubmittingPlan(true);
    try {
      const result = await allocateStock(fgId, qty, bom, bomId, bomName, selectedOutputYield);

      if (result && result._id) {
        await fetchFullKittingData();
        const batchIdShort = `BTH-${(result._id || '').toString().slice(-6).toUpperCase()}`;
        setQrModalData({
            _id: result._id,
            batchId: batchIdShort,
            fgName: result.fgName,
            bomName: result.bomName,
            quantity: result.quantity,
            ingredients: result.bomSnapshot?.ingredients || confirmState.data.bom,
            date: new Date(result.createdAt).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }).replace(/ /g, ' - ')
        });
        setShowQRModal(true);
      }

      setConfirmState((prev) => ({ ...prev, isOpen: false }));
      setAlertState({
        isOpen: true,
        title: "Production Planned",
        message: "Production has been recorded. QR Codes are ready to print.",
        type: "success",
      });
      setQuantity("");
    } finally {
      setIsSubmittingPlan(false);
    }
  };

  const openIssueModal = (batch) => {
    setSelectedBatch(batch);
    // Formula: Pending = Planned - Issued + Returned
    const pending = batch.quantity - (batch.issuedQty || 0) + (batch.returnedQty || 0);
    setIssueQty(pending > 0 ? pending : 0); 
    setIsIssueModalOpen(true);
  };

  const handleConfirmIssue = async (e) => {
    e.preventDefault();
    if (!selectedBatch || !issueQty || isSubmittingIssue) return;

    setIsSubmittingIssue(true);
    try {
      const result = await issueBatch(
        selectedBatch._id || selectedBatch.id,
        issueQty,
      );
      if (result && result.success) {
        await fetchFullKittingData(); // Refresh data after successful issue
        setIsIssueModalOpen(false);
        setSelectedBatch(null);
        setIssueQty("");
        setAlertState({
          isOpen: true,
          title: "Issued Successfully",
          message: "Stock has been issued.",
          type: "success",
        });
      } else {
        setAlertState({
          isOpen: true,
          title: "Issue Failed",
          message: result?.message || "Failed to issue stock.",
          type: "error",
        });
      }
    } finally {
      setIsSubmittingIssue(false);
    }
  };

  const handleCancelProduction = async (logId) => {
    if (
      window.confirm(
        "Are you sure you want to CANCEL this production plan? Stock allocation will be reverted.",
      )
    ) {
      const result = await cancelProduction(logId);
      if (result) {
        await fetchFullKittingData(); // Refresh data after successful cancellation
      }
    }
  };

  const filteredActive = productionData.filter((p) => {
     if (p.status === "Completed" || p.status === "Issued") return false;
     if (!searchTerm) return true;
     const term = searchTerm.toLowerCase();
     return (
         (p.fgName || '').toLowerCase().includes(term) ||
         (p.bomName || '').toLowerCase().includes(term) ||
         (p._id || '').toLowerCase().includes(term) ||
         `bth-${(p._id || '').slice(-6)}`.toLowerCase().includes(term) ||
         (p.createdBy?.name || '').toLowerCase().includes(term)
     );
  });

  const filteredCompleted = productionData.filter((p) => {
     if (p.status !== "Completed" && p.status !== "Issued") return false;
     if (!searchTerm) return true;
     const term = searchTerm.toLowerCase();
     return (
         (p.fgName || '').toLowerCase().includes(term) ||
         (p.bomName || '').toLowerCase().includes(term) ||
         (p._id || '').toLowerCase().includes(term) ||
         `bth-${(p._id || '').slice(-6)}`.toLowerCase().includes(term) ||
         (p.createdBy?.name || '').toLowerCase().includes(term)
     );
  });

  return (
    <div className="text-gray-900 bg-gray-50">
      <QRModal 
        isOpen={showQRModal} 
        onClose={() => setShowQRModal(false)} 
        data={qrModalData} 
      />
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-2">
        <div>
          <h1 className="text-lg font-semibold text-gray-900">Full Kitting</h1>
          <p className="text-gray-600 text-xs">
            Plan production and manage stock allocation
          </p>
        </div>
        
        {/* Scan Input Area */}
        <div className="w-full sm:w-auto">
            {/* <div className="relative">
                <input 
                    type="text" 
                    placeholder="Scan QR to Issue 1 Unit..." 
                    value={scanInput}
                    onChange={(e) => setScanInput(e.target.value)}
                    onKeyDown={handleScan}
                    className="w-full sm:w-64 pl-9 pr-4 py-1 bg-white border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-brand-red focus:border-brand-red shadow-sm"
                    autoFocus
                />
                <div className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">
                    <Printer className="w-4 h-4" /> 
                </div>
            </div> */}
        </div>
      </div>

      {/* Tab Navigation */}
      <div className="bg-slate-100 p-1 rounded-xl flex flex-wrap gap-1 mb-1 w-full sm:w-fit border border-slate-200">
        <button
          onClick={() => setActiveMainTab("kitting")}
          className={`flex-1 sm:flex-none px-4 py-1 text-sm font-semibold rounded-lg transition-all ${
            activeMainTab === "kitting"
              ? "bg-white text-slate-900 shadow-sm"
              : "text-slate-500 hover:text-slate-700"
          }`}
        >
          Full Kitting
        </button>
        <button
          onClick={() => setActiveMainTab("history")}
          className={`flex-1 sm:flex-none px-4 py-1 text-sm font-semibold rounded-lg transition-all ${
            activeMainTab === "history"
              ? "bg-white text-slate-900 shadow-sm"
              : "text-slate-500 hover:text-slate-700"
          }`}
        >
          Production History
        </button>
      </div>

      {activeMainTab === "kitting" ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-6">
          {/* Input Panel */}
          <div className="lg:col-span-4 space-y-4">
            <div className="bg-white rounded-xl shadow-xs border border-slate-100 p-2">
              <h3 className="font-bold text-slate-900 mb-3 flex items-center gap-2">
                <Box className="w-4 h-4" />
                Production Plan
              </h3>

              <div className="space-y-3">
                {/* BOM Selection - Direct Selection */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Select Recipe (BOM)
                  </label>
                  <div className="relative">
                    <select
                      value={selectedBOMId}
                      onChange={(e) => {
                          setSelectedBOMId(e.target.value);
                          // Auto-select FG logic is handled in derived state, but we might want to ensure clarity
                      }}
                      className="w-full appearance-none rounded-lg border border-slate-200 bg-slate-50 px-4 py-1 text-sm font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-brand-red/20 focus:border-brand-red transition-all cursor-pointer hover:bg-slate-100 min-h-9"
                    >
                      <option value="">-- Choose Recipe --</option>
                      {allBOMs
                        .sort((a, b) => a.bomName.localeCompare(b.bomName))
                        .map((bom) => {
                            // Find linked FG Name for display context
                            const linkedFG = finishedGoods.find(f => (f._id === bom.connectedFG) || (f._id === bom.connectedFG?._id));
                            return (
                                <option key={bom._id} value={bom._id}>
                                    {bom.bomName} {linkedFG ? `(for ${linkedFG.name})` : ''}
                                </option>
                            );
                        })}
                    </select>
                    <div className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none">
                      <ChevronRight className="w-4 h-4 rotate-90" />
                    </div>
                  </div>
                </div>

                {/* FG Display (Read-Only) */}
                {selectedBOMId && selectedFG && (
                   <div className="text-xs text-slate-500 bg-slate-50 px-3 py-1 rounded border border-slate-100">
                       <span className="font-semibold">Linked Product:</span> {selectedFG.name}
                   </div>
                )}

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Target Quantity (Units/Kg)
                  </label>
                  <input
                    type="number"
                    min="0"
                    placeholder="Enter Qty (e.g., 100)"
                    value={quantity}
                    onChange={(e) => setQuantity(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 bg-white px-4 py-1 text-sm font-bold text-slate-900 placeholder:text-slate-300 focus:outline-none focus:ring-2 focus:ring-brand-red/20 focus:border-brand-red transition-all min-h-9"
                  />
                </div>

                <button
                  onClick={handleProcessProduction}
                  // disabled={!selectedFG || !quantity || !selectedBOM || (() => {
                  //       if (quantity > 0 && selectedBOM) {
                  //           for (const item of selectedBOM) {
                  //               const rmId = item.rmId?._id || item.rmId;
                  //               const required = item.qty * parseFloat(quantity);
                  //               const inHand = stockData && stockData[rmId] ? (stockData[rmId].inHand || 0) : 0;
                  //               if (required > inHand) return true;
                  //           }
                  //       }
                  //       return false;
                  // })()}
                  disabled={!selectedFG || !quantity || !selectedBOM}
                  className="w-full mt-2 bg-brand-red hover:bg-red-700 text-white py-2.5 rounded-lg text-sm font-semibold transition-colors shadow-lg shadow-red-900/30 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 active:scale-95"
                >
                  <Box className="w-4 h-4" />
                  Plan Production
                </button>
                    {/* Insufficient Stock Warning */}
                    {(() => {
                        let stockWarn = false;
                        if (quantity > 0 && selectedBOM) {
                            for (const item of selectedBOM) {
                                const rmId = item.rmId?._id || item.rmId;
                                // Handle uom conversion if needed? Assuming stock is in base unit (kg/l) and BOM qty is in base unit for now.
                                // If bom qty is in different unit, we might need conversion.
                                // However, usually issuance/BOM are aligned.
                                // Let's rely on simple comparison for now as per "issuance-page-data" logic.
                                const required = item.qty * parseFloat(quantity);
                                const inHand = stockData && stockData[rmId] ? (stockData[rmId].inHand || 0) : 0;
                                if (required > inHand) {
                                    stockWarn = true;
                                    break;
                                }
                            }
                        }
                        return stockWarn && (
                            <div className="mt-2 text-xs font-bold text-red-600 bg-red-50 p-2 rounded border border-red-100 flex items-center gap-2">
                                <AlertTriangle className="w-4 h-4" />
                                <span>Insufficient In-Hand Stock!</span>
                            </div>
                        );
                    })()}
              </div>
            </div>

            {/* Summary Card */}
            {selectedFG && quantity > 0 && (
              <div className="bg-slate-900 rounded-xl shadow-lg p-3 text-white relative overflow-hidden transition-all duration-300">
                <div className="absolute top-0 right-0 w-32 h-32 bg-white/5 rounded-full blur-2xl -mr-10 -mt-10"></div>
                <div className="relative z-10">
                  <div className="text-slate-400 text-xs uppercase tracking-widest font-medium mb-1">
                    Production Plan
                  </div>
                  <div className="text-xl font-bold mb-3 truncate">
                    {selectedFG.name}
                  </div>

                  <div className="flex items-center justify-between text-sm py-2 border-t border-white/10">
                    <span className="text-slate-300">Batch Size</span>
                    <span className="font-bold text-brand-red">
                      {quantity} Units
                    </span>
                  </div>
                  {selectedOutputYield && (
                    <>
                      <div className="flex items-center justify-between text-sm py-2 border-t border-white/10">
                        <span className="text-slate-300">Output per unit</span>
                        <span className="font-bold text-white">
                          {selectedOutputYield.qty} {selectedOutputYield.uom}
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-sm py-2 border-t border-white/10">
                        <span className="text-slate-300">Total output</span>
                        <span className="font-bold text-brand-red">
                          {totalOutputQty} {totalOutputUom}
                        </span>
                      </div>
                    </>
                  )}
                  <div className="flex items-center justify-between text-sm py-2 border-t border-white/10">
                    <span className="text-slate-300">Items to Allocate</span>
                    <span className="font-bold">
                      {selectedBOM ? selectedBOM.length : 0}
                    </span>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Output Panel - MRP Calculator Only */}
          <div className="lg:col-span-8 flex flex-col gap-4 sm:gap-6">
            {/* MRP Calculator */}
            <div className="bg-white rounded-xl shadow-xs border border-slate-100 overflow-hidden flex flex-col">
              <div className="px-2 sm:px-3 py-3 border-b border-slate-100 bg-gray-200 flex items-center gap-3">
                <div className="p-2 bg-indigo-50 rounded-lg text-indigo-600">
                  <Calculator className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-slate-900">
                    Material Requirements Plan
                  </h3>
                  <p className="text-xs text-slate-500">
                    Calculated inventory needs based on BOM.
                  </p>
                </div>
              </div>

              {selectedFGId ? (
                <div className="divide-y divide-slate-100">
                  {/* Selected BOM Details */}
                  <div className="px-2 sm:px-3 py-3">
                    <h4 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-3">
                      Selected Recipe Details
                    </h4>
                    <div className="space-y-4">
                      {availableBOMs.length === 0 ? (
                          <div className="text-sm text-slate-400 italic">No recipes found.</div>
                      ) : (
                         availableBOMs.map((bom) => (
                        <div
                            key={bom._id}
                            className={`rounded-lg border overflow-hidden ${selectedBOMId === bom._id ? 'border-brand-red ring-1 ring-brand-red bg-red-50/20' : 'border-slate-200 bg-slate-50/50'}`}
                          >
                            <div className="px-3 py-2 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                              <span className="text-xs font-semibold text-slate-700">
                                Recipe: {bom.bomName}
                                {selectedBOMId === bom._id && (
                                  <span className="ml-2 px-1.5 py-0.5 rounded bg-brand-red/20 text-brand-red text-[10px]">
                                    Selected for plan
                                  </span>
                                )}
                              </span>
                              {bom.outputYield && (
                                <span className="text-[10px] sm:text-xs text-slate-600 font-medium">
                                  Yield: {bom.outputYield.qty} {bom.outputYield.uom}
                                </span>
                              )}
                            </div>
                            <div className="overflow-x-auto">
                              <table className="w-full table-auto text-left text-xs sm:text-sm border-collapse">
                                <thead>
                                  <tr className="bg-gray-200 border-b border-slate-100 text-[10px] sm:text-xs font-bold text-gray-600 tracking-wider">
                                    <th className="px-3 sm:px-4 py-1.5 min-w-[100px]">Item Name</th>
                                    <th className="px-3 sm:px-4 py-1.5 text-right w-30">Base Qty</th>
                                    <th className="px-3 sm:px-4 py-1.5 text-center w-12">Uom</th>
                                  </tr>
                                </thead>
                                <tbody>
                                  {(bom.ingredients || []).length === 0 ? (
                                    <tr>
                                      <td colSpan={3} className="px-3 py-2 text-slate-400 text-xs">
                                        No ingredients defined.
                                      </td>
                                    </tr>
                                  ) : (
                                    bom.ingredients.map((item, idx) => (
                                      <tr key={idx} className="hover:bg-white/50 border-b border-slate-200">
                                        <td className="px-3 sm:px-4 py-1 text-xs text-slate-800 truncate">
                                          {getRMName(item.rmId)}
                                        </td>
                                        <td className="px-3 sm:px-4 py-1 text-right text-xs text-slate-600">
                                          {item.qty}
                                        </td>
                                        <td className="px-3 sm:px-4 py-1 text-center text-xs text-slate-500 uppercase">
                                          {item.uom || "—"}
                                        </td>
                                      </tr>
                                    ))
                                  )}
                                </tbody>
                              </table>
                            </div>
                          </div>
                      )))}
                    </div>
                  </div>

                  {/* MRP calculation for selected variant × quantity */}
                  {quantity > 0 && selectedBOM && selectedBOM.length > 0 && (
                    <div className="px-2 sm:px-3 py-3 border-t border-slate-200 bg-white">
                      <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                        <h4 className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                          Total required (× {quantity} units)
                        </h4>
                        {selectedOutputYield && (
                          <span className="text-xs font-semibold text-brand-red bg-red-50 px-2 py-1 rounded">
                            Total output: {totalOutputQty} {totalOutputUom}
                          </span>
                        )}
                      </div>
                      <div className="overflow-x-auto">
                        <table className="w-full table-auto text-left border-collapse">
                          <thead>
                            <tr className="bg-gray-200 border-b border-slate-100 text-[10px] sm:text-xs font-bold text-gray-600 tracking-wider">
                              <th className="px-3 sm:px-6 py-2 min-w-[120px]">Item Name</th>
                              <th className="px-3 sm:px-6 py-2 text-right min-w-[80px]">Base Qty (1 Unit)</th>
                              <th className="px-3 sm:px-6 py-2 text-center w-8 hidden sm:table-cell">
                                <ArrowRight className="w-3 h-3 mx-auto text-slate-300" />
                              </th>
                              <th className="px-3 sm:px-6 py-2 text-right min-w-[80px]">In Hand</th>
                              <th className="px-3 sm:px-6 py-2 text-right bg-red-50/30 text-brand-red min-w-[90px]">Total required</th>
                              <th className="px-3 sm:px-6 py-2 w-16 sm:w-20 text-center">Uom</th>
                            </tr>
                          </thead>
                          <tbody>
                            {selectedBOM.map((item, index) => {
                              const totalQty = (item.qty * parseFloat(quantity)).toFixed(2);
                              const cleanTotal = parseFloat(totalQty);
                              return (
                                <tr key={index} className="hover:bg-slate-50/50 transition-colors border-b border-slate-200">
                                  <td className="px-3 sm:px-6 py-1 text-xs text-slate-900 truncate">
                                    {getRMName(item.rmId)}
                                  </td>
                                  <td className="px-3 sm:px-6 py-1 text-right text-slate-400 text-[10px] sm:text-xs">
                                    {item.qty}
                                  </td>
                                  <td className="px-3 sm:px-6 py-1 text-center hidden sm:table-cell" />
                                   <td className={`px-3 sm:px-6 py-1 text-right text-xs sm:text-xs ${
                                        (() => {
                                            const rmId = item.rmId?._id || item.rmId;
                                            const inHand = stockData && stockData[rmId] ? (stockData[rmId].inHand || 0) : 0;
                                            return inHand < cleanTotal ? "text-red-600" : "text-green-600";
                                        })()
                                   }`}>
                                      {(() => {
                                          const rmId = item.rmId?._id || item.rmId;
                                          const inHand = stockData && stockData[rmId] ? (stockData[rmId].inHand || 0) : 0;
                                          return inHand.toFixed(2);
                                      })()}
                                   </td>
                                  <td className="px-3 sm:px-6 py-1 text-right text-brand-red bg-red-50/30 text-xs sm:text-xs">
                                    {cleanTotal}
                                  </td>
                                  <td className="px-3 sm:px-6 py-1 text-[10px] sm:text-xs text-slate-500 uppercase font-medium text-center">
                                    {item.uom}
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center p-6 sm:p-8 text-slate-300">
                  <div className="w-16 h-16 rounded-full border-2 border-dashed border-slate-200 flex items-center justify-center mb-4">
                    <Calculator className="w-6 h-6" />
                  </div>
                  <h4 className="text-slate-500 font-medium text-sm">
                    No Calculation Generated
                  </h4>
                  <p className="text-xs mt-1 text-center">
                    Select a product and enter quantity.
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      ) : (
        /* Production History Tab Content */
        <div className="bg-white rounded-xl shadow-xs border border-slate-100 overflow-hidden flex flex-col">
          <div className="px-1 sm:px-1 py-1 border-b border-slate-100 bg-slate-50/50 flex items-center justify-between">
            <div className="flex gap-3">
              <div className="bg-green-50 rounded-lg text-green-600">
                {/* <History className="w-5 h-5" /> */}
              </div>
              <div>
                <h3 className="font-bold text-slate-900">
                  Production & Allocation History
                </h3>
                <p className="text-xs text-slate-500">
                  Manage planned batches and issuance.
                </p>
              </div>
            </div>
          </div>

          {/* Tab Buttons */}
          <div className="flex border-b border-slate-100">
            <button
              onClick={() => setHistoryTab("active")}
              className={`flex-1 px-3 sm:px-4 py-1 text-xs sm:text-sm font-semibold transition-colors flex items-center justify-center gap-2 ${
                historyTab === "active"
                  ? "text-brand-red border-b-2 border-brand-red bg-red-100"
                  : "text-slate-500 hover:text-slate-700 hover:bg-slate-50"
              }`}
            >
              <History className="w-4 h-4" />
              Active
              <span
                className={`px-1.5 py-0.5 rounded text-[9px] sm:text-[10px] font-bold ${
                  historyTab === "active"
                    ? "bg-brand-red text-white"
                    : "bg-slate-200 text-slate-600"
                }`}
              >
                {filteredActive.length}
              </span>
            </button>
            <button
              onClick={() => setHistoryTab("completed")}
              className={`flex-1 px-3 sm:px-4 py-1 text-xs sm:text-sm font-semibold transition-colors flex items-center justify-center gap-2 ${
                historyTab === "completed"
                  ? "text-green-600 border-b-2 border-green-500 bg-green-100"
                  : "text-slate-500 hover:text-slate-700 hover:bg-slate-50"
              }`}
            >
              <CheckCircle className="w-4 h-4" />
              Completed
              <span
                className={`px-1.5 py-0.5 rounded text-[9px] sm:text-[10px] font-bold ${
                  historyTab === "completed"
                    ? "bg-green-500 text-white"
                    : "bg-slate-200 text-slate-600"
                }`}
              >
                {filteredCompleted.length}
              </span>
            </button>
          </div>

          {/* Toolbar - Search & Export */}
          <div className="p-0 bg-gray-50 border-b border-slate-100">
            <FullKittingToolbar 
                activeTab={historyTab}
                onSearch={setSearchTerm}
                onExport={handleExport}
            />
          </div>

          <div className="overflow-x-auto max-h-60 sm:max-h-120 overflow-y-auto">
            {(() => {
              const filteredData =
                historyTab === "active" ? filteredActive : filteredCompleted;

              if (filteredData.length === 0) {
                return (
                  <div className="p-6 sm:p-8 text-center text-slate-400 text-sm">
                    {historyTab === "active"
                      ? "No active production plans."
                      : "No completed productions yet."}
                  </div>
                );
              }

              return (
                <table className="w-full table-auto text-left border-collapse">
                  <thead className="sticky top-0 bg-gray-200 z-10 shadow-sm">
                    <tr className="border-b border-slate-100 text-[10px] sm:text-xs font-semibold text-gray-800 tracking-wider">
                      <th className="px-3 sm:px-4 py-2 w-6"></th>
                      <th className="px-3 sm:px-4 py-2 min-w-[120px]">Date</th>
                      <th className="px-3 sm:px-4 py-2 min-w-[100px]">Batch ID</th>
                      <th className="px-3 sm:px-4 py-2 min-w-[140px]">
                        Product
                      </th>
                      <th className="px-3 sm:px-4 py-2 min-w-[130px]">
                        BOM Name
                      </th>
                      <th className="px-3 sm:px-4 py-2 min-w-[100px]">
                        Created By
                      </th>
                      <th className="px-3 sm:px-4 py-2 text-right whitespace-nowrap min-w-[70px]">
                        Lot Qty
                      </th>
                      <th className="px-3 sm:px-4 py-2 text-right whitespace-nowrap min-w-[70px]">
                        Issu. Qty
                      </th>
                      <th className="px-3 sm:px-4 py-2 text-right whitespace-nowrap min-w-[70px]">
                        Ret. Qty
                      </th>
                      {historyTab === "active" && (
                        <th className="px-3 sm:px-4 py-2 text-right whitespace-nowrap min-w-[70px]">
                          Pend. Qty
                        </th>
                      )}
                      <th className="px-3 sm:px-4 py-2 text-center w-24 sm:w-28">
                        Status
                      </th>
                      <th className="px-3 sm:px-4 py-2 text-center w-24 sm:w-32">
                        Action
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredData.map((log) => {
                      let statusColor = "bg-blue-100 text-blue-700";
                      if (log.status === "Partial")
                        statusColor = "bg-orange-100 text-orange-700";
                      if (log.status === "Completed" || log.status === "Issued")
                        statusColor = "bg-green-100 text-green-700";
                      const batchIdShort = `BTH-${(log._id || '').toString().slice(-6).toUpperCase()}`;
                      const isExpanded = expandedRows.has(log._id);
                      let bomName = log.bomName || 'No BOM';
                      if (!log.bomName && log.bomId) {
                        const foundBOM = allBOMs.find(b => b._id === log.bomId);
                        if (foundBOM) bomName = foundBOM.bomName;
                      }

                      return (
                        <>
                          <tr
                            key={log._id}
                            className="hover:bg-slate-50 transition-colors border-b border-slate-200"
                          >
                            <td className="border-r border-slate-200 px-1 sm:px-2 py-1 text-center">
                              <button
                                onClick={() => toggleRowExpand(log._id)}
                                className="p-1 hover:bg-slate-200 rounded transition-colors"
                              >
                                <ChevronDown 
                                  className={`w-4 h-4 text-slate-600 transition-transform ${isExpanded ? '' : '-rotate-90'}`} 
                                />
                              </button>
                            </td>
                            <td className="border-r border-slate-200 px-1 sm:px-1 whitespace-nowrap py-1 text-slate-500 text-xs flex items-center gap-2">
                              {/* <Calendar className="w-3.5 h-3.5 flex-shrink-0" /> */}
                              {new Date(log.createdAt).toLocaleString("en-IN", {
                                timeZone: "Asia/Kolkata",
                              })}
                            </td>
                            <td className="border-r border-slate-200 px-1 sm:px-1 py-1">
                              <span className="inline-flex px-2 py-0.5 text-[10px] font-semibold rounded bg-purple-100 text-purple-800 whitespace-nowrap">
                                {batchIdShort}
                              </span>
                            </td>
                            <td className="border-r border-slate-200 px-1 sm:px-1 py-1 text-slate-900 text-xs sm:text-xs truncate">
                              {log.fgName}
                            </td>
                            <td className="border-r border-slate-200 px-1 sm:px-1 py-1 text-slate-700 text-xs sm:text-xs truncate">
                              {bomName}
                            </td>
                            <td className="border-r border-slate-200 whitespace-nowrap px-1 sm:px-1 py-1 text-slate-600 text-xs sm:text-xs">
                              {log.createdBy?.name || "System"}
                            </td>
                            <td className="border-r border-slate-200 px-1 sm:px-1 py-1 text-center text-slate-600 text-xs sm:text-sm">
                              {log.quantity}
                            </td>
                            <td className="border-r border-slate-200 px-1 sm:px-1 py-1 text-center text-slate-600 text-xs sm:text-sm">
                              {log.issuedQty || 0}
                            </td>
                            <td className="border-r border-slate-200 px-1 sm:px-1 py-1 text-center text-slate-600 text-xs sm:text-sm">
                              {log.returnedQty || 0}
                            </td>
                            {historyTab === "active" && (
                              <td className="border-r border-slate-200 px-1 sm:px-1 py-1 text-center text-slate-600 text-xs sm:text-sm">
                                {log.quantity - (log.issuedQty || 0) + (log.returnedQty || 0)}
                              </td>
                            )}
                            <td className="border-r border-slate-200 px-1 sm:px-1 py-1 text-center">
                              <span
                              className={`inline-flex items-center whitespace-nowrap px-2 py-0.5 rounded text-[9px] sm:text-[10px] font-medium ${statusColor}`}
                            >
                              {getDisplayStatus(log.status)}
                            </span>
                          </td>
                          <td className="border-r border-slate-200 whitespace-nowrap px-1 sm:px-1 py-1 text-center flex flex-row sm:flex-row gap-2 justify-end">
                              <button
                                onClick={() => {
                                  const batchIdShort = `BTH-${(log._id || '').toString().slice(-6).toUpperCase()}`;
                                  setQrModalData({
                                      _id: log._id, // Pass full ID
                                      batchId: batchIdShort,
                                      fgName: log.fgName,
                                      bomName: bomName, // Pass BOM Name
                                      quantity: log.quantity,
                                      ingredients: log.bomSnapshot?.ingredients || [],
                                      date: new Date(log.createdAt).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }).replace(/ /g, ' - ')
                                  });
                                  setShowQRModal(true);
                                }}
                                className="px-2 py-1 bg-slate-100 hover:bg-slate-200 text-slate-600 text-xs rounded-lg transition-all"
                                title="Print QR Codes"
                                >
                                <Printer className="w-3.5 h-3.5" />
                              </button>
                              {log.status === "Allocated" && (
                                <button
                                  onClick={() =>
                                    handleCancelProduction(log._id || log.id)
                                  }
                                  className="px-2.5 py-1 bg-white border border-slate-200 text-slate-400 hover:text-red-600 hover:bg-red-100 text-xs rounded-lg shadow-sm transition-all w-full sm:w-auto"
                                  title="Cancel Plan"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                              {log.status !== "Completed" && log.status !== "Issued" && (
                                <button
                                  onClick={() => openIssueModal(log)}
                                  disabled={log.status === 'Production Closed' || (log.quantity - (log.issuedQty || 0) + (log.returnedQty || 0)) === 0}
                                  title={log.status === 'Production Closed' ? 'Issuance is disabled — Production is Closed' : (log.quantity - (log.issuedQty || 0) + (log.returnedQty || 0)) === 0 ? 'No pending quantity to issue' : 'Issue materials for this batch'}
                                  className={`px-3 py-1 text-xs rounded-lg shadow-sm transition-all w-full sm:w-auto ${
                                    log.status === 'Production Closed' || (log.quantity - (log.issuedQty || 0) + (log.returnedQty || 0)) === 0
                                      ? 'bg-gray-200 text-gray-400 cursor-not-allowed shadow-none'
                                      : 'bg-brand-red hover:bg-red-700 text-white shadow-red-900/20 active:scale-95'
                                  }`}
                                >
                                  Issue
                                </button>
                              )}
                            </td>
                        </tr>
                        {/* Expanded Row - Ingredients and Used Quantities */}
                        {isExpanded && log.bomSnapshot?.ingredients?.length > 0 && (
                          <tr className="bg-blue-50 border-b border-slate-200">
                            <td colSpan={historyTab === "active" ? 10 : 9} className="px-3 sm:px-4 py-0">
                              <div className="p-4 space-y-3">
                                <div>
                                  <h4 className="text-xs font-bold text-slate-700 mb-2 flex items-center gap-2">
                                    <span className="inline-block w-1 h-1 bg-brand-red rounded-full"></span>
                                    Ingredients & Used Quantity
                                  </h4>
                                  <div className="overflow-x-auto">
                                    <table className="w-full text-xs border-collapse">
                                      <thead>
                                        <tr className="bg-blue-100 border-b border-blue-200">
                                          <th className="px-2 sm:px-3 py-1.5 text-left font-semibold text-slate-700">Ingredient</th>
                                          <th className="px-2 sm:px-3 py-1.5 text-right font-semibold text-slate-700">Per Unit</th>
                                          <th className="px-2 sm:px-3 py-1.5 text-center font-semibold text-slate-700">Unit</th>
                                          <th className="px-2 sm:px-3 py-1.5 text-right font-semibold text-slate-700">Total to Issue</th>
                                          <th className="px-2 sm:px-3 py-1.5 text-right font-semibold text-slate-700">Issued Qty</th>
                                          <th className="px-2 sm:px-3 py-1.5 text-right font-semibold text-slate-700">Total Used</th>
                                          <th className="px-2 sm:px-3 py-1.5 text-right font-semibold text-slate-700">Left to Issue</th>
                                        </tr>
                                      </thead>
                                      <tbody>
                                        {log.bomSnapshot.ingredients.map((item, idx) => {
                                          const perUnitQty = item.qty || 0;
                                          const issuedQuantity = log.issuedQty || 0;
                                          const returnedQuantity = log.returnedQty || 0;
                                          // Pending = Planned - Issued + Returned
                                          // Left to Issue based on pending qty of BATCH (not ingredients) times per unit
                                          const pendingBatchQty = log.quantity - issuedQuantity + returnedQuantity;
                                          
                                          const totalToIssue = (perUnitQty * log.quantity).toFixed(3);
                                          const totalUsed = (perUnitQty * issuedQuantity).toFixed(3);
                                          const leftToIssue = (perUnitQty * pendingBatchQty).toFixed(3);
                                          return (
                                            <tr key={idx} className="border-b border-blue-100 hover:bg-blue-100/50">
                                              <td className="px-2 sm:px-3 py-2 text-slate-800 font-medium">
                                                {item.rmId?.name || 'Unknown'}
                                              </td>
                                              <td className="px-2 sm:px-3 py-2 text-right text-slate-600">
                                                {perUnitQty}
                                              </td>
                                              <td className="px-2 sm:px-3 py-2 text-center text-slate-600 uppercase">
                                                {item.uom || 'kg'}
                                              </td>
                                              <td className="px-2 sm:px-3 py-2 text-right text-slate-600 font-medium">
                                                {totalToIssue}
                                              </td>
                                              <td className="px-2 sm:px-3 py-2 text-right text-slate-600 font-medium">
                                                {issuedQuantity}
                                              </td>
                                              <td className="px-2 sm:px-3 py-2 text-right font-bold text-brand-red">
                                                {totalUsed} {item.uom || 'kg'}
                                              </td>
                                              <td className="px-2 sm:px-3 py-2 text-right font-bold text-slate-800">
                                                {leftToIssue}
                                              </td>
                                            </tr>
                                          );
                                        })}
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
                    })}
                  </tbody>
                </table>
              );
            })()}
          </div>
        </div>
      )}

      {/* Issue Modal */}
      {isIssueModalOpen && selectedBatch && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="absolute inset-0 backdrop-blur-xs bg-black/50"
            onClick={() => setIsIssueModalOpen(false)}
          ></div>
          <div className="relative w-full max-w-lg bg-white rounded-2xl shadow-xl overflow-hidden animate-[scale_0.2s_ease-out]">
            <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between bg-gray-200">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-lg font-bold text-slate-900">
                    Issue Stock for Production
                  </h3>
                  <span className="inline-flex px-2 py-0.5 text-[10px] font-bold rounded bg-purple-100 text-purple-800 whitespace-nowrap">
                    BTH-{(selectedBatch._id || '').toString().slice(-6).toUpperCase()}
                  </span>
                </div>
                <p className="text-xs text-slate-500 mt-0.5">
                  For {selectedBatch.fgName}
                </p>
              </div>
            </div>
            <div className="p-4 space-y-4">
              <div className="flex items-center gap-4 text-sm text-slate-500 bg-slate-50 px-3 py-2 rounded-lg">
                <div>
                  Planned:{" "}
                  <span className="font-semibold text-slate-700">
                    {selectedBatch.quantity}
                  </span>
                </div>
                <div className="border-l border-slate-200 pl-4">
                  Issued:{" "}
                  <span className="font-semibold text-slate-700">
                    {selectedBatch.issuedQty || 0}
                  </span>
                </div>
                <div className="border-l border-slate-200 pl-4">
                  Returned:{" "}
                  <span className="font-semibold text-slate-700">
                    {selectedBatch.returnedQty || 0}
                  </span>
                </div>
                <div className="border-l border-slate-200 pl-4">
                  Pending:{" "}
                  <span className="font-semibold text-green-600">
                    {selectedBatch.quantity - (selectedBatch.issuedQty || 0) + (selectedBatch.returnedQty || 0)}
                  </span>
                </div>
              </div>

              <form onSubmit={handleConfirmIssue} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Issue Quantity
                  </label>
                  <input
                    type="number"
                    min="0.01"
                    step="any"
                    max={selectedBatch.quantity - (selectedBatch.issuedQty || 0) + (selectedBatch.returnedQty || 0)}
                    value={issueQty}
                    onChange={(e) => setIssueQty(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 bg-white px-4 py-1 text-slate-900 focus:outline-none focus:ring-2 focus:ring-brand-red/20 focus:border-brand-red min-h-10"
                    required
                  />
                </div>

                {/* Materials Consumption Preview */}
                {issueQty && Number(issueQty) > 0 && selectedBatch.bomSnapshot?.ingredients?.length > 0 && (
                  <div className="bg-amber-50 border border-amber-200 rounded-lg overflow-hidden">
                    <div className="px-3 py-2 bg-amber-100 border-b border-amber-200">
                      <h4 className="text-xs font-bold text-amber-800 flex items-center gap-1.5">
                        <ChevronRight className="w-3 h-3" />
                        Materials to be Consumed/Issued
                      </h4>
                      <p className="text-[10px] text-amber-700 mt-0.5">
                        For {issueQty} units of {selectedBatch.fgName}
                      </p>
                    </div>
                    <div className="max-h-48 overflow-y-auto">
                      <table className="w-full text-xs">
                        <thead>
                          <tr className="bg-amber-100/50 text-amber-800">
                            <th className="px-3 py-1.5 text-left font-semibold">Material</th>
                            <th className="px-3 py-1.5 text-right font-semibold">Per Unit</th>
                            <th className="px-3 py-1.5 text-right font-semibold">Total Issue</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-amber-100">
                          {selectedBatch.bomSnapshot.ingredients.map((item, idx) => {
                            const materialName = item.rmId?.name || 'Unknown';
                            const perUnitQty = item.qty || 0;
                            const totalConsumed = perUnitQty * Number(issueQty);
                            return (
                              <tr key={idx} className="bg-white hover:bg-amber-50">
                                <td className="px-3 py-1.5 text-slate-800 font-medium">{materialName}</td>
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

                <div className="flex flex-col sm:flex-row justify-end gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setIsIssueModalOpen(false)}
                    disabled={isSubmittingIssue}
                    className="w-full sm:w-auto px-5 py-1 text-sm font-semibold text-slate-600 hover:bg-slate-100 border border-slate-200 rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmittingIssue}
                    className="w-full sm:w-auto px-5 py-1 text-sm font-bold text-white bg-brand-red rounded-lg hover:bg-red-700 shadow-lg shadow-red-900/20 transition-all active:scale-95 disabled:opacity-70 disabled:cursor-not-allowed disabled:active:scale-100 flex items-center justify-center gap-2"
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
        </div>
      )}

      {/* Custom Alerts */}
      <AlertModal
        isOpen={confirmState.isOpen}
        onClose={() => !isSubmittingPlan && setConfirmState((prev) => ({ ...prev, isOpen: false }))}
        title={confirmState.title}
        message={confirmState.message}
        type="confirm"
        confirmText="Yes, Plan It"
        onConfirm={handleProceedProduction}
        loading={isSubmittingPlan}
      />

      <AlertModal
        isOpen={alertState.isOpen}
        onClose={() => setAlertState((prev) => ({ ...prev, isOpen: false }))}
        title={alertState.title}
        message={alertState.message}
        type={alertState.type}
        confirmText="Okay"
        onConfirm={() => setAlertState((prev) => ({ ...prev, isOpen: false }))}
      />
    </div>
  );
}
