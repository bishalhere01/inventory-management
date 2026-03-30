import { useState, useEffect } from "react";
import { useStore } from "../store"; 
import {
  Calendar,
  Download,
  Search,
  Filter,
  ChevronDown,
  Package,
} from "lucide-react";
import Pagination from "../components/Pagination";

export default function BatchYieldReport() {
  const { getAuthHeadersWithWorkspace, API_URL, currentWorkspace } = useStore();

  const [reportData, setReportData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [dateFilter, setDateFilter] = useState({ startDate: "", endDate: "" });
  const [statusFilter, setStatusFilter] = useState("all"); // all, positive, negative, zero, pending

  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 15;

  // Fetch report data
  const fetchReportData = async () => {
    if (!currentWorkspace) return;
    setLoading(true);
    try {
      const headers = getAuthHeadersWithWorkspace();
      const res = await fetch(`${API_URL}/production/batch-yield-report`, { headers });
      if (res.ok) {
        const data = await res.json();
        setReportData(data);
      }
    } catch (err) {
      console.error("Failed to fetch batch yield report:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReportData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentWorkspace]);

  // Filter data
  const filteredData = reportData.filter((batch) => {
    // Search filter
    const searchLower = searchTerm.toLowerCase();
    const matchesSearch =
      !searchTerm ||
      batch.batchId?.toLowerCase().includes(searchLower) ||
      batch.fgName?.toLowerCase().includes(searchLower) ||
      batch.bomName?.toLowerCase().includes(searchLower);

    // Date filter — based on batch creation date
    const batchDate = new Date(batch.createdAt);
    const matchesDate =
      (!dateFilter.startDate || batchDate >= new Date(dateFilter.startDate)) &&
      (!dateFilter.endDate || batchDate <= new Date(dateFilter.endDate + "T23:59:59"));

    // Variance filter — "pending" means no inward yet
    const variance = batch.variance;
    const matchesStatus =
      statusFilter === "all" ||
      (statusFilter === "pending" && variance === null) ||
      (statusFilter === "positive" && variance !== null && variance > 0) ||
      (statusFilter === "negative" && variance !== null && variance < 0) ||
      (statusFilter === "zero" && variance !== null && variance === 0);

    return matchesSearch && matchesDate && matchesStatus;
  });

  // Pagination
  const paginatedData = filteredData.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  );

  // Summary stats — only consider batches with actual inward data for variance stats
  const inwarded = filteredData.filter((b) => b.variance !== null);
  const summary = {
    totalBatches: filteredData.length,
    pendingInward: filteredData.filter((b) => b.variance === null).length,
    positiveVariance: inwarded.filter((b) => b.variance > 0).length,
    negativeVariance: inwarded.filter((b) => b.variance < 0).length,
    avgVariance:
      inwarded.length > 0
        ? (inwarded.reduce((sum, b) => sum + b.variance, 0) / inwarded.length).toFixed(2)
        : "-",
  };

  // Export to CSV
  const handleExportCSV = () => {
    const headers = [
      "Batch ID", "Date", "Product", "BOM Name",
      "Lot Qty", "Expected Yield", "Actual Yield",
      "Inward Count", "Variance", "Variance %", 
      // "Status",
    ];

    const rows = filteredData.map((batch) => [
      batch.batchId,
      new Date(batch.createdAt).toLocaleDateString("en-IN"),
      `"${batch.fgName}"`,
      `"${batch.bomName}"`,
      batch.plannedQty,
      `${batch.expectedYield} ${batch.yieldUom}`,
      batch.actualYield != null ? `${batch.actualYield} ${batch.yieldUom}` : "Pending",
      batch.inwardCount || 0,
      batch.variance != null ? batch.variance : "N/A",
      batch.variancePercent != null ? `${batch.variancePercent}%` : "N/A",
      batch.status,
    ]);

    const csvContent = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob([csvContent], { type: "text/csv" });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `batch-yield-report-${new Date().toISOString().split("T")[0]}.csv`;
    a.click();
    window.URL.revokeObjectURL(url);
  };

  // Status badge helper
  const getStatusBadge = (status) => {
    const map = {
      "Completed":          "bg-green-100 text-green-700 border-green-200",
      "Partial":            "bg-orange-100 text-orange-700 border-orange-200",
      "Production Closed":  "bg-gray-100 text-gray-600 border-gray-200",
      "Allocated":          "bg-blue-100 text-blue-700 border-blue-200",
    };
    return map[status] || "bg-slate-100 text-slate-600 border-slate-200";
  };

  return (
    <div className="text-gray-900 bg-gray-50">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-2">
        <div>
          <h1 className="text-lg font-semibold text-gray-900">Batch Yield Report</h1>
          <p className="text-gray-600 text-xs">
            Compare planned vs actual output yields across all production batches
          </p>
        </div>
        <button
          onClick={handleExportCSV}
          className="flex items-center justify-center gap-1.5 px-3 py-1 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors text-sm font-semibold"
        >
          <Download className="w-3.5 h-3.5" />
          Export CSV
        </button>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2 sm:gap-3 mb-2">
        <div className="bg-white rounded-xl shadow-sm border border-slate-100 p-1 sm:p-3">
          <div className="flex justify-between items-center text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
            Total Batches
            <span className="text-slate-900 text-sm font-bold">{summary.totalBatches}</span>
          </div>
        </div>
        <div className="bg-yellow-50 rounded-xl shadow-sm border border-yellow-100 p-1 sm:p-3">
          <div className="flex justify-between items-center text-xs font-semibold text-yellow-700 uppercase tracking-wider mb-1">
            Pending Inward
            <span className="text-slate-900 text-sm font-bold">{summary.pendingInward}</span>
          </div>
        </div>
        <div className="bg-green-50 rounded-xl shadow-sm border border-green-100 p-1 sm:p-3">
          <div className="flex justify-between items-center text-xs font-semibold text-green-700 uppercase tracking-wider mb-1">
            Over Yield
            <span className="text-slate-900 text-sm font-bold">{summary.positiveVariance}</span>
          </div>
        </div>
        <div className="bg-red-50 rounded-xl shadow-sm border border-red-100 p-1 sm:p-3">
          <div className="flex justify-between items-center text-xs font-semibold text-red-700 uppercase tracking-wider mb-1">
            Under Yield
            <span className="text-slate-900 text-sm font-bold">{summary.negativeVariance}</span>
          </div>
        </div>
        <div className="bg-blue-50 rounded-xl shadow-sm border border-blue-100 p-1 sm:p-3">
          <div className="flex justify-between items-center text-xs font-semibold text-blue-700 uppercase tracking-wider mb-1">
            Avg Variance
            <span className="text-slate-900 text-sm font-bold">{summary.avgVariance}</span>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-gray-50 rounded-xl shadow-sm border border-slate-100 p-1 mb-2">
        <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
          {/* Search */}
          <div className="relative col-span-2 md:col-span-2 flex gap-2">
            <div className="relative w-full group">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 group-focus-within:text-brand-red transition-colors" />
              <input
                type="text"
                placeholder="Search batch, product, BOM..."
                value={searchTerm}
                onChange={(e) => { setSearchTerm(e.target.value); setCurrentPage(1); }}
                className="w-full pl-10 pr-4 py-1 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-brand-red focus:ring-1 focus:ring-brand-red transition-all placeholder:text-slate-400"
              />
            </div>
            <button
              onClick={() => { setSearchTerm(""); setDateFilter({ startDate: "", endDate: "" }); setStatusFilter("all"); setCurrentPage(1); }}
              disabled={!searchTerm && !dateFilter.startDate && !dateFilter.endDate && statusFilter === "all"}
              className={`px-3 py-1 text-sm font-semibold rounded-lg border transition-colors flex items-center justify-center ${
                searchTerm || dateFilter.startDate || dateFilter.endDate || statusFilter !== "all"
                  ? "text-slate-800 hover:text-slate-900 bg-slate-300 hover:bg-slate-400 border-slate-200 cursor-pointer"
                  : "text-slate-800 bg-slate-300 border-slate-100 cursor-not-allowed"
              }`}
            >
              Reset
            </button>
          </div>

          {/* Start Date */}
          <div className="relative">
            <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="date"
              value={dateFilter.startDate}
              onChange={(e) => { setDateFilter({ ...dateFilter, startDate: e.target.value }); setCurrentPage(1); }}
              className="w-full pl-10 pr-4 py-1 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-red/20 focus:border-brand-red"
            />
          </div>

          {/* End Date */}
          <div className="relative">
            <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="date"
              value={dateFilter.endDate}
              onChange={(e) => { setDateFilter({ ...dateFilter, endDate: e.target.value }); setCurrentPage(1); }}
              className="w-full pl-10 pr-4 py-1 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-red/20 focus:border-brand-red"
            />
          </div>

          {/* Variance Filter */}
          <div className="relative">
            <Filter className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <select
              value={statusFilter}
              onChange={(e) => { setStatusFilter(e.target.value); setCurrentPage(1); }}
              className="w-full pl-10 pr-4 py-1 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-red/20 focus:border-brand-red appearance-none"
            >
              <option value="all">All Batches</option>
              <option value="pending">Pending Inward</option>
              <option value="positive">Over Yield</option>
              <option value="negative">Under Yield</option>
              <option value="zero">Zero Variance</option>
            </select>
            <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl shadow-sm border border-slate-100 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm border-collapse">
            <thead className="sticky top-0 z-10 shadow-sm">
              <tr className="text-gray-700 text-xs font-semibold tracking-wide">
                <th className="px-4 py-2 sticky top-0 bg-gray-200 z-20">Date</th>
                <th className="px-4 py-2 sticky whitespace-nowrap top-0 bg-gray-200 z-20">Batch ID</th>
                <th className="px-4 py-2 sticky whitespace-nowrap top-0 bg-gray-200 z-20">Product</th>
                <th className="px-4 py-2 sticky whitespace-nowrap top-0 bg-gray-200 z-20">BOM</th>
                <th className="px-4 py-2 text-right sticky whitespace-nowrap top-0 bg-gray-200 z-20">Lot Qty</th>
                <th className="px-4 py-2 text-right sticky whitespace-nowrap top-0 bg-gray-200 z-20">Expected Yield</th>
                <th className="px-4 py-2 text-right sticky whitespace-nowrap top-0 bg-gray-200 z-20">Actual Yield</th>
                <th className="px-4 py-2 text-center sticky top-0 bg-gray-200 z-20">Inwards</th>
                <th className="px-4 py-2 text-right sticky top-0 bg-gray-200 z-20">Variance</th>
                <th className="px-4 py-2 text-right sticky top-0 bg-gray-200 z-20">Var %</th>
                {/* <th className="px-4 py-2 text-center sticky top-0 bg-gray-200 z-20">Status</th> */}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={11} className="px-4 py-10 text-center text-slate-400 text-sm">
                    <Package className="w-8 h-8 mx-auto mb-2 text-slate-300" />
                    Loading report data...
                  </td>
                </tr>
              ) : paginatedData.length === 0 ? (
                <tr>
                  <td colSpan={11} className="px-4 py-10 text-center text-slate-400 text-sm">
                    <Package className="w-8 h-8 mx-auto mb-2 text-slate-300" />
                    No batches found matching your filters.
                  </td>
                </tr>
              ) : (
                paginatedData.map((batch) => {
                  const variance = batch.variance;           // can be null (no inward yet)
                  const variancePercent = batch.variancePercent; // can be null
                  const hasInward = variance !== null;

                  const varianceColor = !hasInward
                    ? "text-slate-400"
                    : variance > 0
                      ? "text-green-600"
                      : variance < 0
                        ? "text-red-600"
                        : "text-slate-600";

                  return (
                    <tr
                      key={batch._id}
                      className="hover:bg-slate-50 transition-colors"
                    >
                      {/* Date */}
                      <td className="border-r border-slate-200 px-4 py-1.5 text-slate-500 whitespace-nowrap text-xs">
                        {new Date(batch.createdAt).toLocaleDateString("en-IN", {
                          day: "2-digit", month: "short", year: "numeric",
                        })}
                      </td>

                      {/* Batch ID */}
                      <td className="border-r border-slate-200 whitespace-nowrap px-4 py-1.5">
                        <span className="bg-purple-50 text-purple-700 px-2 py-0.5 rounded text-[10px] font-bold border border-purple-100">
                          {batch.batchId}
                        </span>
                      </td>

                      {/* Product */}
                      <td className="border-r border-slate-200 whitespace-nowrap px-4 py-1.5 text-slate-800 text-xs">
                        {batch.fgName}
                      </td>

                      {/* BOM */}
                      <td className="border-r border-slate-200 whitespace-nowrap px-4 py-1.5 text-slate-500 text-xs">
                        {batch.bomName || "-"}
                      </td>

                      {/* Lot Qty */}
                      <td className="border-r border-slate-200 px-4 py-1.5 text-right text-slate-600 text-xs">
                        {batch.plannedQty}
                      </td>

                      {/* Expected Yield */}
                      <td className="border-r border-slate-200 px-4 py-1.5 text-right text-slate-600 text-xs">
                        <span className="font-medium">{batch.expectedYield}</span>
                        <span className="text-[10px] text-slate-400 ml-1">{batch.yieldUom}</span>
                      </td>

                      {/* Actual Yield — from summed ProductionInward entries */}
                      <td className="border-r border-slate-200 px-4 py-1.5 text-right text-xs">
                        {hasInward ? (
                          <>
                            <span className="font-bold text-slate-700">{batch.actualYield}</span>
                            <span className="text-[10px] text-slate-400 ml-1">{batch.yieldUom}</span>
                          </>
                        ) : (
                          <span className="text-slate-400 italic text-[10px]">Pending</span>
                        )}
                      </td>

                      {/* Inward Count */}
                      <td className="border-r border-slate-200 px-4 py-1.5 text-center">
                        {batch.inwardCount > 0 ? (
                          <span className="bg-indigo-50 text-indigo-700 px-2 py-0.5 rounded text-[10px] font-bold border border-indigo-100">
                            {batch.inwardCount}
                          </span>
                        ) : (
                          <span className="text-slate-300 text-[10px]">—</span>
                        )}
                      </td>

                      {/* Variance */}
                      <td className={`border-r border-slate-200 px-4 py-1.5 text-right text-xs font-bold ${varianceColor}`}>
                        {hasInward ? (
                          <>{variance > 0 ? "+" : ""}{variance.toFixed(2)}</>
                        ) : (
                          <span className="text-slate-300 font-normal">—</span>
                        )}
                      </td>

                      {/* Variance % */}
                      <td className={`border-r border-slate-200 px-4 py-1.5 text-right text-xs font-bold ${varianceColor}`}>
                        {hasInward ? (
                          <>{variancePercent > 0 ? "+" : ""}{variancePercent?.toFixed(2)}%</>
                        ) : (
                          <span className="text-slate-300 font-normal">—</span>
                        )}
                      </td>

                      {/* Status */}
                      {/* <td className="px-4 py-1.5 text-center">
                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold border ${getStatusBadge(batch.status)}`}>
                          {batch.status}
                        </span>
                      </td> */}
                    </tr>
                  );
                })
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
    </div>
  );
}
