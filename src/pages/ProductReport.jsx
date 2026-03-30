import { useState, useEffect } from "react";
import { useStore } from "../store";
import {
  Package,
  TrendingUp,
  TrendingDown,
  Download,
  Search,
  Filter,
  ChevronDown,
  Calendar,
} from "lucide-react";
import Pagination from "../components/Pagination";

export default function ProductReport() {
  const { getAuthHeaders, getAuthHeadersWithWorkspace, API_URL, currentWorkspace } = useStore();

  const [reportData, setReportData] = useState([]);
  const [summary, setSummary] = useState({});
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 15;

  const fetchReportData = async () => {
    if (!currentWorkspace) return;
    setLoading(true);
    try {
      const headers = getAuthHeadersWithWorkspace();
      
      // Build query parameters
      const queryParams = new URLSearchParams();
      if (startDate) queryParams.append('startDate', startDate);
      if (endDate) queryParams.append('endDate', endDate);
      
      const url = `${API_URL}/production/product-report${queryParams.toString() ? '?' + queryParams.toString() : ''}`;
      
      const res = await fetch(url, {
        headers,
      });
      if (res.ok) {
        const data = await res.json();
        setReportData(data.reportData || []);
        setSummary(data.summary || {});
      }
    } catch (err) {
      console.error("Failed to fetch product report:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReportData();
  }, [currentWorkspace, startDate, endDate]);

  const uniqueCategories = [...new Set(reportData.map((r) => r.category))].filter(Boolean).sort();

  const filteredData = reportData.filter((record) => {
    const searchLower = searchTerm.toLowerCase();
    const matchesSearch =
      !searchTerm ||
      record.fgName?.toLowerCase().includes(searchLower) ||
      record.category?.toLowerCase().includes(searchLower);
    const matchesCategory =
      categoryFilter === "all" || record.category === categoryFilter;
    return matchesSearch && matchesCategory;
  });

  const paginatedData = filteredData.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  );

  const filteredSummary = {
    totalProducts: filteredData.length,
    totalRecords: filteredData.reduce((sum, r) => sum + (r.recordCount || 0), 0),
    totalBatches: filteredData.reduce((sum, r) => sum + (r.totalPlannedBatches || 0), 0),
    totalExpectedOutput: filteredData.reduce((sum, r) => sum + (r.totalExpectedOutput || 0), 0),
    totalActualOutput: filteredData.reduce((sum, r) => sum + (r.totalActualOutput || 0), 0),
    totalVariance: filteredData.reduce((sum, r) => sum + (r.totalVariance || 0), 0),
    avgVariancePercent:
      filteredData.length > 0
        ? (
            filteredData.reduce((sum, r) => sum + (r.avgVariancePercent || 0), 0) /
            filteredData.length
          ).toFixed(2)
        : 0,
  };

  const handleExportCSV = () => {
    const headers = [
      "Product Name",
      "Category",
      "Records (Batches)",
      "Lot Qty",
      "Expected Output",
      "Actual Output",
      "Variance",
      "Avg Variance %",
      "Unit",
    ];

    const rows = filteredData.map((record) => [
      record.fgName,
      record.category,
      record.recordCount,
      record.totalPlannedBatches,
      record.totalExpectedOutput ?? 0,
      record.totalActualOutput ?? 0,
      record.totalVariance ?? 0,
      record.avgVariancePercent ?? 0,
      record.yieldUom ?? "kg",
    ]);

    const csvContent = [
      headers.join(","),
      ...rows.map((row) => row.map((cell) => `"${cell}"`).join(",")),
    ].join("\n");

    const blob = new Blob([csvContent], { type: "text/csv" });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `product-report-${new Date().toISOString().split("T")[0]}.csv`;
    a.click();
    window.URL.revokeObjectURL(url);
  };

  return (
    <div className="text-gray-900 bg-gray-50">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-2">
        <div>
          <h1 className="text-lg font-semibold text-gray-900">
            Product Report
          </h1>
          <p className="text-gray-600 text-xs">
            Consolidated output by product (Malpuri, sweets, etc.) across all dates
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

      <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-6 gap-2 sm:gap-4 mb-2">
        <div className="bg-white rounded-xl shadow-sm border border-slate-100 p-1 sm:p-3">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">
            Products
            <span className="text-sm font-bold text-slate-700 uppercase tracking-wider mb-1">
              {filteredSummary.totalProducts}
            </span>
          </div>
        </div>
        <div className="bg-slate-50 rounded-xl shadow-sm border border-slate-100 p-1 sm:p-3">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-600 uppercase tracking-wider mb-1">
            Records
            <span className="text-sm font-bold text-slate-600 uppercase tracking-wider mb-1">
              {filteredSummary.totalRecords}
            </span>
          </div>
        </div>
        <div className="bg-blue-50 rounded-xl shadow-sm border border-blue-100 p-1 sm:p-3">
          <div className="flex items-center justify-between text-xs font-semibold text-blue-700 uppercase tracking-wider mb-1">
            Lot Qty
            <span className="text-sm font-bold text-blue-700 uppercase tracking-wider mb-1">
              {filteredSummary.totalBatches.toFixed(0)}
            </span>
          </div>
        </div>
        <div className="bg-amber-50 rounded-xl shadow-sm border border-amber-100 p-1 sm:p-3">
          <div className="flex items-center justify-between text-xs font-semibold text-amber-700 uppercase tracking-wider mb-1">
            Expe. Output
            <span className="text-sm font-bold text-amber-700 uppercase tracking-wider mb-1">
              {filteredSummary.totalExpectedOutput.toFixed(0)} kg
            </span>
          </div>
        </div>
        <div className="bg-green-50 rounded-xl shadow-sm border border-green-100 p-1 sm:p-3">
          <div className="flex items-center justify-between text-xs font-semibold text-green-700 uppercase tracking-wider mb-1">
            Actual Output
            <span className="text-sm font-bold text-green-700 uppercase tracking-wider mb-1">
              {filteredSummary.totalActualOutput.toFixed(0)} kg
            </span>
          </div>
        </div>
        <div className={`rounded-xl shadow-sm border p-1 sm:p-3 ${
            filteredSummary.totalVariance >= 0
              ? "bg-green-50 border-green-100"
              : "bg-red-50 border-red-100"
          }`}>
        <div
          className="flex items-center justify-between"
        >
          <div
            className={`text-sm font-semibold uppercase sm:whitespace-nowrap tracking-wider mb-1 flex items-center gap-1 ${
              filteredSummary.totalVariance >= 0
                ? "text-green-700"
                : "text-red-700"
            }`}
          >
            {/* {filteredSummary.totalVariance >= 0 ? (
              <TrendingUp className="w-3 h-3" />
            ) : (
              <TrendingDown className="w-3 h-3" />
            )} */}
            Total Variance
          </div>
          <div
            className={`text-sm font-bold ${
              filteredSummary.totalVariance >= 0
                ? "text-green-700"
                : "text-red-700"
            }`}
          >
            {filteredSummary.totalVariance >= 0 ? "+" : ""}
            {filteredSummary.totalVariance.toFixed(2)}
          </div>
        </div>
        </div>
      </div>

      <div className="bg-gray-50 rounded-xl shadow-sm border border-slate-100 p-1 mb-2">
        <div className="grid grid-cols-1 md:grid-cols-5 gap-2 sm:gap-4">
          <div className="relative flex gap-2 col-span-1 md:col-span-2">
            <div className="relative w-full group">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 group-focus-within:text-brand-red transition-colors" />
              <input
                type="text"
                placeholder="Search product or category..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-10 pr-4 py-1 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-brand-red focus:ring-1 focus:ring-brand-red transition-all placeholder:text-slate-400"
              />
            </div>
            <button
               onClick={() => {
                 setSearchTerm("");
                 setCategoryFilter("all");
                 setStartDate("");
                 setEndDate("");
               }}
               disabled={!searchTerm && categoryFilter === "all" && !startDate && !endDate}
               className={`px-3 py-1 text-sm font-semibold rounded-lg border transition-colors flex items-center justify-center ${
                 searchTerm || categoryFilter !== "all" || startDate || endDate
                   ? "text-slate-500 hover:text-slate-700 bg-slate-200 hover:bg-slate-200 border-slate-200 cursor-pointer"
                   : "text-slate-800 bg-slate-300 border-slate-100 cursor-not-allowed"
               }`}
             >
               Reset
             </button>
          </div>
          <div className="relative col-span-1">
            <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              placeholder="From Date"
              className="w-full pl-10 pr-4 py-1 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-red/20 focus:border-brand-red"
            />
          </div>
          <div className="relative col-span-1">
            <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              placeholder="To Date"
              min={startDate}
              className="w-full pl-10 pr-4 py-1 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-red/20 focus:border-brand-red"
            />
          </div>
          <div className="relative col-span-1">
            <Filter className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="w-full pl-10 pr-4 py-1 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-red/20 focus:border-brand-red appearance-none"
            >
              <option value="all">All Categories</option>
              {uniqueCategories.map((category) => (
                <option key={category} value={category}>
                  {category}
                </option>
              ))}
            </select>
            <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
          </div>
        </div>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-slate-100 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm border-collapse">
            <thead className="sticky top-0 z-10 shadow-sm">
              <tr className="text-gray-700 text-xs font-semibold tracking-wide">
                <th className="px-4 py-2 whitespace-nowrap sticky top-0 bg-gray-200 z-20">
                  Product Name
                </th>
                <th className="px-4 py-2 whitespace-nowrap sticky top-0 bg-gray-200 z-20">
                  Category
                </th>
                <th className="px-4 py-2 whitespace-nowrap text-right sticky top-0 bg-gray-200 z-20">
                  Records
                </th>
                <th className="px-4 py-2 whitespace-nowrap text-right sticky top-0 bg-gray-200 z-20">
                  Lot Qty
                </th>
                <th className="px-4 py-2 whitespace-nowrap text-right sticky top-0 bg-gray-200 z-20">
                  Expected (kg)
                </th>
                <th className="px-4 py-2 whitespace-nowrap text-right sticky top-0 bg-gray-200 z-20">
                  Actual (kg)
                </th>
                <th className="px-4 py-2 whitespace-nowrap text-right sticky top-0 bg-gray-200 z-20">
                  Variance
                </th>
                <th className="px-4 py-2 whitespace-nowrap text-right sticky top-0 bg-gray-200 z-20">
                  Avg Variance %
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td
                    colSpan={8}
                    className="px-4 py-8 text-center text-slate-500"
                  >
                    Loading product report...
                  </td>
                </tr>
              ) : paginatedData.length === 0 ? (
                <tr>
                  <td
                    colSpan={8}
                    className="px-4 py-8 text-center text-slate-500"
                  >
                    No products found matching your filters.
                  </td>
                </tr>
              ) : (
                paginatedData.map((record) => {
                  const variance = record.totalVariance || 0;
                  const varianceColor =
                    variance > 0
                      ? "text-green-600"
                      : variance < 0
                        ? "text-red-600"
                        : "text-slate-600";

                  return (
                    <tr
                      key={record.fgName}
                      className="border-r border-slate-200 hover:bg-slate-50 transition-colors"
                    >
                      <td className="border-r border-slate-200 whitespace-nowrap px-4 py-1 text-xs text-slate-900">
                        {record.fgName}
                      </td>
                      <td className="border-r border-slate-200 px-4 py-1 text-slate-600 text-xs">
                        <span className="bg-blue-50 text-blue-700 px-2 py-0.5 rounded text-[10px] border border-blue-100">
                          {record.category}
                        </span>
                      </td>
                      <td className="border-r border-slate-200 px-4 py-1 text-right text-slate-600 text-xs">
                        {record.recordCount}
                      </td>
                      <td className="border-r border-slate-200 px-4 py-1 text-right text-slate-600 text-xs">
                        {record.totalPlannedBatches}
                      </td>
                      <td className="border-r border-slate-200 px-4 py-1 text-right text-amber-600 text-xs">
                        {record.totalExpectedOutput ?? 0}
                      </td>
                      <td className="border-r border-slate-200 px-4 py-1 text-right text-xs">
                        <span className="text-green-700">
                          {record.totalActualOutput ?? 0}
                        </span>
                      </td>
                      <td
                        className={`border-r border-slate-200 px-4 py-1 text-right text-xs ${varianceColor}`}
                      >
                        {variance > 0 ? "+" : ""}
                        {variance.toFixed(2)}
                      </td>
                      <td
                        className={`border-r border-slate-200 px-4 py-1 text-right text-xs ${varianceColor}`}
                      >
                        {(record.avgVariancePercent ?? 0) > 0 ? "+" : ""}
                        {record.avgVariancePercent}%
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
          totalPages={Math.ceil(filteredData.length / itemsPerPage)}
          onPageChange={setCurrentPage}
          totalItems={filteredData.length}
          itemsPerPage={itemsPerPage}
        />
      </div>
    </div>
  );
}
