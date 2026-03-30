import { useState, useEffect } from "react";
import { useStore } from "../store";
import { Search, Package, Box, RefreshCw, ChevronDown, ChevronRight } from "lucide-react";
import Pagination from "../components/Pagination";

export default function FGStock() {
  const { getAuthHeaders, getAuthHeadersWithWorkspace, currentWorkspace, API_URL } = useStore();
  const [stocks, setStocks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 15;
  const [expandedRows, setExpandedRows] = useState(new Set());

  const toggleRow = (id) => {
    const newExpanded = new Set(expandedRows);
    if (newExpanded.has(id)) {
      newExpanded.delete(id);
    } else {
      newExpanded.add(id);
    }
    setExpandedRows(newExpanded);
  };

  const fetchStocks = async () => {
    if (!currentWorkspace) return;
    try {
      setLoading(true);
      const headers = getAuthHeadersWithWorkspace();
      const res = await fetch(`${API_URL}/finished-goods/stock`, { headers });
      if (res.ok) {
        const data = await res.json();
        setStocks(data);
      }
    } catch (err) {
      console.error("Error fetching FG stocks:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (currentWorkspace) {
      fetchStocks();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentWorkspace]);

  const filteredStocks = stocks.filter(stock => 
    stock.fgName.toLowerCase().includes(searchTerm.toLowerCase()) || 
    stock.variants.some(v => v.variantName.toLowerCase().includes(searchTerm.toLowerCase()))
  );

  const totalPages = Math.ceil(filteredStocks.length / itemsPerPage);
  const currentStocks = filteredStocks.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  );

  return (
    <div className="text-gray-900 bg-gray-50">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-2">
        <div>
          <h1 className="text-xl font-semibold text-gray-900">Finished Goods Stock</h1>
          <p className="text-gray-600 text-sm mt-0">
            Current inventory of finished products and their variants
          </p>
        </div>
        
      </div>

      {/* Main Content */}
      <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
        {/* Toolbar */}
        <div className="p-1 border-b border-slate-100 flex flex-col md:flex-row gap-2 items-center justify-between bg-gray-50">
          <div className="flex gap-2 w-full md:w-auto">
            <div className="relative w-full md:w-80 group">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 group-focus-within:text-brand-red transition-colors" />
              <input
                type="text"
                placeholder="Search product or variant..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-10 pr-4 py-1 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-brand-red focus:ring-1 focus:ring-brand-red transition-all placeholder:text-slate-400"
              />
            </div>
            <button
              onClick={() => setSearchTerm("")}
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
          <div className="flex hidden md:flex items-center gap-3 w-full md:w-auto">
            <button 
             onClick={fetchStocks}
             className="py-1 px-2 text-slate-600 bg-slate-200 hover:text-brand-red hover:bg-red-50 rounded-lg transition-colors"
             title="Refresh Data"
           >
             <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
             </button>
             <div className="bg-blue-50 text-blue-700 px-6 sm:px-3 py-1 rounded-lg text-sm font-semibold border border-blue-100">
                {stocks.length} Products
             </div>
          </div>
        </div>
          

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm border-collapse">
            <thead className="bg-slate-200 border-b border-slate-200">
              <tr>
                <th className="px-4 py-1 w-10"></th>
                <th className="px-6 py-1 font-semibold whitespace-nowrap text-slate-700">Product Name</th>
                <th className="px-6 py-1 font-semibold whitespace-nowrap text-slate-700 text-right">Total Quantity</th>
                <th className="px-6 py-1 font-semibold whitespace-nowrap text-slate-700 text-right">Last Updated</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                   <td colSpan="4" className="px-6 py-8 text-center text-slate-500">
                      Loading stock data...
                   </td>
                </tr>
              ) : currentStocks.length === 0 ? (
                <tr>
                  <td colSpan="4" className="px-6 py-8 text-center text-slate-500">
                    No finished goods stock found.
                  </td>
                </tr>
              ) : (
                currentStocks.map((stock) => (
                  <>
                  <tr key={stock._id} className="hover:bg-slate-50 transition-colors cursor-pointer" onClick={() => toggleRow(stock._id)}>
                    <td className="px-4 py-1 text-center">
                        {expandedRows.has(stock._id) ? <ChevronDown className="w-4 h-4 text-slate-400" /> : <ChevronRight className="w-4 h-4 text-slate-400" />}
                    </td>
                    <td className="px-6 py-1">
                        <div className="flex items-center gap-3">
                            <div className="p-1 bg-purple-50 rounded-lg border border-purple-100">
                                <Package className="w-4 h-4 text-purple-600" />
                            </div>
                            <div>
                                <span className="text-sm font-semibold text-slate-800 text-base">{stock.fgName}</span>
                                <span className="block text-xs text-slate-500 mt-0.5">ID: {stock.fgId ? stock.fgId.slice(-6).toUpperCase() : '-'}</span>
                            </div>
                        </div>
                    </td>
                    <td className="px-6 py-1 text-right">
                       <span className="text-sm font-semibold text-slate-900 bg-slate-100 px-2 py-1 rounded">
                           {stock.totalQuantity?.toFixed(2)}
                       </span>
                    </td>
                    <td className="px-6 py-1 text-right text-slate-500 text-xs">
                       {new Date(stock.lastUpdated).toLocaleDateString()}
                    </td>
                  </tr>
                  
                  {expandedRows.has(stock._id) && (
                      <tr className="bg-slate-50/50">
                          <td colSpan="4" className="px-6 pb-4 pt-0">
                              <div className="ml-10 p-2 bg-white rounded-lg border border-slate-200 mt-0 shadow-sm animate-fadeIn">
                                  <h4 className="text-xs font-semibold text-slate-500 tracking-wider mb-0">Variant Breakdown</h4>
                                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                                       {stock.variants && stock.variants.length > 0 ? (
                                           stock.variants.map((variant, idx) => (
                                               <div key={idx} className="flex justify-between items-center bg-slate-50 p-2 rounded border border-slate-100 text-sm hover:border-slate-300 transition-colors">
                                                   <span className="font-medium text-slate-700 truncate mr-2" title={variant.variantName}>{variant.variantName}</span>
                                                   <div className="flex flex-col items-end">
                                                        <span className="text-slate-500 text-xs">{variant.stock} units</span>
                                                        <span className="font-bold text-green-700 text-xs">
                                                            = {(variant.stock * (variant.packingSize || 1)).toFixed(2)}
                                                        </span>
                                                   </div>
                                               </div>
                                           ))
                                       ) : (
                                           <span className="text-slate-400 italic text-xs col-span-full">No variants available</span>
                                       )}
                                  </div>
                              </div>
                          </td>
                      </tr>
                  )}
                  </>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <Pagination
            currentPage={currentPage}
            totalPages={totalPages}
            onPageChange={setCurrentPage}
            totalItems={filteredStocks.length}
            itemsPerPage={itemsPerPage}
        />
      </div>
    </div>
  );
}
