import { useState, useEffect } from "react";
import { useStore } from "../store";
import {
  BarChart,
  Bar,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from "recharts";
import {
  TrendingUp,
  TrendingDown,
  Package,
  ShoppingCart,
  Factory,
  DollarSign,
  Calendar,
  Download,
  RefreshCw,
  AlertCircle,
  ChevronDown,
  BarChart as BarChartIcon,
  Box,
  FileText,
} from "lucide-react";

export default function Reports() {
  const { getAuthHeadersWithWorkspace, API_URL, currentWorkspace } = useStore();

  const [reportData, setReportData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [dateRange, setDateRange] = useState({ startDate: "", endDate: "" });
  const [activeTab, setActiveTab] = useState("overview"); // overview, inventory, production, financial

  // Fetch comprehensive report data
  const fetchReportData = async () => {
    if (!currentWorkspace) return;
    setLoading(true);
    try {
      const headers = getAuthHeadersWithWorkspace();
      const params = new URLSearchParams();
      if (dateRange.startDate) params.append("startDate", dateRange.startDate);
      if (dateRange.endDate) params.append("endDate", dateRange.endDate);

      const res = await fetch(
        `${API_URL}/reports/comprehensive?${params.toString()}`,
        { headers }
      );
      if (res.ok) {
        const data = await res.json();
        setReportData(data);
      }
    } catch (err) {
      console.error("Failed to fetch report data:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReportData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentWorkspace]);

  const handleApplyFilter = () => {
    fetchReportData();
  };

  const handleClearFilter = () => {
    setDateRange({ startDate: "", endDate: "" });
    setTimeout(() => fetchReportData(), 100);
  };

  // Export to CSV (Basic implementation)
  const handleExport = () => {
    if (!reportData) return;
    
    const csvData = [];
    csvData.push(["Culinary Inventory Management System", "", "", ""]);
    csvData.push(["Comprehensive Report", "", "", ""]);
    csvData.push([`Generated on: ${new Date().toLocaleDateString()}`, "", "", ""]);
    csvData.push(["", "", "", ""]);
    
    // Summary Section
    csvData.push(["SUMMARY", "", "", ""]);
    csvData.push(["Category", "Metric", "Value", ""]);
    csvData.push(["Inventory", "Total Raw Materials", reportData.summary.inventory.totalRawMaterials, ""]);
    csvData.push(["Inventory", "Total Stock Value", `₹${reportData.summary.inventory.totalStockValue}`, ""]);
    csvData.push(["Inventory", "Low Stock Items", reportData.summary.inventory.lowStockItems, ""]);
    csvData.push(["Production", "Total Batches", reportData.summary.production.totalBatches, ""]);
    csvData.push(["Production", "Completed Batches", reportData.summary.production.completedBatches, ""]);
    csvData.push(["Production", "Avg Yield %", reportData.summary.production.avgYieldPercentage, ""]);
    
    const csvContent = csvData.map(row => row.join(",")).join("\n");
    const blob = new Blob([csvContent], { type: "text/csv" });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `comprehensive_report_${new Date().toISOString().split("T")[0]}.csv`;
    a.click();
  };

  if (loading || !reportData) {
    return (
      <div className="flex justify-center items-center h-96">
        <div className="text-center">
          <Package className="w-8 h-8 mx-auto mb-2 text-slate-300" />
          <p className="text-slate-500 text-sm">Loading Reports...</p>
        </div>
      </div>
    );
  }

  const { summary, charts, tables } = reportData;

  // Colors for charts
  const COLORS = ["#3b82f6", "#10b981", "#f59e0b", "#ef4444", "#8b5cf6", "#ec4899"];

  // Transform stock levels for pie chart — Low Stock = low + out of stock combined
  const stockLevelData = [
    { name: "Healthy", value: charts.stockLevels.healthy, color: "#10b981" },
    { name: "Low Stock", value: charts.stockLevels.lowStock, color: "#f59e0b" },
  ];

  // Transform monthly trends for line chart
  const monthlyTrendsData = {};
  charts.monthlyTrends.forEach((item) => {
    const month = item._id.yearMonth;
    if (!monthlyTrendsData[month]) {
      monthlyTrendsData[month] = { month, INWARD: 0, ISSUANCE: 0, DAMAGED: 0 };
    }
    monthlyTrendsData[month][item._id.type] = parseFloat(item.totalQty.toFixed(2));
  });
  const monthlyTrendsArray = Object.values(monthlyTrendsData).slice(-6);

  // Transform production trends
  const productionTrendsData = charts.productionTrends.map((item) => ({
    month: item._id,
    planned: parseFloat(item.totalPlanned.toFixed(2)),
    actual: parseFloat(item.totalActual.toFixed(2)),
    batches: item.totalBatches,
  }));

  return (
    <div className="text-gray-900 bg-gray-50">
      {/* Header */}
      <div className="flex flex-row items-center justify-between gap-3 mb-2">
        <div>
          <h1 className="text-lg font-semibold text-gray-900">Comprehensive Reports</h1>
          <p className="text-gray-600 text-xs">
            Overview of inventory, production, and financial metrics
          </p>
        </div>

        <div className="flex flex-row items-center gap-2">
          <button
            onClick={handleExport}
            className="flex w-full sm:w-auto items-center justify-center gap-1.5 px-3 py-1 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors text-sm font-semibold h-[30px]"
          >
            <Download className="h-4 w-4" />
            Export
          </button>

          <button
            onClick={fetchReportData}
            className="flex w-full sm:w-auto items-center justify-center gap-1.5 px-3 py-1 bg-slate-200 text-slate-700 rounded-lg hover:bg-slate-300 transition-colors text-sm font-semibold border border-slate-300 h-[30px]"
          >
            <RefreshCw className="h-4 w-4" />
            Refresh
          </button>
        </div>
      </div>

      {/* Tabs and Filters Container */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-2 mb-2">
        {/* Tabs (Left) */}
        <div className="bg-slate-100 p-1 rounded-xl flex flex-nowrap overflow-x-auto no-scrollbar gap-1 w-full lg:w-fit border border-slate-200">
          {[
            { id: "overview", label: "Overview", icon: FileText },
            { id: "inventory", label: "Inventory", icon: Package },
            { id: "production", label: "Production", icon: Factory },
            { id: "financial", label: "Financial", icon: DollarSign },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex-none flex items-center gap-2 px-3 py-1.5 font-semibold transition whitespace-nowrap text-sm rounded-lg ${
                activeTab === tab.id
                  ? "bg-white text-slate-900 shadow-sm"
                  : "text-slate-500 hover:text-slate-700"
              }`}
            >
              <tab.icon className="h-4 w-4" />
              {tab.label}
            </button>
          ))}
        </div>

        {/* Date Range Filter (Right) */}
        <div className="bg-white rounded-xl shadow-sm border border-slate-100 p-1 w-full lg:w-auto">
          <div className="grid grid-cols-2 lg:flex lg:items-center gap-2 sm:gap-3">
            {/* Start Date */}
            <div className="relative min-w-[140px]">
              <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 font-semibold" />
              <input
                type="date"
                value={dateRange.startDate}
                onChange={(e) =>
                  setDateRange({ ...dateRange, startDate: e.target.value })
                }
                className="w-full pl-10 pr-2 py-1 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-red/20 focus:border-brand-red text-slate-900 font-semibold cursor-pointer"
              />
            </div>
            {/* End Date */}
            <div className="relative min-w-[140px]">
              <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 font-semibold" />
              <input
                type="date"
                value={dateRange.endDate}
                onChange={(e) =>
                  setDateRange({ ...dateRange, endDate: e.target.value })
                }
                className="w-full pl-10 pr-2 py-1 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-red/20 focus:border-brand-red text-slate-900 font-semibold cursor-pointer"
              />
            </div>
            {/* Apply Button */}
            <button
              onClick={handleApplyFilter}
              className="px-3 py-1 bg-brand-red text-white rounded-lg hover:bg-red-700 text-sm font-semibold transition h-[30px]"
            >
              Apply
            </button>
            {/* Reset Button */}
            <button
              onClick={handleClearFilter}
              disabled={!dateRange.startDate && !dateRange.endDate}
              className={`px-3 py-1 text-sm font-semibold rounded-lg border transition-colors flex items-center justify-center h-[30px] ${
                dateRange.startDate || dateRange.endDate
                  ? "text-slate-500 hover:text-slate-700 bg-slate-200 hover:bg-slate-200 border-slate-200 cursor-pointer"
                  : "text-slate-800 bg-slate-300 border-slate-100 cursor-not-allowed"
              }`}
            >
              Reset
            </button>
          </div>
        </div>
      </div>

      {/* Overview Tab */}
      {activeTab === "overview" && (
        <div className="space-y-3">
          {/* Summary Cards */}
          <div className="grid grid-cols-2 md:grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-3">
            {/* Inventory Card */}
            <div className="bg-blue-50 rounded-xl shadow-sm border border-blue-100 p-1.5 sm:p-3">
              <div className="flex justify-between items-center text-[10px] sm:text-xs font-semibold text-blue-700 uppercase tracking-wider mb-1">
                Inventory
                <span className="text-blue-900 font-bold text-sm">{summary.inventory.totalRawMaterials}</span>
              </div>
              <p className="text-[10px] sm:text-xs text-blue-600 mb-2 font-medium">Raw Materials</p>
              <div className="pt-2 border-t border-blue-200">
                <div className="flex items-center justify-between text-[11px] sm:text-xs mb-1">
                  <span className="text-blue-600">Stock Value:</span>
                  <span className="text-sm font-bold text-blue-900">
                    ₹{summary.inventory.totalStockValue.toLocaleString()}
                  </span>
                </div>
                {summary.inventory.lowStockItems > 0 && (
                  <div className="flex items-center gap-1 mt-1 text-orange-600">
                    <AlertCircle className="h-3 w-3" />
                    <span className="text-[11px] sm:text-xs font-semibold">
                      {summary.inventory.lowStockItems} Low Stock
                    </span>
                  </div>
                )}
              </div>
            </div>

            {/* Production Card */}
            <div className="bg-green-50 rounded-xl shadow-sm border border-green-100 p-1.5 sm:p-3">
              <div className="flex justify-between items-center text-[10px] sm:text-xs font-semibold text-green-700 uppercase tracking-wider mb-1">
                Production
                <span className="text-green-900 font-bold text-sm">{summary.production.totalBatches}</span>
              </div>
              <p className="text-[10px] sm:text-xs text-green-600 mb-2 font-medium">Total Batches</p>
              <div className="pt-2 border-t border-green-200">
                <div className="flex items-center justify-between text-[11px] sm:text-xs mb-1">
                  <span className="text-green-600">Completed:</span>
                  <span className="text-sm font-bold text-green-900">
                    {summary.production.completedBatches}
                  </span>
                </div>
                <div className="flex items-center gap-1 text-green-600">
                  <TrendingUp className="h-3 w-3" />
                  <span className="text-[11px] sm:text-xs font-semibold">
                    {summary.production.avgYieldPercentage}% Avg Yield
                  </span>
                </div>
              </div>
            </div>

            {/* Finished Goods Card */}
            <div className="bg-purple-50 rounded-xl shadow-sm border border-purple-100 p-1.5 sm:p-3">
              <div className="flex justify-between items-center text-[10px] sm:text-xs font-semibold text-purple-700 uppercase tracking-wider mb-1">
                Finished Goods
                <span className="text-purple-900 font-bold text-sm">{summary.finishedGoods.totalFinishedGoods}</span>
              </div>
              <p className="text-[10px] sm:text-xs text-purple-600 mb-2 font-medium">Products</p>
              <div className="pt-2 border-t border-purple-200">
                <div className="flex items-center justify-between text-[11px] sm:text-xs">
                  <span className="text-purple-600">Total Stock:</span>
                  <span className="text-sm font-bold text-purple-900">
                    {parseFloat(summary.finishedGoods.totalFGStock).toLocaleString()} kg
                  </span>
                </div>
              </div>
            </div>

            {/* Purchase Orders Card */}
            <div className="bg-amber-50 rounded-xl shadow-sm border border-amber-100 p-1.5 sm:p-3">
              <div className="flex justify-between items-center text-[10px] sm:text-xs font-semibold text-amber-700 uppercase tracking-wider mb-1">
                Purchase Orders
                <span className="text-amber-900 font-bold text-sm">{summary.purchaseOrders.totalPOs}</span>
              </div>
              <p className="text-[10px] sm:text-xs text-amber-600 mb-2 font-medium">Total POs</p>
              <div className="pt-2 border-t border-amber-200">
                <div className="flex items-center justify-between text-[11px] sm:text-xs mb-1">
                  <span className="text-amber-600">Pending:</span>
                  <span className="text-sm font-bold text-orange-700">
                    {summary.purchaseOrders.pendingPOs}
                  </span>
                </div>
                <div className="flex items-center justify-between text-[11px] sm:text-xs">
                  <span className="text-amber-600">Value:</span>
                  <span className="text-sm font-bold text-amber-900 text-right">
                    ₹{summary.purchaseOrders.totalPOValue.toLocaleString()}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Charts Row 1 */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
            {/* Stock Levels Pie Chart */}
            <div className="bg-white rounded-xl shadow-sm border border-slate-100 p-4">
              <h3 className="text-sm font-semibold text-slate-800 mb-3 flex items-center gap-2">
                <BarChartIcon className="h-4 w-4 text-blue-600" />
                Stock Level Distribution
              </h3>
              <ResponsiveContainer width="100%" height={280}>
                <PieChart>
                  <Pie
                    data={stockLevelData}
                    cx="50%"
                    cy="50%"
                    labelLine={false}
                    label={({ name, percent }) =>
                      `${name}: ${(percent * 100).toFixed(0)}%`
                    }
                    outerRadius={90}
                    fill="#8884d8"
                    dataKey="value"
                  >
                    {stockLevelData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
              <div className="mt-3 grid grid-cols-2 gap-2">
                {stockLevelData.map((item, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <div
                      className="w-3 h-3 rounded-full"
                      style={{ backgroundColor: item.color }}
                    ></div>
                    <span className="text-xs text-slate-700">
                      {item.name}: <strong>{item.value}</strong>
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Top Consumed Raw Materials */}
            <div className="bg-white rounded-xl shadow-sm border border-slate-100 p-4">
              <h3 className="text-sm font-semibold text-slate-800 mb-3 flex items-center gap-2">
                <TrendingDown className="h-4 w-4 text-red-600" />
                Top Consumed Raw Materials
              </h3>
              <ResponsiveContainer width="100%" height={280}>
                <BarChart data={charts.topConsumedRMs.slice(0, 5)}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis
                    dataKey="name"
                    angle={-15}
                    textAnchor="end"
                    height={70}
                    tick={{ fontSize: 11 }}
                  />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="totalQty" fill="#3b82f6" name="Quantity (kg)" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Charts Row 2 */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
            {/* Monthly Trends Line Chart */}
            <div className="bg-white rounded-xl shadow-sm border border-slate-100 p-4">
              <h3 className="text-sm font-semibold text-slate-800 mb-3 flex items-center gap-2">
                <TrendingUp className="h-4 w-4 text-green-600" />
                Monthly Transaction Trends
              </h3>
              <ResponsiveContainer width="100%" height={280}>
                <LineChart data={monthlyTrendsArray}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Line
                    type="monotone"
                    dataKey="INWARD"
                    stroke="#10b981"
                    strokeWidth={2}
                    name="Inward"
                  />
                  <Line
                    type="monotone"
                    dataKey="ISSUANCE"
                    stroke="#3b82f6"
                    strokeWidth={2}
                    name="Issuance"
                  />
                  <Line
                    type="monotone"
                    dataKey="DAMAGED"
                    stroke="#ef4444"
                    strokeWidth={2}
                    name="Damaged"
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>

            {/* Production Trends */}
            <div className="bg-white rounded-xl shadow-sm border border-slate-100 p-4">
              <h3 className="text-sm font-semibold text-slate-800 mb-3 flex items-center gap-2">
                <Factory className="h-4 w-4 text-purple-600" />
                Production Trends
              </h3>
              <ResponsiveContainer width="100%" height={280}>
                <BarChart data={productionTrendsData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Bar dataKey="planned" fill="#f59e0b" name="Lot Qty" />
                  <Bar dataKey="actual" fill="#10b981" name="Actual Qty" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Recent Transactions Table */}
          <div className="bg-white rounded-xl shadow-sm border border-slate-100 overflow-hidden">
            <div className="p-3 border-b border-slate-100">
              <h3 className="text-sm font-semibold text-slate-800 flex items-center gap-2">
                <FileText className="h-4 w-4 text-slate-600" />
                Recent Transactions (Last 10)
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm border-collapse">
                <thead className="sticky top-0 z-10 shadow-sm">
                  <tr className="text-slate-900 text-xs font-semibold tracking-wide">
                    <th className="bg-gray-200 px-4 py-2 sticky top-0 z-20 whitespace-nowrap">
                      Date
                    </th>
                    <th className="bg-gray-200 px-4 py-2 sticky top-0 z-20 whitespace-nowrap">
                      Type
                    </th>
                    <th className="bg-gray-200 px-4 py-2 sticky top-0 z-20 whitespace-nowrap">
                      Item
                    </th>
                    <th className="bg-gray-200 px-4 py-2 text-right sticky top-0 z-20 whitespace-nowrap">
                      Quantity (kg)
                    </th>
                    <th className="bg-gray-200 px-4 py-2 text-right sticky top-0 z-20 whitespace-nowrap">
                      Amount
                    </th>
                    <th className="bg-gray-200 px-4 py-2 sticky top-0 z-20 whitespace-nowrap">
                      Reference
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {tables.recentTransactions.map((txn, idx) => (
                    <tr key={idx} className="hover:bg-slate-50 transition-colors">
                      <td className="border-r border-slate-200 py-2 px-4 text-xs text-slate-500">{txn.date}</td>
                      <td className="border-r border-slate-200 py-2 px-4">
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                            txn.type === "INWARD"
                              ? "bg-green-100 text-green-700 border-green-200"
                              : txn.type === "ISSUANCE"
                              ? "bg-blue-100 text-blue-700 border-blue-200"
                              : "bg-red-100 text-red-700 border-red-200"
                          }`}
                        >
                          {txn.type}
                        </span>
                      </td>
                      <td className="border-r border-slate-200 py-2 px-4 text-xs text-slate-700">
                        <div className="flex flex-col gap-0.5">
                          {txn.itemCode && (
                            <span className="text-[10px] font-bold text-slate-400 bg-slate-100 px-1.5 py-0.5 rounded w-fit font-mono">
                              {txn.itemCode}
                            </span>
                          )}
                          <span>{txn.itemName}</span>
                        </div>
                      </td>
                      <td className="border-r border-slate-200 py-2 px-4 text-xs text-slate-700 text-right">
                        {parseFloat(txn.quantity).toFixed(2)}
                      </td>
                      <td className="border-r border-slate-200 py-2 px-4 text-xs text-slate-700 text-right">
                        {txn.amount ? `₹${txn.amount.toLocaleString()}` : "-"}
                      </td>
                      <td className="border-r border-slate-200 py-2 px-4 text-xs text-slate-500">
                        {txn.invoiceNo || txn.materialIssueId || "-"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Inventory Tab */}
      {activeTab === "inventory" && (
        <div className="space-y-3">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-2 sm:gap-3">
            {/* Inventory Summary Cards */}
            <div className="bg-green-50 rounded-xl shadow-sm border border-green-100 p-2 sm:p-3">
              <div className="flex justify-between items-center text-xs font-semibold text-green-700 uppercase tracking-wider mb-1">
                Total Inward
                <span className="text-green-900 font-bold text-sm">{summary.inventory.totalInwardQty} kg</span>
              </div>
              <p className="text-xs text-green-500 font-medium">
                Value: ₹{summary.inventory.totalInwardValue.toLocaleString()}
              </p>
            </div>
            <div className="bg-blue-50 rounded-xl shadow-sm border border-blue-100 p-2 sm:p-3">
              <div className="flex justify-between items-center text-xs font-semibold text-blue-700 uppercase tracking-wider mb-1">
                Total Issuance
                <span className="text-blue-900 font-bold text-sm">{summary.inventory.totalIssuanceQty} kg</span>
              </div>
              <p className="text-xs text-blue-500 font-medium">Materials issued</p>
            </div>
            <div className="bg-red-50 rounded-xl shadow-sm border border-red-100 p-2 sm:p-3">
              <div className="flex justify-between items-center text-xs font-semibold text-red-700 uppercase tracking-wider mb-1">
                Damaged/Loss
                <span className="text-red-900 font-bold text-sm">{summary.inventory.totalDamagedQty} kg</span>
              </div>
              <p className="text-xs text-red-500 font-medium">Total damaged items</p>
            </div>
          </div>

          {/* Top Consumed Materials - Full Width */}
          <div className="bg-white rounded-xl shadow-sm border border-slate-100 overflow-hidden">
            <div className="p-3 border-b border-slate-100">
              <h3 className="text-sm font-semibold text-slate-800">
                Top 10 Consumed Raw Materials
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm border-collapse">
                <thead className="sticky top-0 z-10 shadow-sm">
                  <tr className="text-slate-900 text-xs font-semibold tracking-wide">
                    <th className="bg-gray-200 px-4 py-2 sticky top-0 z-20 whitespace-nowrap">
                      Rank
                    </th>
                    <th className="bg-gray-200 px-4 py-2 sticky top-0 z-20 whitespace-nowrap">
                      Item Code
                    </th>
                    <th className="bg-gray-200 px-4 py-2 sticky top-0 z-20 whitespace-nowrap">
                      Material Name
                    </th>
                    <th className="bg-gray-200 px-4 py-2 text-right sticky top-0 z-20 whitespace-nowrap">
                      Total Quantity
                    </th>
                    <th className="bg-gray-200 px-4 py-2 text-right sticky top-0 z-20 whitespace-nowrap">
                      Transactions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {charts.topConsumedRMs.map((item, idx) => (
                    <tr key={idx} className="hover:bg-slate-50 transition-colors">
                      <td className="border-r border-slate-200 py-2 px-4 text-xs font-medium text-slate-700">
                        #{idx + 1}
                      </td>
                      <td className="border-r border-slate-200 py-2 px-4">
                        <span className="text-[10px] font-bold text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded font-mono">
                          {item.itemCode || '-'}
                        </span>
                      </td>
                      <td className="border-r border-slate-200 py-2 px-4 text-xs text-slate-700">{item.name}</td>
                      <td className="border-r border-slate-200 py-2 px-4 text-xs text-slate-700 text-right">
                        {parseFloat(item.totalQty).toFixed(2)} {item.unit || "kg"}
                      </td>
                      <td className="border-r border-slate-200 py-2 px-4 text-xs text-slate-700 text-right">
                        {item.transactionCount}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Low Stock Detail Table */}
          {tables.lowStockDetail && tables.lowStockDetail.length > 0 && (
            <div className="bg-white rounded-xl shadow-sm border border-amber-200 overflow-hidden">
              <div className="p-3 border-b border-amber-100 bg-amber-50 flex items-center justify-between">
                <h3 className="text-sm font-semibold text-amber-800 flex items-center gap-2">
                  <AlertCircle className="h-4 w-4 text-amber-600" />
                  Low Stock Items ({tables.lowStockDetail.length})
                </h3>
                <span className="text-[10px] font-semibold text-amber-600 bg-amber-100 border border-amber-200 px-2 py-0.5 rounded">
                  Includes Out of Stock
                </span>
              </div>
              <div className="overflow-x-auto max-h-72 overflow-y-auto">
                <table className="w-full text-left text-sm border-collapse">
                  <thead className="sticky top-0 z-10">
                    <tr className="text-slate-900 text-xs font-semibold tracking-wide">
                      <th className="bg-amber-100 px-4 py-2 whitespace-nowrap">Item Code</th>
                      <th className="bg-amber-100 px-4 py-2 whitespace-nowrap">Material Name</th>
                      {/* <th className="bg-amber-100 px-4 py-2 whitespace-nowrap">Category</th> */}
                      <th className="bg-amber-100 px-4 py-2 text-right whitespace-nowrap">Available</th>
                      <th className="bg-amber-100 px-4 py-2 text-right whitespace-nowrap">Min Level</th>
                      <th className="bg-amber-100 px-4 py-2 text-center whitespace-nowrap">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-amber-50">
                    {tables.lowStockDetail.map((item, idx) => (
                      <tr key={idx} className="hover:bg-amber-50 transition-colors">
                        <td className="border-r border-slate-200 py-2 px-4">
                          <span className="text-[10px] font-bold text-slate-600 bg-slate-100 px-1.5 py-0.5 rounded font-mono">
                            {item.itemCode}
                          </span>
                        </td>
                        <td className="border-r border-slate-200 py-2 px-4 text-xs text-slate-800 font-medium">{item.name}</td>
                        {/* <td className="border-r border-slate-200 py-2 px-4 text-xs text-slate-500">{item.category || '-'}</td> */}
                        <td className={`border-r border-slate-200 py-2 px-4 text-xs text-right font-bold ${
                          item.available <= 0 ? 'text-red-600' : 'text-amber-600'
                        }`}>
                          {item.available.toFixed(2)} {item.baseUnit}
                        </td>
                        <td className="border-r border-slate-200 py-2 px-4 text-xs text-right text-slate-600">
                          {item.minLevel.toFixed(2)} {item.baseUnit}
                        </td>
                        <td className="border-r border-slate-200 py-2 px-4 text-center">
                          {item.available <= 0 ? (
                            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-red-100 text-red-700 border border-red-200">Out of Stock</span>
                          ) : (
                            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-700 border border-amber-200">Low Stock</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Stock Distribution */}
          <div className="bg-white rounded-xl shadow-sm border border-slate-100 p-4">
            <h3 className="text-sm font-semibold text-slate-800 mb-3">
              Stock Level Distribution Details
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {stockLevelData.map((item, idx) => (
                <div
                  key={idx}
                  className="p-3 rounded-xl border-2 shadow-sm"
                  style={{ borderColor: item.color }}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs font-medium text-slate-700">{item.name}</span>
                    <div
                      className="w-3 h-3 rounded-full"
                      style={{ backgroundColor: item.color }}
                    ></div>
                  </div>
                  <p className="text-2xl font-bold" style={{ color: item.color }}>
                    {item.value}
                  </p>
                  <p className="text-xs text-slate-500 mt-1">
                    {item.name === 'Low Stock' ? 'Items (incl. Out of Stock)' : 'Items'}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Production Tab */}
      {activeTab === "production" && (
        <div className="space-y-3">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-3">
            {/* Production Summary Cards */}
            <div className="bg-white rounded-xl shadow-sm border border-slate-100 p-2 sm:p-3">
              <div className="flex justify-between items-center text-xs font-semibold text-slate-600 uppercase tracking-wider mb-1">
                Total Batches
                <span className="text-slate-900 font-bold text-sm">{summary.production.totalBatches}</span>
              </div>
            </div>
            <div className="bg-green-50 rounded-xl shadow-sm border border-green-100 p-2 sm:p-3">
              <div className="flex justify-between items-center text-xs font-semibold text-green-700 uppercase tracking-wider mb-1">
                Completed
                <span className="text-green-900 font-bold text-sm">{summary.production.completedBatches}</span>
              </div>
            </div>
            <div className="bg-blue-50 rounded-xl shadow-sm border border-blue-100 p-2 sm:p-3">
              <div className="flex justify-between items-center text-xs font-semibold text-blue-700 uppercase tracking-wider mb-1">
                Lot Qty
                <span className="text-blue-900 font-bold text-sm">{summary.production.totalPlannedQty} kg</span>
              </div>
            </div>
            <div className="bg-purple-50 rounded-xl shadow-sm border border-purple-100 p-2 sm:p-3">
              <div className="flex justify-between items-center text-xs font-semibold text-purple-700 uppercase tracking-wider mb-1">
                Avg Yield %
                <span className="text-purple-900 font-bold text-sm">{summary.production.avgYieldPercentage}%</span>
              </div>
            </div>
          </div>

          {/* Production Trends Chart */}
          <div className="bg-white rounded-xl shadow-sm border border-slate-100 p-4">
            <h3 className="text-sm font-semibold text-slate-800 mb-3">
              Monthly Production Trends
            </h3>
            <ResponsiveContainer width="100%" height={320}>
              <LineChart data={productionTrendsData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                <YAxis yAxisId="left" tick={{ fontSize: 11 }} />
                <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Line
                  yAxisId="left"
                  type="monotone"
                  dataKey="planned"
                  stroke="#f59e0b"
                  strokeWidth={2}
                  name="Lot Qty (kg)"
                />
                <Line
                  yAxisId="left"
                  type="monotone"
                  dataKey="actual"
                  stroke="#10b981"
                  strokeWidth={2}
                  name="Actual Qty (kg)"
                />
                <Line
                  yAxisId="right"
                  type="monotone"
                  dataKey="batches"
                  stroke="#3b82f6"
                  strokeWidth={2}
                  name="Batches"
                />
              </LineChart>
            </ResponsiveContainer>
          </div>

          {/* Top Produced Items */}
          <div className="bg-white rounded-xl shadow-sm border border-slate-100 overflow-hidden">
            <div className="p-3 border-b border-slate-100">
              <h3 className="text-sm font-semibold text-slate-800">
                Top 10 Produced Items
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm border-collapse">
                <thead className="sticky top-0 z-10 shadow-sm">
                  <tr className="text-slate-900 text-xs font-semibold tracking-wide">
                    <th className="bg-gray-200 px-4 py-2 sticky top-0 z-20 whitespace-nowrap">
                      Rank
                    </th>
                    <th className="bg-gray-200 px-4 py-2 sticky top-0 z-20 whitespace-nowrap">
                      Product Name
                    </th>
                    <th className="bg-gray-200 px-4 py-2 text-right sticky top-0 z-20 whitespace-nowrap">
                      Batches
                    </th>
                    <th className="bg-gray-200 px-4 py-2 text-right whitespace-nowrap sticky top-0 z-20">
                      Lot Qty
                    </th>
                    <th className="bg-gray-200 px-4 py-2 text-right whitespace-nowrap sticky top-0 z-20">
                      Actual Qty
                    </th>
                    <th className="bg-gray-200 px-4 py-2 text-right whitespace-nowrap sticky top-0 z-20">
                      Efficiency %
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {charts.topProduced.map((item, idx) => {
                    const efficiency =
                      item.totalPlanned > 0
                        ? ((item.totalActual / item.totalPlanned) * 100).toFixed(1)
                        : 0;
                    return (
                      <tr key={idx} className="hover:bg-slate-50 transition-colors">
                        <td className="border-r border-slate-200 py-2 px-4 text-xs font-medium text-slate-700">
                          #{idx + 1}
                        </td>
                        <td className="border-r border-slate-200 py-2 px-4">
                          <div className="flex flex-col gap-0.5">
                            {item.fgCode && (
                              <span className="text-[10px] font-bold text-slate-400 bg-slate-100 px-1.5 py-0.5 rounded w-fit font-mono">
                                {item.fgCode}
                              </span>
                            )}
                            <span className="text-xs text-slate-700">{item._id.fgName}</span>
                          </div>
                        </td>
                        <td className="border-r border-slate-200 py-2 px-4 text-xs text-slate-700 text-right">
                          {item.totalBatches}
                        </td>
                        <td className="border-r border-slate-200 py-2 px-4 text-xs text-slate-700 text-right">
                          {parseFloat(item.totalPlanned).toFixed(2)} kg
                        </td>
                        <td className="border-r border-slate-200 py-2 px-4 text-xs text-slate-700 text-right">
                          {parseFloat(item.totalActual).toFixed(2)} kg
                        </td>
                        <td className="border-r border-slate-200 py-2 px-4 text-xs text-right">
                          <span
                            className={`font-bold ${
                              efficiency >= 95
                                ? "text-green-600"
                                : efficiency >= 85
                                ? "text-yellow-600"
                                : "text-red-600"
                            }`}
                          >
                            {efficiency}%
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Financial Tab */}
      {activeTab === "financial" && (
        <div className="space-y-3">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-2 sm:gap-3">
            {/* Financial Summary Cards */}
            <div className="bg-green-50 rounded-xl shadow-sm border border-green-100 p-2 sm:p-3">
              <div className="flex justify-between items-center text-xs font-semibold text-green-700 uppercase tracking-wider mb-1">
                Total Stock Value
                <span className="text-green-900 font-bold text-sm">₹{summary.inventory.totalStockValue.toLocaleString()}</span>
              </div>
              <p className="text-xs text-green-500 font-medium">Current inventory valuation</p>
            </div>
            <div className="bg-blue-50 rounded-xl shadow-sm border border-blue-100 p-2 sm:p-3">
              <div className="flex justify-between items-center text-xs font-semibold text-blue-700 uppercase tracking-wider mb-1">
                Total Purchases
                <span className="text-blue-900 font-bold text-sm">₹{summary.inventory.totalInwardValue.toLocaleString()}</span>
              </div>
              <p className="text-xs text-blue-500 font-medium">
                From {summary.inventory.totalInwardQty} kg of materials
              </p>
            </div>
            <div className="bg-amber-50 rounded-xl shadow-sm border border-amber-100 p-2 sm:p-3">
              <div className="flex justify-between items-center text-xs font-semibold text-amber-700 uppercase tracking-wider mb-1">
                PO Value
                <span className="text-amber-900 font-bold text-sm">₹{summary.purchaseOrders.totalPOValue.toLocaleString()}</span>
              </div>
              <p className="text-xs text-amber-500 font-medium">
                {summary.purchaseOrders.pendingPOs} pending POs
              </p>
            </div>
          </div>

          {/* Purchase Order Status */}
          <div className="bg-white rounded-xl shadow-sm border border-slate-100 p-4">
            <h3 className="text-sm font-semibold text-slate-800 mb-3">
              Purchase Order Status
            </h3>
            <div className="grid grid-cols-3 md:grid-cols-3 gap-2 sm:gap-3">
              <div className="text-center p-3 sm:p-4 bg-slate-50 rounded-xl border border-slate-100">
                <p className="text-2xl sm:text-3xl font-bold text-slate-800">
                  {summary.purchaseOrders.totalPOs}
                </p>
                <p className="text-[10px] sm:text-xs text-slate-600 mt-1 font-semibold uppercase tracking-wider">Total POs</p>
              </div>
              <div className="text-center p-3 sm:p-4 bg-orange-50 rounded-xl border border-orange-100">
                <p className="text-2xl sm:text-3xl font-bold text-orange-600">
                  {summary.purchaseOrders.pendingPOs}
                </p>
                <p className="text-[10px] sm:text-xs text-slate-600 mt-1 font-semibold uppercase tracking-wider">Pending</p>
              </div>
              <div className="text-center p-3 sm:p-4 bg-green-50 rounded-xl border border-green-100">
                <p className="text-2xl sm:text-3xl font-bold text-green-600">
                  {summary.purchaseOrders.completedPOs}
                </p>
                <p className="text-[10px] sm:text-xs text-slate-600 mt-1 font-semibold uppercase tracking-wider">Completed</p>
              </div>
            </div>
          </div>

          {/* Cost Analysis */}
          <div className="bg-white rounded-xl shadow-sm border border-slate-100 p-4">
            <h3 className="text-sm font-semibold text-slate-800 mb-3">
              Material Cost Analysis
            </h3>
            <ResponsiveContainer width="100%" height={320}>
              <BarChart data={charts.topConsumedRMs.slice(0, 8)}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis
                  dataKey="name"
                  angle={-20}
                  textAnchor="end"
                  height={90}
                  tick={{ fontSize: 10 }}
                />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey="totalQty" fill="#3b82f6" name="Quantity Consumed (kg)" />
              </BarChart>
            </ResponsiveContainer>
          </div>

          {/* Financial Summary Table */}
          <div className="bg-white rounded-xl shadow-sm border border-slate-100 overflow-hidden">
            <div className="p-3 border-b border-slate-100">
              <h3 className="text-sm font-semibold text-slate-800">
                Financial Summary
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm border-collapse">
                <thead className="sticky top-0 z-10 shadow-sm">
                  <tr className="text-slate-900 text-xs font-semibold tracking-wide">
                    <th className="bg-gray-200 px-4 py-2 sticky top-0 z-20 whitespace-nowrap">
                      Metric
                    </th>
                    <th className="bg-gray-200 px-4 py-2 text-right sticky top-0 z-20 whitespace-nowrap">
                      Value
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  <tr className="hover:bg-slate-50 transition-colors">
                    <td className="border-r border-slate-200 py-2 px-4 text-xs text-slate-700">Current Stock Value</td>
                    <td className="border-r border-slate-200 py-2 px-4 text-xs text-right font-bold text-slate-800">
                      ₹{summary.inventory.totalStockValue.toLocaleString()}
                    </td>
                  </tr>
                  <tr className="hover:bg-slate-50 transition-colors">
                    <td className="border-r border-slate-200 py-2 px-4 text-xs text-slate-700">Total Purchase Value</td>
                    <td className="border-r border-slate-200 py-2 px-4 text-xs text-right font-bold text-slate-800">
                      ₹{summary.inventory.totalInwardValue.toLocaleString()}
                    </td>
                  </tr>
                  <tr className="hover:bg-slate-50 transition-colors">
                    <td className="border-r border-slate-200 py-2 px-4 text-xs text-slate-700">Total PO Value</td>
                    <td className="border-r border-slate-200 py-2 px-4 text-xs text-right font-bold text-slate-800">
                      ₹{summary.purchaseOrders.totalPOValue.toLocaleString()}
                    </td>
                  </tr>
                  <tr className="hover:bg-slate-50 transition-colors">
                    <td className="border-r border-slate-200 py-2 px-4 text-xs text-slate-700">Average Material Price</td>
                    <td className="border-r border-slate-200 py-2 px-4 text-xs text-right font-bold text-slate-800">
                      ₹
                      {summary.inventory.totalInwardQty > 0
                        ? (
                            summary.inventory.totalInwardValue /
                            parseFloat(summary.inventory.totalInwardQty)
                          ).toFixed(2)
                        : "0"}
                      /kg
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
