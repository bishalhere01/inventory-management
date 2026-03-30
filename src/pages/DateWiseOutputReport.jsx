import { useState, useEffect } from "react";
import { useStore } from "../store";
import {
  FileText,
  Calendar,
  Package,
  TrendingUp,
  TrendingDown,
  Download,
  Search,
  Filter,
  ChevronDown,
  Eye,
  X,
} from "lucide-react";
import Pagination from "../components/Pagination";

export default function DateWiseOutputReport() {
  const { getAuthHeaders, getAuthHeadersWithWorkspace, API_URL, currentWorkspace } = useStore();

  const [reportData, setReportData] = useState([]);
  const [summary, setSummary] = useState({});
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [dateFilter, setDateFilter] = useState({
    startDate: "",
    endDate: "",
  });
  const [productFilter, setProductFilter] = useState("all");
  const [categoryFilter, setCategoryFilter] = useState("all");

  // Modal state for variant details
  const [selectedRecord, setSelectedRecord] = useState(null);
  const [showVariantModal, setShowVariantModal] = useState(false);

  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 15;

  // Fetch report data
  const fetchReportData = async () => {
    if (!currentWorkspace) return;
    setLoading(true);
    try {
      const headers = getAuthHeadersWithWorkspace();
      const res = await fetch(`${API_URL}/production/date-wise-output-report`, {
        headers,
      });
      if (res.ok) {
        const data = await res.json();
        setReportData(data.reportData || []);
        setSummary(data.summary || {});
      }
    } catch (err) {
      console.error("Failed to fetch date-wise output report:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReportData();
  }, [currentWorkspace]);

  // Get unique products and categories for filters
  const uniqueProducts = [...new Set(reportData.map((r) => r.fgName))].sort();
  const uniqueCategories = [...new Set(reportData.map((r) => r.category))].sort();

  // Filter data
  const filteredData = reportData.filter((record) => {
    // Search filter
    const searchLower = searchTerm.toLowerCase();
    const matchesSearch =
      !searchTerm ||
      record.fgName?.toLowerCase().includes(searchLower) ||
      record.bomName?.toLowerCase().includes(searchLower) ||
      record.category?.toLowerCase().includes(searchLower) ||
      record.date?.includes(searchLower);

    // Date filter
    const recordDate = new Date(record.date);
    const matchesDate =
      (!dateFilter.startDate ||
        recordDate >= new Date(dateFilter.startDate)) &&
      (!dateFilter.endDate || recordDate <= new Date(dateFilter.endDate));

    // Product filter
    const matchesProduct =
      productFilter === "all" || record.fgName === productFilter;

    // Category filter
    const matchesCategory =
      categoryFilter === "all" || record.category === categoryFilter;

    return matchesSearch && matchesDate && matchesProduct && matchesCategory;
  });

  // Pagination
  const paginatedData = filteredData.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  );

  // Calculate filtered summary statistics
  const filteredSummary = {
    totalRecords: filteredData.length,
    totalBatches: filteredData.reduce((sum, r) => sum + (r.plannedQty || 0), 0),
    totalExpectedOutput: filteredData.reduce((sum, r) => sum + (r.expectedOutput || 0), 0),
    totalActualOutput: filteredData.reduce((sum, r) => sum + (r.actualOutput || 0), 0),
    totalVariance: filteredData.reduce((sum, r) => sum + (r.variance || 0), 0),
    avgVariancePercent:
      filteredData.length > 0
        ? (
            filteredData.reduce((sum, r) => sum + (r.variancePercentage || 0), 0) /
            filteredData.length
          ).toFixed(2)
        : 0,
  };

  // Export to CSV
  const handleExportCSV = () => {
    const headers = [
      "Date",
      "Product Name",
      "Category",
      "BOM Name",
      "Planned Batches",
      "Expected Output (kg)",
      "Actual Output (kg)",
      "Variance (kg)",
      "Variance %",
      "Issued Qty",
      "Returned Qty",
      "Created By",
      "Remarks",
    ];

    const rows = filteredData.map((record) => [
      record.date,
      record.fgName,
      record.category,
      record.bomName,
      record.plannedQty,
      record.expectedOutput || 0,
      record.actualOutput || 0,
      record.variance,
      record.variancePercentage,
      `${record.issuedQty || 0} - ${record.returnedQty || 0} = ${(record.issuedQty || 0) - (record.returnedQty || 0)}`,
      record.returnedQty || 0,
      record.createdBy,
      record.remarks || "",
    ]);

    const csvContent = [
      headers.join(","),
      ...rows.map((row) => row.map(cell => `"${cell}"`).join(",")),
    ].join("\n");

    const blob = new Blob([csvContent], { type: "text/csv" });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `date-wise-output-report-${new Date().toISOString().split("T")[0]}.csv`;
    a.click();
    window.URL.revokeObjectURL(url);
  };

  // Open variant details modal
  const handleViewVariants = (record) => {
    setSelectedRecord(record);
    setShowVariantModal(true);
  };

  return (
    <div className="text-gray-900 bg-gray-50">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-2">
        <div>
          <h1 className="text-lg font-semibold text-gray-900">
            Date Wise Output Report / Product Wise
          </h1>
          <p className="text-gray-600 text-xs">
            Comprehensive production output analysis by date and product
          </p>
        </div>
        <button
          onClick={handleExportCSV}
          className="flex items-center justify-center gap-1.5 px-2.5 py-1.5 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors text-xs font-medium"
        >
          <Download className="w-3.5 h-3.5" />
          Export CSV
        </button>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-6 gap-2 sm:gap-4 mb-2">
        <div className="bg-white rounded-xl shadow-sm border border-slate-100 p-1 sm:p-3">
          <div className="flex justify-between items-center text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">
            Total Records
            <span className="text-slate-900 text-sm font-bold">{filteredSummary.totalRecords}</span>
          </div>
          
        </div>
        <div className="bg-blue-50 rounded-xl shadow-sm border border-blue-100 p-1 sm:p-3">
          <div className="flex justify-between items-center text-xs font-semibold text-blue-700 uppercase tracking-wider mb-1">
            Total Batches
            <span className="text-blue-900 text-sm font-bold">{filteredSummary.totalBatches.toFixed(0)}</span>
          </div>
          
        </div>
        <div className="bg-amber-50 rounded-xl shadow-sm border border-amber-100 p-1 sm:p-3">
          <div className="flex justify-between items-center text-xs font-semibold text-amber-700 uppercase tracking-wider mb-1">
            Expe. Output
            <span className="text-amber-900 text-sm font-bold">{filteredSummary.totalExpectedOutput.toFixed(0)} kg</span>
          </div>
          
        </div>
        <div className="bg-green-50 rounded-xl shadow-sm border border-green-100 p-1 sm:p-3">
          <div className="flex justify-between items-center text-xs font-semibold text-green-700 uppercase tracking-wider mb-1">
            {/* <Package className="w-3 h-3" /> */}
            Actual Output
          
          <span className="text-green-900 text-sm font-bold">{filteredSummary.totalActualOutput.toFixed(0)} kg</span>
          </div>
        </div>
        <div className={`rounded-xl shadow-sm border p-1 sm:p-3 ${
          filteredSummary.totalVariance >= 0
            ? "bg-green-50 border-green-100"
            : "bg-red-50 border-red-100"
        }`}>
          <div className={`flex justify-between items-center text-xs font-semibold uppercase tracking-wider mb-1 flex items-center gap-1 ${
            filteredSummary.totalVariance >= 0
              ? "text-green-700"
              : "text-red-700"
          }`}>
            {/* {filteredSummary.totalVariance >= 0 ? (
              <TrendingUp className="w-3 h-3" />
            ) : (
              <TrendingDown className="w-3 h-3" />
            )} */}
            Total Variance
          <span className={`text-sm font-bold ${
            filteredSummary.totalVariance >= 0
              ? "text-green-700"
              : "text-red-700"
          }`}>
            {filteredSummary.totalVariance >= 0 ? "+" : ""}
            {filteredSummary.totalVariance.toFixed(2)}
          </span>
          </div>
        </div>
        <div className="bg-purple-50 rounded-xl shadow-sm border border-purple-100 p-1 sm:p-3">
          <div className="flex justify-between items-center text-xs font-semibold text-purple-700 uppercase tracking-wider mb-1">
            Avg Variance %
          
          <span className="text-purple-900 text-sm font-bold">{filteredSummary.avgVariancePercent}%</span>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-gray-50 rounded-xl shadow-sm border border-slate-100 p-1 mb-2">
        <div className="grid grid-cols-1 md:grid-cols-6 gap-4">
          {/* Search */}
          <div className="relative col-span-2 md:col-span-2 flex gap-2">
            <div className="relative w-full group">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 group-focus-within:text-brand-red transition-colors" />
              <input
                type="text"
                placeholder="Search product, BOM, date..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-10 pr-4 py-1 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-brand-red focus:ring-1 focus:ring-brand-red transition-all placeholder:text-slate-400"
              />
            </div>
              <button
                 onClick={() => {
                   setSearchTerm("");
                   setDateFilter({ startDate: "", endDate: "" });
                   setProductFilter("all");
                   setCategoryFilter("all");
                 }}
                 disabled={!searchTerm && !dateFilter.startDate && !dateFilter.endDate && productFilter === "all" && categoryFilter === "all"}
                 className={`px-3 py-1 text-sm font-semibold rounded-lg border transition-colors flex items-center justify-center ${
                   searchTerm || dateFilter.startDate || dateFilter.endDate || productFilter !== "all" || categoryFilter !== "all"
                     ? "text-slate-500 hover:text-slate-700 bg-slate-200 hover:bg-slate-200 border-slate-200 cursor-pointer"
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
              onChange={(e) =>
                setDateFilter({ ...dateFilter, startDate: e.target.value })
              }
              className="w-full pl-10 pr-4 py-1 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-red/20 focus:border-brand-red"
            />
          </div>

          {/* End Date */}
          <div className="relative">
            <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="date"
              value={dateFilter.endDate}
              onChange={(e) =>
                setDateFilter({ ...dateFilter, endDate: e.target.value })
              }
              className="w-full pl-10 pr-4 py-1 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-red/20 focus:border-brand-red"
            />
          </div>

          {/* Product Filter */}
          <div className="relative">
            <Filter className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <select
              value={productFilter}
              onChange={(e) => setProductFilter(e.target.value)}
              className="w-full pl-10 pr-4 py-1 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-red/20 focus:border-brand-red appearance-none"
            >
              <option value="all">All Products</option>
              {uniqueProducts.map((product) => (
                <option key={product} value={product}>
                  {product}
                </option>
              ))}
            </select>
            <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
          </div>

          {/* Category Filter */}
          <div className="relative">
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

      {/* Table */}
      <div className="bg-white rounded-xl shadow-sm border border-slate-100 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm border-collapse">
            <thead className="sticky top-0 z-10 shadow-sm">
              <tr className="text-gray-700 text-xs font-semibold tracking-wide">
                <th className="bg-gray-200 px-4 py-2 sticky top-0 z-20">
                  Date & Time
                </th>
                <th className="bg-gray-200 whitespace-nowrap px-4 py-2 sticky top-0 z-20">
                  Product Name
                </th>
                <th className="bg-gray-200 px-4 py-2 sticky top-0 z-20">
                  Category
                </th>
                <th className="bg-gray-200 whitespace-nowrap px-4 py-2 sticky top-0 z-20">
                  BOM Name
                </th>
                <th className="bg-gray-200 px-4 py-2 text-right sticky top-0 z-20">
                  Batches
                </th>
                <th className="bg-gray-200 whitespace-nowrap px-4 py-2 text-right sticky top-0 z-20">
                  Expected (kg)
                </th>
                <th className="bg-gray-200 whitespace-nowrap px-4 py-2 text-right sticky top-0 z-20">
                  Actual (kg)
                </th>
                <th className="bg-gray-200 whitespace-nowrap px-4 py-2 text-right sticky top-0 z-20">
                  Variance
                </th>
                <th className="bg-gray-200 whitespace-nowrap px-4 py-2 text-right sticky top-0 z-20">
                  Variance %
                </th>
                <th className="bg-gray-200 whitespace-nowrap px-4 py-2 text-right sticky top-0 z-20">
                  Issued Qty
                </th>
                <th className="bg-gray-200 whitespace-nowrap px-4 py-2 text-right sticky top-0 z-20">
                  Returned Qty
                </th>
                <th className="bg-gray-200 px-4 py-2 text-center sticky top-0 z-20">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td
                    colSpan={10}
                    className="px-4 py-8 text-center text-slate-500"
                  >
                    Loading report data...
                  </td>
                </tr>
              ) : paginatedData.length === 0 ? (
                <tr>
                  <td
                    colSpan={10}
                    className="px-4 py-8 text-center text-slate-500"
                  >
                    No records found matching your filters.
                  </td>
                </tr>
              ) : (
                paginatedData.map((record) => {
                  const variance = record.variance || 0;
                  const varianceColor =
                    variance > 0
                      ? "text-green-600"
                      : variance < 0
                        ? "text-red-600"
                        : "text-slate-600";

                  return (
                    <tr
                      key={record._id}
                      className="hover:bg-slate-50 transition-colors"
                    >
                      <td className="border-r border-slate-200 px-4 py-1 text-slate-500 whitespace-nowrap text-xs">
                        {new Date(record.createdAt || record.date).toLocaleString("en-IN", {
                          day: "2-digit",
                          month: "short",
                          year: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                          hour12: true,
                        })}
                      </td>
                      <td className="border-r border-slate-200 whitespace-nowrap px-4 py-1 text-xs text-slate-900">
                        {record.fgName}
                      </td>
                      <td className="border-r border-slate-200 px-4 py-1 text-slate-600 text-xs">
                        <span className="bg-blue-50 text-blue-700 px-2 py-0.5 rounded text-[10px] border border-blue-100">
                          {record.category}
                        </span>
                      </td>
                      <td className="border-r border-slate-200 whitespace-nowrap px-4 py-1 text-slate-600 text-xs">
                        {record.bomName}
                      </td>
                      <td className="border-r border-slate-200 px-4 py-1 text-right text-slate-600 text-xs">
                        {record.plannedQty}
                      </td>
                      <td className="border-r border-slate-200 px-4 py-1 text-right text-amber-600 text-xs">
                        {record.expectedOutput || 0}
                      </td>
                      <td className="border-r border-slate-200 px-4 py-1 text-right text-xs">
                        <span className="text-green-700">
                          {record.actualOutput || 0}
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
                        {record.variancePercentage > 0 ? "+" : ""}
                        {record.variancePercentage}%
                      </td>
                      <td className="border-r border-slate-200 px-4 py-1 text-right text-slate-600 text-xs">
                        {record.issuedQty || 0} - {record.returnedQty || 0}
                      </td>
                      <td className="border-r border-slate-200 px-4 py-1 text-right text-red-600 text-xs">
                        {record.returnedQty || 0}
                      </td>
                      <td className="border-r border-slate-200 px-4 py-1 text-center">
                        {record.variantBreakdown && record.variantBreakdown.length > 0 ? (
                          <button
                            onClick={() => handleViewVariants(record)}
                            className="inline-flex items-center gap-1 px-2 py-0.5 bg-indigo-50 text-indigo-700 rounded hover:bg-indigo-100 transition-colors text-[10px] font-medium border border-indigo-100"
                          >
                            <Eye className="w-3 h-3" />
                            Variants
                          </button>
                        ) : (
                          <span className="text-slate-400 text-[10px]">-</span>
                        )}
                      </td>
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

      {/* Variant Details Modal */}
      {showVariantModal && selectedRecord && (
        <div className="fixed inset-0 backdrop-blur-xs bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-3xl w-full max-h-[90vh] overflow-hidden">
            {/* Modal Header */}
            <div className="flex items-center justify-between p-2 pl-3 border-b border-slate-200 bg-gradient-to-r from-indigo-50 to-purple-50">
              <div>
                <h3 className="text-lg font-bold text-slate-900">
                  Variant Breakdown
                </h3>
                <p className="text-xs text-slate-600 mt-0.5">
                  {selectedRecord.fgName} - {new Date(selectedRecord.createdAt || selectedRecord.date).toLocaleString("en-IN", {
                          day: "2-digit",
                          month: "short",
                          year: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                          hour12: true,
                        })}
                </p>
              </div>
              <button
                onClick={() => setShowVariantModal(false)}
                className="p-1.5 hover:bg-slate-200 rounded-lg transition-colors"
              >
                <X className="w-5 h-5 text-slate-600" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-4 overflow-y-auto max-h-[calc(90vh-120px)]">
              {/* Summary Info */}
              <div className="grid grid-cols-2 md:grid-cols-5 gap-3 mb-4">
                <div className="bg-blue-50 rounded-lg p-2 border border-blue-100">
                  <div className="text-[10px] flex items-center justify-between font-semibold text-blue-600 uppercase mb-1">
                    Planned Batches
                    <span className="text-lg font-bold text-blue-700">{selectedRecord.plannedQty}</span>
                  </div>
                </div>
                <div className="bg-amber-50 rounded-lg p-2 border border-amber-100">
                  <div className="text-[10px] flex items-center justify-between font-semibold text-amber-600 uppercase mb-1">
                    Expected Output
                    <span className="text-sm whitespace-nowrap font-bold text-amber-700">{selectedRecord.expectedOutput || 0} {selectedRecord.yieldUom || 'kg'}</span>
                  </div>
                </div>
                <div className="bg-red-50 rounded-lg p-2 border border-red-100">
                  <div className="text-[10px] flex items-center justify-between font-semibold text-red-600 uppercase mb-1">
                    Returned Qty
                    <span className="text-sm whitespace-nowrap font-bold text-red-700">{selectedRecord.returnedQty || 0} kg</span>
                  </div>
                </div>
                <div className="bg-green-50 rounded-lg p-2 border border-green-100">
                  <div className="text-[10px] flex items-center justify-between font-semibold text-green-600 uppercase mb-1">
                    Actual Output
                    <span className="text-sm whitespace-nowrap font-bold text-green-700">{selectedRecord.actualOutput || 0} {selectedRecord.yieldUom || 'kg'}</span>
                  </div>
                </div>
                <div className={`rounded-lg p-2 border ${
                  selectedRecord.variance >= 0
                    ? "bg-green-50 border-green-100"
                    : "bg-red-50 border-red-100"
                }`}>
                  <div className={`text-[10px] flex items-center justify-between font-semibold uppercase mb-1 ${
                    selectedRecord.variance >= 0
                      ? "text-green-600"
                      : "text-red-600"
                  }`}>
                    Variance
                    <span className={`text-sm whitespace-nowrap font-bold ${
                      selectedRecord.variance >= 0
                        ? "text-green-700"
                        : "text-red-700"
                    }`}>{selectedRecord.variance >= 0 ? "+" : ""}
                    {selectedRecord.variance.toFixed(2)}</span>
                  </div>
                </div>
                <div className="bg-purple-50 rounded-lg p-2 border border-purple-100">
                  <div className="text-[10px] flex items-center justify-between font-semibold text-purple-600 uppercase mb-1">
                    Variance%
                    <span className="text-sm whitespace-nowrap font-bold text-purple-700">{selectedRecord.variancePercentage}%</span>
                  </div>
                </div>
              </div>

              {/* Variant Table */}
              <div className="bg-slate-50 rounded-lg p-2 border border-slate-200">
                <h4 className="text-sm font-bold text-slate-900 mb-2">
                  Variant Details
                </h4>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-slate-300">
                        <th className="text-left py-2 px-3 text-xs font-semibold text-slate-700">
                          Variant Name
                        </th>
                        <th className="text-right py-2 px-3 text-xs font-semibold text-slate-700">
                          Quantity
                        </th>
                        <th className="text-right py-2 px-3 text-xs font-semibold text-slate-700">
                          Packing Size
                        </th>
                        <th className="text-center py-2 px-3 text-xs font-semibold text-slate-700">
                          Unit
                        </th>
                        <th className="text-right py-2 px-3 text-xs font-semibold text-slate-700">
                          Calculated Qty
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {selectedRecord.variantBreakdown.map((variant, idx) => (
                        <tr key={idx} className="hover:bg-white transition-colors">
                          <td className="py-1 px-3 text-slate-900 font-medium">
                            {variant.variantName}
                          </td>
                          <td className="py-1 px-3 text-right text-slate-700">
                            {variant.variantQty}
                          </td>
                          <td className="py-1 px-3 text-right text-slate-700">
                            {variant.packingSize}
                          </td>
                          <td className="py-1 px-3 text-center">
                            <span className="bg-slate-200 text-slate-700 px-2 py-0.5 rounded text-[10px] font-bold">
                              {variant.unit}
                            </span>
                          </td>
                          <td className="py-1 px-3 text-right text-slate-900 font-bold">
                            {variant.calculatedQty}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Remarks */}
              {selectedRecord.remarks && (
                <div className="mt-4 bg-yellow-50 rounded-lg p-3 border border-yellow-200">
                  <div className="text-xs font-semibold text-yellow-800 mb-1">
                    Remarks
                  </div>
                  <div className="text-sm text-yellow-900">
                    {selectedRecord.remarks}
                  </div>
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="flex items-center justify-end gap-2 p-2 pr-4 border-t border-slate-200 bg-slate-50">
              <button
                onClick={() => setShowVariantModal(false)}
                className="px-4 py-2 bg-slate-600 text-white rounded-lg hover:bg-slate-700 transition-colors text-sm font-medium"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
