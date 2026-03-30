import { useState, useEffect } from "react"; 
import { useStore } from "../store";
import {
  Search,
  Filter,
  ClipboardList,
  TrendingDown,
  TrendingUp,
  AlertCircle,
  Calendar,
  Trash2,
  History,
  ChevronDown,
  ChevronRight,
  Box,
} from "lucide-react";
import Pagination from "../components/Pagination";
import AlertModal from "../components/AlertModal";

export default function Stock() {
  const {
    rawMaterials,
    setRawMaterials,
    setStockData,
    stockData,
    getAuthHeaders,
    getAuthHeadersWithWorkspace,
    currentWorkspace,
    API_URL,
    productionData,
    setProductionData,
    issueBatch,
    cancelProduction,
    getRMName,
  } = useStore();

  const fetchData = async () => {
    if (!currentWorkspace) return;
    try {
      const headers = getAuthHeadersWithWorkspace();
      // Fetch RM
      const rmRes = await fetch(`${API_URL}/raw-materials`, { headers });
      if (rmRes.ok) {
        const rmData = await rmRes.json();
        setRawMaterials(rmData);

        const stockMap = {};
        rmData.forEach((rm) => {
          stockMap[rm._id] = rm.stock;
        });
        setStockData(stockMap);
      }

      // Fetch Production (for Active tab)
      const pRes = await fetch(`${API_URL}/production`, { headers });
      if (pRes.ok) setProductionData(await pRes.json());

      // Fetch BOMs
      const bomRes = await fetch(`${API_URL}/boms`, { headers });
      if (bomRes.ok) setAllBOMs(await bomRes.json());
    } catch (err) {
      console.error("Failed to fetch data", err);
    }
  };

  useEffect(() => {
    if (currentWorkspace) {
      fetchData();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentWorkspace]);

  const [allBOMs, setAllBOMs] = useState([]);

  const [activeTab, setActiveTab] = useState("stock"); // 'stock' | 'active_production'
  const [searchTerm, setSearchTerm] = useState("");
  const [activeProductionSearchTerm, setActiveProductionSearchTerm] = useState("");
  const [showLowStockOnly, setShowLowStockOnly] = useState(false);

  // Group Expansion State
  const [expandedGroups, setExpandedGroups] = useState({});
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 20;

  // Issue Modal State
  const [isIssueModalOpen, setIsIssueModalOpen] = useState(false);
  const [selectedBatch, setSelectedBatch] = useState(null);
  const [issueQty, setIssueQty] = useState("");

  // MIP Details Modal State
  const [isMipModalOpen, setIsMipModalOpen] = useState(false);
  const [selectedMipItem, setSelectedMipItem] = useState(null);
  const [mipDetails, setMipDetails] = useState(null);
  const [loadingMipDetails, setLoadingMipDetails] = useState(false);

  // Cancel Confirmation Modal State
  const [cancelModal, setCancelModal] = useState({
    isOpen: false,
    logId: null
  });

  const filteredItems = rawMaterials.filter((rm) => {
    // Search filter
    if (!rm.name.toLowerCase().includes(searchTerm.toLowerCase())) {
      return false;
    }
    
    // Low stock filter
    if (showLowStockOnly) {
      const stock = stockData[rm._id || rm.id] || {
        opening: 0,
        inward: 0,
        issued: 0,
        allocated: 0,
        damaged: 0,
        minLevel: 0,
      };
      const opening = stock.opening || 0;
      const inward = stock.inward || 0;
      const issued = stock.issued || 0;
      const damaged = stock.damaged || 0;
      const allocated = Math.abs(stock.allocated || 0);
      const inHand = opening + inward - issued - allocated - damaged;
      const isLow = inHand < (stock.minLevel || 0) || inHand < allocated;
      
      return isLow;
    }
    
    return true;
  });
  const filteredActiveProduction = productionData
    ? productionData.filter((p) => 
        p.status !== "Completed" && 
        p.fgName.toLowerCase().includes(activeProductionSearchTerm.toLowerCase())
      )
    : [];

  // No grouping needed for flat view, but we need expand/collapse for ingredients details
  const [expandedRows, setExpandedRows] = useState({});

  const toggleRow = (id) => {
    setExpandedRows((prev) => ({
      ...prev,
      [id]: !prev[id],
    }));
  };

  // Handlers for Active Production
  const openIssueModal = (batch) => {
    setSelectedBatch(batch);
    const pending = batch.quantity - (batch.issuedQty || 0) + (batch.returnedQty || 0);
    setIssueQty(pending > 0 ? pending : 0);
    setIsIssueModalOpen(true);
  };

  const handleConfirmIssue = async (e) => {
    e.preventDefault();
    if (!selectedBatch || !issueQty) return;

    const result = await issueBatch(
      selectedBatch._id || selectedBatch.id,
      issueQty,
    );
    if (result) {
      await fetchData();
    }
    setIsIssueModalOpen(false);
    setSelectedBatch(null);
    setIssueQty("");
  };

  const handleCancelProduction = (logId) => {
    setCancelModal({
      isOpen: true,
      logId
    });
  };

  const proceedWithCancellation = async () => {
    if (cancelModal.logId) {
      const result = await cancelProduction(cancelModal.logId);
      if (result) {
        await fetchData();
      }
      setCancelModal({ isOpen: false, logId: null });
    }
  };

  // Handle MIP Click
  const handleMipClick = async (item) => {
    setSelectedMipItem(item);
    setIsMipModalOpen(true);
    setLoadingMipDetails(true);
    setMipDetails(null);

    try {
      const headers = getAuthHeaders();
      const res = await fetch(`${API_URL}/inventory/mip-details/${item._id || item.id}`, { headers });
      if (res.ok) {
        const data = await res.json();
        setMipDetails(data);
      } else {
        console.error('Failed to fetch MIP details');
      }
    } catch (err) {
      console.error('Error fetching MIP details:', err);
    } finally {
      setLoadingMipDetails(false);
    }
  };

  const closeMipModal = () => {
    setIsMipModalOpen(false);
    setSelectedMipItem(null);
    setMipDetails(null);
  };

  const downloadStockCsv = () => {
    const headers = [
      "Item Code",
      "Item Name",
      "UOM",
      "Min Level",
      "Opening",
      "Inward",
      "Issued",
      "Damaged",
      "Allocated",
      "MIP",
      "In Hand"
    ];

    const data = filteredItems.map(item => {
       const stock = stockData[item._id || item.id] || {
          opening: 0,
          inward: 0,
          issued: 0,
          allocated: 0,
          mip: 0,
          damaged: 0
        };
        const opening = stock.opening || 0;
        const inward = stock.inward || 0;
        const issued = stock.issued || 0;
        const damaged = stock.damaged || 0;
        const allocated = Math.abs(stock.allocated || 0);
        const mip = stock.mip || 0;
        
        // inhand calculation (matches table display)
        const inHand = opening + inward - issued - allocated - damaged;

        return [
          item.itemCode || "-",
          item.name || "-",
          item.baseUnit || "kg",
          (stock.minLevel || 0).toFixed(2),
          opening.toFixed(2),
          inward.toFixed(2),
          issued.toFixed(2),
          damaged.toFixed(2),
          allocated.toFixed(2),
          mip.toFixed(2),
          inHand.toFixed(2)
        ];
    });

    const csvContent = [headers.join(","), ...data.map(row => row.map(cell => `"${cell || ''}"`).join(","))].join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const link = document.createElement("a");
    const url = URL.createObjectURL(blob);
    link.setAttribute("href", url);
    link.setAttribute("download", `Stock_Register_${new Date().toLocaleDateString("en-CA")}.csv`);
    link.style.visibility = "hidden";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="text-gray-900 bg-gray-50">
      {/* Header Area */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-3">
        <div>
          <h1 className="text-lg font-semibold text-gray-900">Stock Register</h1>
          <p className="text-gray-600 text-xs">
            Real-time inventory tracking and physical stock status
          </p>
        </div>
      </div>

      {/* Tabs */}
      <div className="bg-slate-100 p-1 rounded-xl flex flex-wrap gap-1 mb-1 w-full sm:w-fit border border-slate-200">
        <button
          onClick={() => setActiveTab("stock")}
          className={`flex-1 sm:flex-none px-2 py-1 text-sm font-semibold rounded-lg transition-all ${activeTab === "stock" ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-700"}`}
        >
          Current Stock
        </button>
        <button
          onClick={() => setActiveTab("active_production")}
          className={`flex-1 sm:flex-none px-2 py-1 text-sm font-semibold rounded-lg transition-all flex items-center justify-center gap-2 ${activeTab === "active_production" ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-700"}`}
        >
          Active Production
          {filteredActiveProduction.length > 0 && (
            <span className="bg-brand-red text-white text-[10px] px-1.5 py-0.5 rounded-full min-w-[1.25rem] text-center">
              {filteredActiveProduction.length}
            </span>
          )}
        </button>
      </div>

      {activeTab === "stock" ? (
        <>
          {/* Stats Overview */}
          {(() => {
            const totals = Object.values(stockData).reduce(
              (acc, stock) => ({
                inward: acc.inward + (stock?.inward || 0),
                issued: acc.issued + (stock?.issued || 0),
                mip: acc.mip + (stock?.mip || 0),
              }),
              { inward: 0, issued: 0, mip: 0 },
            );

            return (
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-3 gap-2 sm:gap-4 mb-1">
                <div className="bg-white p-2 rounded-xl shadow-[0_2px_8px_-3px_rgba(0,0,0,0.1)] border border-slate-100 flex items-center gap-4">
                  <div className="p-2 bg-blue-50 text-blue-600 rounded-lg">
                    <TrendingUp className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="text-[10px] text-slate-400 font-bold">
                      Total Inward
                    </div>
                    <div className="text-base font-bold text-slate-900">
                      {totals.inward.toFixed(2)}
                    </div>
                  </div>
                </div>
                <div className="bg-white p-2 rounded-xl shadow-[0_2px_8px_-3px_rgba(0,0,0,0.1)] border border-slate-100 flex items-center gap-4">
                  <div className="p-2 bg-orange-50 text-orange-600 rounded-lg">
                    <TrendingDown className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="text-[10px] text-slate-400 font-bold">
                      Total Issued
                    </div>
                    <div className="text-base font-bold text-slate-900">
                      {totals.issued.toFixed(2)}
                    </div>
                  </div>
                </div>
                <div className="bg-white p-2 rounded-xl shadow-[0_2px_8px_-3px_rgba(0,0,0,0.1)] border border-blue-100 flex items-center gap-4">
                  <div className="p-2 bg-blue-100 text-blue-700 rounded-lg">
                    <ClipboardList className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="text-[10px] text-blue-500 font-bold">
                      MIP (In Pipeline)
                    </div>
                    <div className="text-base font-bold text-blue-700">
                      {totals.mip.toFixed(2)}
                    </div>
                  </div>
                </div>
              </div>
            );
          })()}

          {/* Main Content Card - Stock */}
          <div className="bg-white rounded-xl shadow-xs border border-slate-100 overflow-hidden">
            {/* Toolbar */}
            <div className="p-1 border-b border-slate-100 flex flex-col md:flex-row gap-2 items-center justify-between bg-gray-50">
              <div className="flex items-center gap-2 w-full md:w-auto">
                <div className="relative flex-1 md:w-80 group">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 group-focus-within:text-brand-red transition-colors" />
                  <input
                    type="text"
                    placeholder="Search stock items..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="w-full pl-10 pr-4 py-1 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-brand-red focus:ring-1 focus:ring-brand-red transition-all placeholder:text-slate-400"
                  />
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setShowLowStockOnly(!showLowStockOnly)}
                    className={`px-3 py-1 text-sm font-semibold rounded-lg border transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap ${
                      showLowStockOnly 
                        ? "bg-amber-100 text-amber-800 border-amber-300 hover:bg-amber-200" 
                        : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
                    }`}
                    title="Show only low stock items"
                  >
                    <AlertCircle className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Low Stock</span>
                    <span className="sm:hidden text-xs">Low</span>
                  </button>
                  <button
                    onClick={() => {
                      setSearchTerm('');
                      setShowLowStockOnly(false);
                    }}
                    disabled={!searchTerm && !showLowStockOnly}
                    className={`px-3 py-1 text-sm font-semibold rounded-lg border transition-colors flex items-center justify-center ${
                      searchTerm || showLowStockOnly
                        ? "text-slate-500 hover:text-slate-700 bg-slate-200 hover:bg-slate-200 border-slate-200 cursor-pointer" 
                        : "text-slate-800 bg-slate-300 border-slate-100 cursor-not-allowed"
                    }`}
                  >
                    Reset
                  </button>
                </div>
              </div>
              <div className="flex items-center gap-3 w-full md:w-auto">
                {/* <span className="text-xs text-slate-500">
                  <span className="font-semibold text-slate-700">
                    {filteredItems.length}
                  </span>{" "}
                  Items
                </span> */}
                <button
                  onClick={downloadStockCsv}
                  className="inline-flex items-center justify-center w-full md:w-auto gap-2 px-4 py-1 bg-green-600 text-white text-sm font-semibold rounded-lg hover:bg-green-700 transition-all shadow-lg shadow-green-900/20 active:scale-95"
                  title="Export CSV"
                >
                  <Box className="w-3.5 h-3.5" />
                  Export CSV
                </button>
              </div>
            </div>
            {/* Table */}
            {/* Stock List Table */}
            <div className="overflow-x-auto max-h-[calc(100vh-280px)] overflow-y-auto custom-scrollbar border-b border-slate-200">
              <table className="w-full table-auto text-left border-collapse">
                <thead className="sticky top-0 z-10 shadow-sm">
                  <tr className="text-gray-700 text-xs">
                    <th className="bg-gray-200 px-2 sm:px-2 py-2 w-12 sm:w-12 text-center whitespace-nowrap sticky top-0 bg-gray-50 z-20">
                      #
                    </th>
                    <th className="bg-gray-200 px-2 sm:px-2 py-2 w-20 sm:w-16 whitespace-nowrap sticky top-0 bg-gray-50 z-20">
                      Item Code
                    </th>
                    <th className="bg-gray-200 px-2 sm:px-4 py-2 min-w-[120px] whitespace-nowrap sticky top-0 bg-gray-50 z-20">
                      Item Name
                    </th>
                    <th className="bg-gray-200 px-2 sm:px-4 py-2 w-20 sm:w-20 whitespace-nowrap sticky top-0 bg-gray-50 z-20">Uom</th>
                    <th className="bg-gray-200 px-2 sm:px-4 py-2 w-20 text-center whitespace-nowrap sticky top-0 bg-gray-50 z-20">
                      Min Level
                    </th>
                    <th className="bg-gray-200 px-2 sm:px-4 py-2 w-20 text-center whitespace-nowrap sticky top-0 bg-gray-50 z-20">
                      Opening
                    </th>
                    <th className="bg-gray-200 px-2 sm:px-4 py-2 w-20 text-center whitespace-nowrap sticky top-0 bg-gray-50 z-20">
                      Inward
                    </th>
                    <th className="bg-gray-200 px-2 sm:px-4 py-2 w-20 text-center whitespace-nowrap sticky top-0 bg-gray-50 z-20">
                      Issued
                    </th>
                    <th className="bg-gray-200 px-2 sm:px-4 py-2 w-20 text-center whitespace-nowrap sticky top-0 bg-gray-50 z-20">
                      Damaged
                    </th>
                    <th className="bg-gray-200 px-2 sm:px-4 py-2 w-20 text-center whitespace-nowrap sticky top-0 bg-gray-50 z-20">
                      Allocate
                    </th>
                    <th className="bg-gray-200 px-2 sm:px-4 py-2 w-20 text-center whitespace-nowrap sticky top-0 bg-gray-50 z-20 bg-blue-700">
                      MIP
                    </th>
                    <th className="bg-gray-200 px-2 sm:px-4 py-2 w-20 text-right whitespace-nowrap sticky top-0 bg-gray-50 z-20">
                      In Hand
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {/* PAGINATION COMMENTED OUT - See line 475 */}
                  {/* {filteredItems.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage).map((item, index) => { */}
                  {filteredItems.map((item, index) => {
                    const stock = stockData[item._id || item.id] || {
                      opening: 0,
                      inward: 0,
                      issued: 0,
                      allocated: 0,
                      mip: 0,
                    };
                    const opening = stock.opening || 0;
                    const inward = stock.inward || 0;
                    const issued = stock.issued || 0;
                    const damaged = stock.damaged || 0;
                    const allocated = Math.abs(stock.allocated || 0);
                    const mip = stock.mip || 0;

                    // inhand calculation are ( opening + inward -issued - Allocate - Damaged )
                    const inHand =
                      opening + inward - issued - allocated - damaged;
                    const isLow =
                      inHand < (stock.minLevel || 0) || inHand < allocated;
                    /* PAGINATION COMMENTED OUT - Calculating actual index for pagination */
                    // const actualIndex = (currentPage - 1) * itemsPerPage + index;
                    const actualIndex = index;

                    let badgeClass = "bg-green-100 text-green-800 border border-green-200";
                    if (inHand < 0) {
                      badgeClass = "bg-red-100 text-red-800 border border-red-200";
                    } else if (inHand < (stock.minLevel || 0)) {
                      badgeClass = "bg-amber-100 text-amber-800 border border-amber-200";
                    }

                    return (
                      <tr
                        key={item._id || item.id}
                        className="group hover:bg-slate-50 transition-colors duration-200 border-b border-slate-200"
                      >
                        <td className="px-2 sm:px-4 py-1 border-r border-slate-200 text-center text-slate-400 text-xs">
                          {(actualIndex + 1).toString().padStart(2, "0")}
                        </td>
                        <td className="px-1 sm:px-2 py-1 border-r border-slate-200 text-center text-slate-500 text-xs">
                          {item.itemCode || "-"}
                        </td>
                        <td className="px-2 sm:px-4 py-1 font-semibold border-r border-slate-200 text-slate-900 text-xs sm:text-xs leading-tight truncate">
                          <div className="">
                            <span className="pr-3">{item.name}</span>
                            {isLow && (
                              <span className="mt-0.5 inline-flex items-center text-[9px] sm:text-[10px] text-red-500 bg-red-50 px-1.5 py-0.5 rounded border border-red-100">
                                <AlertCircle className="w-3 h-3 mr-1" /> Low
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-2 sm:px-4 py-1 border-r border-slate-200 text-xs text-slate-500 text-center">
                          {item.baseUnit || "kg"}
                        </td>
                        <td className="px-2 sm:px-4 py-1 border-r border-slate-200 text-slate-500 text-xs text-center">
                          {(stock.minLevel || 0).toFixed(2)}
                        </td>
                        <td className="px-2 sm:px-4 py-1 border-r border-slate-200 text-slate-600 text-xs text-center">
                          {opening.toFixed(2)}
                        </td>
                        <td className="px-2 sm:px-4 py-1 border-r border-slate-200 text-slate-600 text-xs text-center">
                          {inward.toFixed(2)}
                        </td>
                        <td className="px-2 sm:px-4 py-1 border-r border-slate-200 text-slate-600 text-xs text-center">
                          {issued.toFixed(2)}
                        </td>
                        <td className="px-2 sm:px-4 py-1 border-r border-slate-200 text-slate-600 text-xs text-center">
                          {damaged.toFixed(2)}
                        </td>
                        <td className="px-2 sm:px-4 py-1 border-r border-slate-200 text-slate-600 text-xs text-center">
                          {allocated.toFixed(2)}
                        </td>
                        <td 
                          className="px-2 sm:px-4 py-1 border-r border-slate-200 text-blue-600 text-xs text-center font-medium bg-blue-50/50 cursor-pointer hover:bg-blue-100 transition-colors"
                          onClick={() => mip > 0 && handleMipClick(item)}
                          title={mip > 0 ? "Click to view MIP details" : "No items in pipeline"}
                        >
                          {mip > 0 ? (
                            <span className="underline decoration-dotted">{mip.toFixed(2)}</span>
                          ) : (
                            <span>{mip.toFixed(2)}</span>
                          )}
                        </td>
                        <td className="px-2 sm:px-4 py-1 border-r border-slate-200 text-right border-l border-slate-100">
                           <span className={`inline-flex items-center justify-center px-2 py-0 rounded-full text-[10px] font-bold ${badgeClass}`}>
                              {inHand.toFixed(2)}
                           </span>
                        </td>
                      </tr>
                    );
                  })}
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
                          <p className="text-xs sm:text-sm">
                            No stock items found.
                          </p>
                        </div>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            {/* PAGINATION COMMENTED OUT - Pagination component removed */}
            {/* <Pagination 
                currentPage={currentPage}
                totalPages={Math.ceil(filteredItems.length / itemsPerPage)}
                onPageChange={setCurrentPage}
                itemsPerPage={itemsPerPage}
                totalItems={filteredItems.length}
            /> */}
          </div>
        </>
      ) : (
        /* Active Production Tab Content (Grouped by FG) */
        <div className="bg-white rounded-xl shadow-xs border border-slate-100 overflow-hidden flex flex-col">
          <div className="px-1 py-1 border-b border-slate-100 bg-white flex flex-col md:flex-row items-center justify-between gap-2">
            <div className="flex items-center gap-3 w-full sm:w-auto">
              <div className="p-2 bg-green-50 rounded-lg text-green-600">
                <Box className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-bold text-xs text-slate-900">
                  Active Production Summary
                </h3>
                <p className="text-[10px] text-slate-500">
                  Aggregated production plans by product.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 w-full md:w-auto">
              <div className="relative flex-1 md:w-80 group">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 group-focus-within:text-brand-red transition-colors" />
                <input
                  type="text"
                  placeholder="Search active production..."
                  value={activeProductionSearchTerm}
                  onChange={(e) => setActiveProductionSearchTerm(e.target.value)}
                  className="w-full pl-10 pr-4 py-1 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-brand-red focus:ring-1 focus:ring-brand-red transition-all placeholder:text-slate-400"
                />
              </div>
              <button
                onClick={() => setActiveProductionSearchTerm('')}
                disabled={!activeProductionSearchTerm}
                className={`px-3 py-1 text-sm font-semibold rounded-lg border transition-colors flex items-center justify-center ${
                  activeProductionSearchTerm 
                    ? "text-slate-500 hover:text-slate-700 bg-slate-200 hover:bg-slate-200 border-slate-200 cursor-pointer" 
                    : "text-slate-800 bg-slate-300 border-slate-100 cursor-not-allowed"
                }`}
              >
                Reset
              </button>
            </div>
          </div>

          <div className="overflow-x-auto max-h-[70vh] overflow-y-auto">
            {filteredActiveProduction.length === 0 ? (
              <div className="p-10 text-center text-slate-400 text-sm">
                No active production plans found.
              </div>
            ) : (
              <table className="w-full table-auto text-left border-collapse">
                <thead className="sticky top-0 bg-white z-10 shadow-sm">
                  <tr className="border-b border-slate-100 text-[10px] bg-gray-200 sm:text-xs font-semibold text-gray-700 tracking-wider">
                    <th className="px-3 sm:px-4 py-2 w-8"></th>
                    <th className="px-3 sm:px-4 py-2 w-10 min-w-[120px]">Date & Time</th>
                    <th className="px-3 sm:px-4 py-2 min-w-[100px]">Batch ID</th>
                    <th className="px-3 sm:px-4 py-2 min-w-[120px]">Product Name</th>
                    <th className="px-3 sm:px-4 py-2 min-w-[100px]">BOM Name</th>
                    <th className="px-3 sm:px-4 py-2 min-w-[100px]">Created By</th>
                    <th className="px-3 sm:px-4 py-2 text-right min-w-[80px]">Planned</th>
                    <th className="px-3 sm:px-4 py-2 text-right min-w-[80px]">Issued</th>
                    <th className="px-3 sm:px-4 py-2 text-right min-w-[80px]">Returned</th>
                    <th className="px-3 sm:px-4 py-2 text-right min-w-[80px]">Pending</th>
                    <th className="px-3 sm:px-4 py-2 text-center w-24 sm:w-28 min-w-[90px]">Status</th>
                    <th className="px-3 sm:px-4 py-2 text-center w-24 sm:w-32 min-w-[90px]">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredActiveProduction.map((log) => {
                    let statusColor = "bg-blue-100 text-blue-700";
                    if (log.status === "Partial")
                      statusColor = "bg-orange-100 text-orange-700";
                    const batchIdShort = `BTH-${(log._id || '').toString().slice(-6).toUpperCase()}`;

                    let bomName = log.bomName || '-';
                    if ((!log.bomName || log.bomName === '-') && log.bomId) {
                      const foundBOM = allBOMs.find(b => b._id === log.bomId);
                      if (foundBOM) bomName = foundBOM.bomName;
                    }
                    
                    const isExpanded = expandedRows[log._id];

                    return (
                        <>
                      <tr
                        key={log._id}
                        onClick={() => toggleRow(log._id)}
                        className={`transition-colors border-b border-slate-200 cursor-pointer ${isExpanded ? "bg-slate-50" : "hover:bg-slate-50"}`}
                      >
                         <td className="border-r border-slate-200 px-3 sm:px-4 py-1 text-center text-slate-400">
                            {isExpanded ? (
                              <ChevronDown className="w-4 h-4" />
                            ) : (
                              <ChevronRight className="w-4 h-4" />
                            )}
                          </td>
                        <td className="border-r border-slate-200 px-1 sm:px-1 py-1 text-xs text-slate-500 whitespace-nowrap">
                          {new Date(log.createdAt).toLocaleString(
                            "en-IN",
                            { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }
                          )}
                        </td>
                        <td className="border-r border-slate-200 whitespace-nowrap px-1 sm:px-1 py-0.5 text-xs text-slate-500 font-bold text-purple-700 bg-purple-50 rounded w-fit px-2 inline-block">
                             {batchIdShort}
                        </td>
                        <td className="border-r border-slate-200 whitespace-nowrap px-1 sm:px-1 py-1 text-xs text-slate-900">
                          {log.fgName}
                        </td>
                        <td className="border-r border-slate-200 px-1 sm:px-1 py-1 text-xs text-slate-500 truncate">
                          {bomName}
                        </td>
                        <td className="border-r border-slate-200 px-1 sm:px-1 py-1 text-xs text-slate-500 truncate">
                          {log.createdBy?.name || "System"}
                        </td>
                        <td className="border-r border-slate-200 px-1 sm:px-1 py-1 text-right text-xs text-slate-900 font-semibold">
                          {log.quantity}
                        </td>
                        <td className="border-r border-slate-200 px-1 sm:px-1 py-1 text-right text-xs text-slate-600">
                          {log.issuedQty || 0}
                        </td>
                        <td className="border-r border-slate-200 px-1 sm:px-1 py-1 text-right text-xs text-slate-600">
                          {log.returnedQty || 0}
                        </td>
                        <td className="border-r border-slate-200 px-1 sm:px-1 py-1 text-right text-xs text-slate-600 font-medium">
                          {log.quantity - (log.issuedQty || 0) + (log.returnedQty || 0)}
                        </td>
                        <td className="border-r border-slate-200 whitespace-nowrap px-1 sm:px-1 py-1 text-center">
                          <span
                            className={`inline-flex items-center px-2 py-1 rounded text-[10px] uppercase font-semibold ${statusColor}`}
                          >
                            {log.status}
                          </span>
                        </td>
                        <td className="border-r border-slate-200 text-right px-1 sm:px-1 py-1 flex gap-2 justify-center items-center">
                          {/* Actions */}
                          {log.status === "Allocated" && (
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                handleCancelProduction(
                                  log._id || log.id,
                                );
                              }}
                              className="p-0.5 bg-white border border-slate-200 text-slate-400 hover:text-red-600 hover:bg-red-50 text-xs rounded-lg shadow-sm transition-all"
                              title="Cancel Plan"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              openIssueModal(log);
                            }}
                            disabled={log.status === 'Production Closed' || (log.quantity - (log.issuedQty || 0) + (log.returnedQty || 0)) === 0}
                            title={log.status === 'Production Closed' ? 'Issuance is disabled — Production is Closed' : (log.quantity - (log.issuedQty || 0) + (log.returnedQty || 0)) === 0 ? 'No pending quantity to issue' : 'Issue materials for this batch'}
                            className={`px-3 py-0.5 text-[10px] text-right font-semibold rounded shadow-sm transition-all uppercase tracking-wide ${
                              log.status === 'Production Closed' || (log.quantity - (log.issuedQty || 0) + (log.returnedQty || 0)) === 0
                                ? 'bg-gray-200 text-gray-400 cursor-not-allowed shadow-none'
                                : 'bg-brand-red hover:bg-red-700 text-white shadow-red-900/20 active:scale-95'
                            }`}
                          >
                            Issue
                          </button>
                        </td>
                      </tr>
                      {isExpanded && log.bomSnapshot?.ingredients?.length > 0 && (
                        <tr className="bg-slate-50/50">
                          <td colSpan="12" className="px-4 py-4 border-b border-slate-200 shadow-inner">
                            <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
                              <div className="bg-slate-100 px-4 py-2 text-xs font-bold text-slate-700 border-b border-slate-200 flex items-center gap-2">
                                <Box className="w-4 h-4 text-slate-500" />
                                Ingredient Requirements
                              </div>
                              <table className="w-full text-left text-xs">
                                <thead className="bg-slate-50 text-slate-500 font-medium">
                                  <tr>
                                    <th className="px-4 py-2 w-1/3">Raw Material</th>
                                    <th className="px-4 py-2 text-right">Required / Unit</th>
                                    <th className="px-4 py-2 text-right">Total Planned Required</th>
                                    <th className="px-4 py-2 text-center">UOM</th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                  {log.bomSnapshot.ingredients.map((item, idx) => {
                                      const materialName = item.rmId?.name || 'Unknown';
                                      const perUnit = item.qty || 0;
                                      const totalRequired = perUnit * (log.quantity || 0);
                                      
                                      return (
                                        <tr key={idx} className="hover:bg-slate-50">
                                          <td className="px-4 py-2 text-slate-700 font-medium">{materialName}</td>
                                          <td className="px-4 py-2 text-slate-600 text-right">{perUnit.toFixed(4)}</td>
                                          <td className="px-4 py-2 text-slate-800 text-right font-semibold">{totalRequired.toFixed(4)}</td>
                                          <td className="px-4 py-2 text-slate-500 text-center">{item.uom || 'kg'}</td>
                                        </tr>
                                      )
                                  })}
                                </tbody>
                              </table>
                            </div>
                          </td>
                        </tr>
                      )}
                      </>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {/* MIP Details Modal */}
      {isMipModalOpen && selectedMipItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-2">
          <div
            className="absolute inset-0 backdrop-blur-xs bg-black/50"
            onClick={closeMipModal}
          ></div>
          <div className="relative w-full max-w-2xl bg-white rounded-xl shadow-xl overflow-hidden">
            <div className="px-3 py-2 border-b border-slate-100 flex items-center justify-between bg-blue-50">
              <div>
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                  <ClipboardList className="w-4 h-4 text-blue-600" />
                  MIP Details - {selectedMipItem.name}
                </h3>
              </div>
              <button
                onClick={closeMipModal}
                className="p-1 hover:bg-white/50 rounded transition-colors"
              >
                <span className="text-slate-500 text-lg leading-none">×</span>
              </button>
            </div>
            <div className="p-2 max-h-[60vh] overflow-y-auto">
              {loadingMipDetails ? (
                <div className="flex items-center justify-center py-6">
                  <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-blue-600"></div>
                  <span className="ml-2 text-slate-600 text-sm">Loading...</span>
                </div>
              ) : mipDetails && mipDetails.breakdown && mipDetails.breakdown.length > 0 ? (
                <>
                  <div className="bg-blue-50 border border-blue-200 rounded px-2 py-1.5 mb-2 flex items-center justify-between">
                    <div className="text-xs text-blue-700">
                      <span className="font-semibold">Total MIP:</span> {mipDetails.totalMIP.toFixed(3)} {selectedMipItem.baseUnit || 'kg'}
                    </div>
                    <div className="text-[10px] text-blue-600 font-medium">
                      {mipDetails.breakdown.length} PO{mipDetails.breakdown.length !== 1 ? 's' : ''}
                    </div>
                  </div>

                  <div className="border border-slate-200 rounded overflow-hidden">
                    <table className="w-full text-xs">
                      <thead>
                        <tr className="bg-gray-50 text-gray-700 text-xs">
                          <th className="px-2 py-1.5 text-left font-semibold">PO Number</th>
                          <th className="px-2 py-1.5 text-center font-semibold">Date & Time</th>
                          <th className="px-2 py-1.5 text-left font-semibold">Supplier</th>
                          <th className="px-2 py-1.5 text-right font-semibold">Ordered</th>
                          <th className="px-2 py-1.5 text-right font-semibold">Inwarded</th>
                          <th className="px-2 py-1.5 text-right font-semibold">MIP</th>
                          <th className="px-2 py-1.5 text-center font-semibold">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {mipDetails.breakdown.map((po, index) => (
                          <tr key={index} className="hover:bg-slate-50">
                            <td className="px-2 py-1.5 font-semibold text-slate-900">{po.poNumber}</td>
                            <td className="px-2 py-1.5 text-center text-slate-500">
                                {new Date(po.createdAt || po.poDate).toLocaleString('en-IN', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                            </td>
                            <td className="px-2 py-1.5 text-slate-600 truncate max-w-[120px]">{po.supplierName}</td>
                            <td className="px-2 py-1.5 text-right text-slate-700">{po.orderedQty.toFixed(2)}</td>
                            <td className="px-2 py-1.5 text-right text-green-600 font-medium">{po.inwardedQty.toFixed(2)}</td>
                            <td className="px-2 py-1.5 text-right text-blue-600 font-bold bg-blue-50">{po.remainingQty.toFixed(2)}</td>
                            <td className="px-2 py-1.5 text-center">
                              <span className={`text-[9px] px-1.5 py-0.5 rounded-full font-medium ${po.status === 'pending' ? 'bg-yellow-100 text-yellow-700' : 'bg-orange-100 text-orange-700'}`}>
                                {po.status === 'pending' ? 'Pending' : 'Partial'}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                      <tfoot>
                        <tr className="bg-slate-100 font-semibold text-[10px]">
                          <td colSpan="3" className="px-2 py-1.5 text-slate-700">Total</td>
                          <td className="px-2 py-1.5 text-right text-slate-700">
                            {mipDetails.breakdown.reduce((sum, po) => sum + po.orderedQty, 0).toFixed(2)}
                          </td>
                          <td className="px-2 py-1.5 text-right text-green-600">
                            {mipDetails.breakdown.reduce((sum, po) => sum + po.inwardedQty, 0).toFixed(2)}
                          </td>
                          <td className="px-2 py-1.5 text-right text-blue-700 bg-blue-100">
                            {mipDetails.totalMIP.toFixed(2)}
                          </td>
                          <td></td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                </>
              ) : (
                <div className="text-center py-6">
                  <ClipboardList className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                  <p className="text-slate-500 text-sm">No MIP data found</p>
                </div>
              )}
            </div>
            <div className="px-2 py-1.5 border-t border-slate-100 bg-slate-50 flex justify-end">
              <button
                onClick={closeMipModal}
                className="px-3 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-200 border border-slate-200 rounded transition-colors"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Issue Modal (Enhanced with Batch ID and Materials Preview) */}
      {isIssueModalOpen && selectedBatch && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="absolute inset-0 backdrop-blur-xs bg-black/50"
            onClick={() => setIsIssueModalOpen(false)}
          ></div>
          <div className="relative w-full max-w-lg bg-white rounded-2xl shadow-xl overflow-hidden animate-[scale_0.2s_ease-out]">
            <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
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
                    className="w-full rounded-lg border border-slate-200 bg-white px-4 py-2 text-slate-900 focus:outline-none focus:ring-2 focus:ring-brand-red/20 focus:border-brand-red min-h-10"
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
                    className="w-full sm:w-auto px-5 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-100 border border-slate-200 rounded-lg transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="w-full sm:w-auto px-5 py-2 text-sm font-bold text-white bg-brand-red rounded-lg hover:bg-red-700 shadow-lg shadow-red-900/20 transition-all active:scale-95"
                  >
                    Confirm Issue
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Cancel Confirmation Modal */}
      <AlertModal
        isOpen={cancelModal.isOpen}
        onClose={() => setCancelModal({ isOpen: false, logId: null })}
        title="Cancel Production Plan"
        message="Are you sure you want to CANCEL this production plan? Stock allocation will be reverted."
        type="warning"
        confirmText="Yes, Cancel Plan"
        cancelText="No, Keep Plan"
        onConfirm={proceedWithCancellation}
      />
    </div>
  );
}
