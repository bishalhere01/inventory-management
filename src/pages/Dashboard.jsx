import { useState, useEffect } from "react";
import { useStore } from "../store";
import { useNavigate } from "react-router-dom";
import {
  Users,
  Package,
  Gift,
  AlertCircle,
  ArrowUpRight,
  ArrowDownRight,
  Plus,
  Layers,
  ArrowRight,
  Calculator,
  ChevronDown,
  ChevronUp,
  Search,
  X,
  List,
} from "lucide-react";
import Pagination from "../components/Pagination";

export default function Dashboard() {
  const {
    users,
    setUsers,
    rawMaterials,
    setRawMaterials,
    setStockData,
    finishedGoods,
    setFinishedGoods,
    setBomData,
    stockData,
    inwardData,
    setInwardData,
    issuanceData,
    setIssuanceData,
    getRMName,
    getAuthHeaders,
    getAuthHeadersWithWorkspace,
    currentWorkspace,
    API_URL,
  } = useStore();

  // State for daily log data
  const [dailyInward, setDailyInward] = useState([]);
  const [dailyIssuance, setDailyIssuance] = useState([]);

  // State for low stock modal
  const [showLowStockModal, setShowLowStockModal] = useState(false);

  // State for expanded rows in daily activity log
  const [expandedRows, setExpandedRows] = useState({});

  // Pagination state for Daily Activity Log
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 7;

  const fetchAllData = async () => {
    if (!currentWorkspace) return;
    try {
      const headers = getAuthHeaders();
      const workspaceHeaders = getAuthHeadersWithWorkspace();

      // Users - only admin can access, so don't fail if 403
      const uRes = await fetch(`${API_URL}/auth/users`, { headers });
      if (uRes.ok) {
        setUsers(await uRes.json());
      }

      // RM (global - no workspace)
      const rmRes = await fetch(`${API_URL}/raw-materials`, { headers });
      if (rmRes.ok) {
        const rmData = await rmRes.json();
        setRawMaterials(rmData);
        const stockMap = {};
        rmData.forEach((rm) => (stockMap[rm._id] = rm.stock));
        setStockData(stockMap);
      }

      // FG (workspace-scoped)
      const fgRes = await fetch(`${API_URL}/finished-goods`, { headers: workspaceHeaders });
      if (fgRes.ok) {
        const fgData = await fgRes.json();
        setFinishedGoods(fgData);
        const bomMap = {};
        fgData.forEach((fg) => (bomMap[fg._id] = fg.bom || []));
        setBomData(bomMap);
      }

      // Transactions (workspace-scoped)
      const tRes = await fetch(`${API_URL}/inventory/transactions`, {
        headers: workspaceHeaders,
      });
      if (tRes.ok) {
        const tData = await tRes.json();
        setInwardData(tData.filter((t) => t.type === "INWARD"));
        setIssuanceData(tData.filter((t) => t.type === "ISSUANCE"));
      }
    } catch (e) {
      console.error(e);
    }
  };

  const fetchDailyLog = async (date) => {
    if (!currentWorkspace) return;
    try {
      const res = await fetch(`${API_URL}/inventory/daily-log?date=${date}`, {
        headers: getAuthHeadersWithWorkspace(),
      });
      if (res.ok) {
        const data = await res.json();
        setDailyInward(data.inward || []);
        setDailyIssuance(data.issuance || []);
      }
    } catch (e) {
      console.error(e);
    }
  };

  const navigate = useNavigate();
  const [selectedDate, setSelectedDate] = useState(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  });

  useEffect(() => {
    fetchAllData();
  }, [currentWorkspace]);

  useEffect(() => {
    if (selectedDate && currentWorkspace) {
      fetchDailyLog(selectedDate);
      setCurrentPage(1); // Reset to first page when date changes
    }
  }, [selectedDate, currentWorkspace]);

  const totalUsers = users.length;
  const totalRM = rawMaterials.length;
  const totalFG = finishedGoods.length;

  let lowStockCount = 0;
  const lowStockItems = [];
  rawMaterials.forEach((rm) => {
    const stock = stockData[rm._id] || {
      inward: 0,
      issued: 0,
      allocated: 0,
      opening: 0,
      minLevel: 0,
    };
    const inHand =
      (stock.opening || 0) +
      (stock.inward || 0) -
      (stock.issued || 0) -
      (stock.allocated || 0);
    const minLevel = stock.minLevel || 0;
    if (inHand < minLevel) {
      lowStockCount++;
      lowStockItems.push({
        id: rm._id,
        name: rm.name,
        uom: rm.issuanceUom || rm.uom,
        inHand: inHand,
        minLevel: minLevel,
      });
    }
  });

  // Calculate Daily Activity Log grouped data
  const groupedDailyActivity = (() => {
    const itemMap = {};

    // Process inward
    dailyInward.forEach((d) => {
      const itemId = d.itemId?._id || d.itemId;
      if (!itemId) return;
      const itemCode = d.itemId?.itemCode || "";
      const itemName = d.itemId?.name || "Unknown";
      const uom = d.itemId?.issuanceUom || d.itemId?.uom || "";

      if (!itemMap[itemId]) {
        itemMap[itemId] = {
          itemCode: itemCode,
          name: itemName,
          uom: uom,
          inward: { total: 0, entries: [] },
          issuance: { total: 0, entries: [] },
        };
      }
      itemMap[itemId].inward.total += d.quantity;
      itemMap[itemId].inward.entries.push({
        qty: d.quantity,
        supplier: d.supplier,
      });
    });

    // Process issuance
    dailyIssuance.forEach((d) => {
      const itemId = d.itemId?._id || d.itemId;
      if (!itemId) return;
      const itemCode = d.itemId?.itemCode || "";
      const itemName = d.itemId?.name || "Unknown";
      const uom = d.itemId?.issuanceUom || d.itemId?.uom || "";

      if (!itemMap[itemId]) {
        itemMap[itemId] = {
          itemCode: itemCode,
          name: itemName,
          uom: uom,
          inward: { total: 0, entries: [] },
          issuance: { total: 0, entries: [] },
        };
      }
      itemMap[itemId].issuance.total += d.quantity;
      itemMap[itemId].issuance.entries.push({
        qty: d.quantity,
        issuedTo: d.issuedTo,
      });
    });

    return Object.entries(itemMap);
  })();

  const totalDailyItems = groupedDailyActivity.length;
  const pagedDailyActivity = groupedDailyActivity.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  );

  const cards = [
    {
      title: "Total Users",
      value: totalUsers,
      icon: <Users className="w-5 h-5 text-blue-600" />,
      bg: "bg-blue-50",
      change: "+2 this week",
      trend: "up",
      onClick: () => navigate("/user-master"),
    },
    {
      title: "Raw Materials",
      value: totalRM,
      icon: <Package className="w-5 h-5 text-orange-600" />,
      bg: "bg-orange-50",
      change: "Active Inventory",
      trend: "neutral",
      onClick: () => navigate("/rm-master"),
    },
    {
      title: "Finished Goods",
      value: totalFG,
      icon: <Gift className="w-5 h-5 text-pink-600" />,
      bg: "bg-pink-50",
      change: "Catalog Items",
      trend: "neutral",
      onClick: () => navigate("/fg-master"),
    },
    {
      title: "Low Stock Alerts",
      value: lowStockCount,
      icon: <AlertCircle className="w-5 h-5 text-red-600" />,
      bg: "bg-red-50",
      change: "Items need attention",
      trend: "down",
      isWarning: lowStockCount > 0,
      onClick: () => lowStockCount > 0 && setShowLowStockModal(true),
    },
  ];

  return (
    <div className="text-gray-900 pb-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-3">
        <div>
          <h1 className="text-lg font-semibold text-gray-900">Dashboard Overview</h1>
          <p className="text-gray-600 text-xs">
            Welcome back! Here is what's happening today.
          </p>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-2 md:grid-cols-2 lg:grid-cols-4 gap-2 mb-2">
        {cards.map((card, index) => (
          <div
            key={index}
            onClick={card.onClick}
            className={`bg-white border border-gray-200 rounded-lg p-3 hover:shadow-md transition-all cursor-pointer ${
              card.onClick ? "hover:border-primary-200" : ""
            }`}
          >
            <div className="flex items-start justify-between mb-2">
              <div className={`p-1.5 rounded-lg ${card.bg}`}>{card.icon}</div>
              {card.trend === "up" && (
                <span className="flex items-center text-[10px] font-medium text-green-600 bg-green-50 px-1.5 py-0.5 rounded">
                  <ArrowUpRight className="w-3 h-3 mr-0.5" /> Action
                </span>
              )}
              {card.trend === "down" && (
                <span className="flex items-center text-[10px] font-medium text-red-600 bg-red-50 px-1.5 py-0.5 rounded">
                  <ArrowDownRight className="w-3 h-3 mr-0.5" /> Action
                </span>
              )}
            </div>
            <div className="space-y-0">
              <div className="text-xs font-medium text-gray-600">{card.title}</div>
              <div className="flex items-center justify-between">
              <div className="text-xl font-bold text-gray-900">{card.value}</div>
              <p
                className={`text-[10px] ${
                  card.isWarning ? "text-red-600 font-medium" : "text-gray-500"
                }`}
              >
                {card.change}
              </p>
              </div>
            </div>
          </div>
        ))}
      </div>
      {/* Quick Actions */}
      <div className="mb-4">
        <h2 className="text-sm font-semibold text-gray-900 mb-2">Quick Actions</h2>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
          <div
            onClick={() => navigate("/rm-master")}
            className="bg-white border border-gray-200 rounded-lg p-3 cursor-pointer hover:border-primary-200 hover:shadow-sm transition-all group"
          >
            <div className="flex items-center justify-between mb-2">
              <div className="w-8 h-8 rounded-lg bg-primary-50 text-primary-600 flex items-center justify-center group-hover:bg-primary-600 group-hover:text-white transition-colors">
                <Package className="w-4 h-4" />
              </div>
              <Plus className="w-4 h-4 text-gray-400 group-hover:text-primary-600 transition-colors" />
            </div>
            <h3 className="text-xs font-semibold text-gray-900 mb-1">Add New Material</h3>
            <p className="text-gray-500 text-xs">Create new item in master</p>
          </div>

          <div
            onClick={() => navigate("/stock")}
            className="bg-white border border-gray-200 rounded-lg p-3 cursor-pointer hover:border-primary-200 hover:shadow-sm transition-all group"
          >
            <div className="flex items-center justify-between mb-2">
              <div className="w-8 h-8 rounded-lg bg-primary-50 text-primary-600 flex items-center justify-center group-hover:bg-primary-600 group-hover:text-white transition-colors">
                <Layers className="w-4 h-4" />
              </div>
              <ArrowRight className="w-4 h-4 text-gray-400 group-hover:text-primary-600 transition-colors" />
            </div>
            <h3 className="text-xs font-semibold text-gray-900 mb-1">Stock Register</h3>
            <p className="text-gray-500 text-xs">Check current inventory levels</p>
          </div>

          <div
            onClick={() => navigate("/bom")}
            className="bg-white border border-gray-200 rounded-lg p-3 cursor-pointer hover:border-primary-200 hover:shadow-sm transition-all group"
          >
            <div className="flex items-center justify-between mb-2">
              <div className="w-8 h-8 rounded-lg bg-primary-50 text-primary-600 flex items-center justify-center group-hover:bg-primary-600 group-hover:text-white transition-colors">
                <List className="w-4 h-4" />
              </div>
              <ArrowRight className="w-4 h-4 text-gray-400 group-hover:text-primary-600 transition-colors" />
            </div>
            <h3 className="text-xs font-semibold text-gray-900 mb-1">Bill of Materials</h3>
            <p className="text-gray-500 text-xs">Manage Bill of Materials</p>
          </div>

          <div
            onClick={() => navigate("/full-kitting")}
            className="bg-white border border-gray-200 rounded-lg p-3 cursor-pointer hover:border-primary-200 hover:shadow-sm transition-all group"
          >
            <div className="flex items-center justify-between mb-2">
              <div className="w-8 h-8 rounded-lg bg-primary-50 text-primary-600 flex items-center justify-center group-hover:bg-primary-600 group-hover:text-white transition-colors">
                <Calculator className="w-4 h-4" />
              </div>
              <ArrowRight className="w-4 h-4 text-gray-400 group-hover:text-primary-600 transition-colors" />
            </div>
            <h3 className="text-xs font-semibold text-gray-900 mb-1">Full Kitting</h3>
            <p className="text-gray-500 text-xs">Plan production requirements</p>
          </div>
        </div>
      </div>

      {/* Daily Activity Report */}
      <div className="mb-4">
        <h2 className="text-sm font-semibold text-gray-900 mb-2">Daily Activity Log</h2>
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-sm">
          {/* Header with Date Picker */}
          <div className="px-4 py-1.5 border-b border-slate-200 bg-gray-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h3 className="font-semibold text-gray-900 text-sm italic">Inward and Issuance records</h3>
            </div>
            <div className="flex items-center gap-2 w-full sm:w-auto">
              <span className="text-xs font-medium text-gray-600 whitespace-nowrap">Date:</span>
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="flex-1 sm:flex-none px-3 py-1 text-xs font-semibold bg-white border border-slate-200 rounded-lg shadow-sm focus:outline-none focus:border-brand-red focus:ring-1 focus:ring-brand-red transition-all text-slate-900 cursor-pointer"
              />
            </div>
          </div>

          <div className="overflow-x-auto max-h-[450px] overflow-y-auto no-scrollbar">
            <table className="w-full table-auto text-left border-collapse">
              <thead className="sticky top-0 z-10">
                <tr className="bg-gray-200 text-slate-900 text-xs shadow-[0_1px_rgba(0,0,0,0.05)]">
                  <th className="px-2 sm:px-4 py-2 text-center font-semibold whitespace-nowrap border-b border-slate-200">
                    Item Code
                  </th>
                  <th className="px-2 sm:px-4 py-2 text-center font-semibold whitespace-nowrap border-b border-slate-200">
                    Item Name
                  </th>
                  <th className="px-2 sm:px-4 py-2 text-center font-semibold whitespace-nowrap border-b border-slate-200">
                    Consumption UOM
                  </th>
                  <th className="px-2 sm:px-4 py-2 text-center font-semibold whitespace-nowrap border-b border-slate-200">
                    Inward
                  </th>
                  <th className="px-2 sm:px-4 py-2 text-center font-semibold whitespace-nowrap border-b border-slate-200">
                    Issuance
                  </th>
                  <th className="px-2 sm:px-4 py-2 text-center font-semibold whitespace-nowrap border-b border-slate-200">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody>
                {totalDailyItems === 0 ? (
                  <tr>
                    <td
                      colSpan="6"
                      className="px-4 py-8 text-center text-slate-400 text-xs"
                    >
                      No activity recorded for this date.
                    </td>
                  </tr>
                ) : (
                  pagedDailyActivity.map(([itemId, data]) => {
                    const isExpanded = expandedRows[itemId];
                    const hasDetails =
                      data.inward.entries.length > 0 ||
                      data.issuance.entries.length > 0;

                    const toggleRow = (id) => {
                      setExpandedRows((prev) => ({
                        ...prev,
                        [id]: !prev[id],
                      }));
                    };

                    return (
                      <tr
                        key={itemId}
                        className="hover:bg-slate-50 transition-colors border-b border-slate-200"
                      >
                        <td className="border-r border-slate-200 px-2 sm:px-4 py-1 text-center">
                          <div className="text-slate-900 text-xs sm:text-xs truncate">
                            {data.itemCode}
                          </div>
                        </td>
                        <td className="border-r border-slate-200 px-2 sm:px-4 py-1 text-center">
                          <div className="font-semibold text-slate-900 text-xs sm:text-xs truncate">
                            {data.name}
                          </div>
                        </td>

                        <td className="border-r border-slate-200 px-2 sm:px-4 py-1 text-center text-[10px] sm:text-xs text-slate-500 uppercase font-bold">
                          {data.uom}
                        </td>

                        {/* Inward Column */}
                        <td className="border-r border-slate-200 px-2 sm:px-4 py-1 text-center bg-emerald-50/30">
                          {data.inward.total > 0 ? (
                            <div className="flex flex-col items-center gap-1">
                              <span className="text-xs sm:text-xs font-bold text-emerald-600">
                                +{Number(data.inward.total).toFixed(2)}
                              </span>
                              {isExpanded && data.inward.entries.length > 0 && (
                                <div className="flex flex-wrap gap-1 justify-center mt-1 max-w-full">
                                  {data.inward.entries.map((e, i) => (
                                    <span
                                      key={i}
                                      className="text-[9px] text-slate-500 bg-white px-1.5 py-0.5 rounded border border-slate-100 truncate max-w-full"
                                    >
                                      {Number(e.qty).toFixed(2)} from{" "}
                                      {e.supplier || "N/A"}
                                    </span>
                                  ))}
                                </div>
                              )}
                            </div>
                          ) : (
                            <span className="text-slate-300">-</span>
                          )}
                        </td>

                        {/* Issuance Column */}
                        <td className="border-r border-slate-200 px-2 sm:px-4 py-1 text-center bg-orange-50/30">
                          {data.issuance.total > 0 ? (
                            <div className="flex flex-col items-center gap-1">
                              <span className="text-xs sm:text-xs font-bold text-orange-600">
                                -{Number(data.issuance.total).toFixed(2)}
                              </span>
                              {isExpanded && data.issuance.entries.length > 0 && (
                                <div className="flex flex-wrap gap-1 justify-center mt-1 max-w-full">
                                  {data.issuance.entries.map((e, i) => (
                                    <span
                                      key={i}
                                      className="text-[9px] text-slate-500 bg-white px-1.5 py-0.5 rounded border border-slate-100 truncate max-w-full"
                                    >
                                      {Number(e.qty).toFixed(2)} to{" "}
                                      {e.issuedTo || "N/A"}
                                    </span>
                                  ))}
                                </div>
                              )}
                            </div>
                          ) : (
                            <span className="text-slate-300">-</span>
                          )}
                        </td>

                        {/* Actions Column */}
                        <td className="px-2 sm:px-4 py-1 text-center">
                          {hasDetails ? (
                            <button
                              onClick={() => toggleRow(itemId)}
                              className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded transition-colors w-full sm:w-auto border border-slate-200"
                            >
                              {isExpanded ? (
                                <>
                                  <ChevronUp className="w-3 h-3" />
                                  Hide
                                </>
                              ) : (
                                <>
                                  <ChevronDown className="w-3 h-3" />
                                  Details
                                </>
                              )}
                            </button>
                          ) : (
                            <span className="text-slate-300">-</span>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
          {/* Pagination Footer */}
          {totalDailyItems > 0 && (
            <Pagination
              currentPage={currentPage}
              totalPages={Math.ceil(totalDailyItems / itemsPerPage)}
              onPageChange={setCurrentPage}
              totalItems={totalDailyItems}
              itemsPerPage={itemsPerPage}
            />
          )}
        </div>
      </div>

      <div className="bg-white border border-gray-200 rounded-lg p-3">
        <h3 className="font-semibold text-gray-900 mb-2 text-sm">System Status</h3>
        <div className="flex flex-col sm:flex-row items-center gap-3 mb-2">
          <div className="w-full bg-gray-100 rounded-full h-2">
            <div className="bg-green-500 h-2 rounded-full w-[95%]"></div>
          </div>
          <span className="text-xs font-medium text-gray-600 whitespace-nowrap">95% Operational</span>
        </div>
        <p className="text-xs text-gray-500 leading-relaxed">
          System is running smoothly. Last backup was performed 2 hours ago.
        </p>
      </div>

      {/* Low Stock Alert Modal */}
      {showLowStockModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="absolute inset-0 backdrop-blur-xs bg-black/50"
            onClick={() => setShowLowStockModal(false)}
          ></div>
          <div className="relative w-full max-w-lg bg-white rounded-2xl shadow-2xl overflow-hidden">
            <div className="px-4 sm:px-6 py-4 border-b border-slate-100 bg-red-50 flex flex-col sm:flex-row items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-red-100 rounded-lg">
                  <AlertCircle className="w-5 h-5 text-red-600" />
                </div>
                <div>
                  <h3 className="font-bold text-slate-900">Low Stock Alerts</h3>
                  <p className="text-xs text-slate-500">
                    {lowStockItems.length} items need attention
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowLowStockModal(false)}
                className="text-slate-400 hover:text-slate-600 hover:bg-slate-100 p-2 rounded-lg transition-colors"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="border border-slate-200 rounded-xl overflow-hidden m-4 shadow-sm">
              <div className="overflow-x-auto max-h-[60vh] overflow-y-auto no-scrollbar">
                <table className="w-full table-auto text-left border-collapse">
                  <thead className="sticky top-0 bg-gray-200 z-10">
                    <tr className="text-slate-900 text-xs shadow-[0_1px_rgba(0,0,0,0.05)]">
                      <th className="px-3 sm:px-6 py-2 font-semibold whitespace-nowrap border-b border-slate-200">
                        Item name
                      </th>
                      <th className="px-3 sm:px-6 py-2 text-right font-semibold whitespace-nowrap border-b border-slate-200">
                        In hand
                      </th>
                      <th className="px-3 sm:px-6 py-2 text-right font-semibold whitespace-nowrap border-b border-slate-200">
                        Min level
                      </th>
                      <th className="px-3 sm:px-6 py-2 text-right font-semibold whitespace-nowrap border-b border-slate-200">
                        Shortage
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {lowStockItems.map((item) => (
                      <tr key={item.id} className="hover:bg-red-50/50 border-b border-slate-200 transition-colors">
                        <td className="px-3 sm:px-6 py-2 border-r border-slate-200">
                          <div className="font-semibold text-slate-900 text-xs sm:text-xs truncate">
                            {item.name}
                          </div>
                          <span className="text-[9px] text-slate-400 uppercase font-bold">
                            {item.uom}
                          </span>
                        </td>
                        <td className="px-3 sm:px-6 py-2 text-right border-r border-slate-200">
                          <span
                            className={`text-xs sm:text-xs font-bold ${item.inHand < 0 ? "text-red-600" : "text-orange-600"}`}
                          >
                            {Number(item.inHand).toFixed(2)}
                          </span>
                        </td>
                        <td className="px-3 sm:px-6 py-2 text-right border-r border-slate-200 text-xs sm:text-xs text-slate-600 font-medium">
                          {Number(item.minLevel).toFixed(2)}
                        </td>
                        <td className="px-3 sm:px-6 py-2 text-right">
                          <span className="text-xs sm:text-xs font-bold text-red-600">
                            {Number(item.minLevel - item.inHand).toFixed(2)}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="px-4 sm:px-6 py-4 border-t border-slate-100 bg-slate-50 flex flex-col sm:flex-row justify-end gap-3">
              <button
                onClick={() => setShowLowStockModal(false)}
                className="w-full sm:w-auto px-5 py-1 text-sm font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 hover:text-slate-900 transition-all shadow-sm"
              >
                Close
              </button>
              <button
                onClick={() => {
                  setShowLowStockModal(false);
                  navigate("/stock");
                }}
                className="w-full sm:w-auto px-5 py-1 text-sm font-semibold text-white bg-brand-red rounded-lg hover:bg-red-700 shadow-lg transition-colors"
              >
                View Stock Register
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
