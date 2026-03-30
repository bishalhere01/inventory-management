import React, { useState } from 'react';   
import { Search, Download, Calendar, X } from 'lucide-react';

const FullKittingToolbar = ({ onSearch, onExport, activeTab }) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [showDateModal, setShowDateModal] = useState(false);
  const [dateRange, setDateRange] = useState({
    startDate: '',
    endDate: ''
  });

  const handleSearchChange = (e) => {
    const value = e.target.value;
    setSearchTerm(value);
    onSearch(value);
  };

  const handleExportClick = () => {
    setShowDateModal(true);
  };

  const handleDateChange = (e) => {
    const { name, value } = e.target;
    setDateRange(prev => ({
      ...prev,
      [name]: value
    }));
  };

  const submitExport = (e) => {
    e.preventDefault();
    onExport(dateRange);
    setShowDateModal(false);
    setDateRange({ startDate: '', endDate: '' });
  };

  return (
    <div className="flex flex-col sm:flex-row justify-between items-center gap-1 mb-1 bg-gray-50 p-1 rounded-xl border border-slate-100 shadow-sm">
      <div className="flex gap-2 w-full md:w-auto items-center">
        <div className="relative flex-1 md:w-80 group">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 group-focus-within:text-brand-red transition-colors" />
          <input
            type="text"
            placeholder={`Search ${activeTab} records...`}
            value={searchTerm}
            onChange={handleSearchChange}
            className="w-full pl-10 pr-4 py-1 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-brand-red focus:ring-1 focus:ring-brand-red transition-all placeholder:text-slate-400"
          />
        </div>
        <button
          onClick={() => {
            setSearchTerm("");
            onSearch("");
          }}
          disabled={!searchTerm}
          className={`px-3 py-1 text-sm font-semibold rounded-lg border transition-colors flex items-center justify-center shrink-0 ${
            searchTerm
              ? "text-slate-500 hover:text-slate-700 bg-slate-200 hover:bg-slate-200 border-slate-200 cursor-pointer"
              : "text-slate-800 bg-slate-300 border-slate-100 cursor-not-allowed"
          }`}
        >
          Reset
        </button>
      </div>

      {/* Export Button */}
      <button
        onClick={handleExportClick}
        className="inline-flex items-center justify-center w-full md:w-auto gap-2 px-4 py-1 bg-green-600 text-white text-sm font-semibold rounded-lg hover:bg-green-700 transition-all shadow-lg shadow-green-900/20 active:scale-95"
      >
        <Download className="w-4 h-4" />
        Export CSV
      </button>

      {/* Date Range Modal */}
      {showDateModal && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
          <div 
            className="absolute inset-0 bg-black/50 backdrop-blur-sm"
            onClick={() => setShowDateModal(false)}
          ></div>
          <div className="relative bg-white rounded-xl shadow-2xl w-full max-w-md overflow-hidden animate-[scale_0.2s_ease-out]">
            <div className="px-6 py-4 border-b border-slate-100 flex justify-between items-center bg-slate-50">
              <h3 className="font-bold text-slate-800 flex items-center gap-2">
                <Calendar className="w-5 h-5 text-brand-red" />
                Export {activeTab === 'active' ? 'Active' : 'Completed'} Data
              </h3>
              <button 
                onClick={() => setShowDateModal(false)}
                className="p-1 hover:bg-slate-200 rounded-full transition-colors text-slate-500"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            
            <form onSubmit={submitExport} className="p-6 space-y-4">
              <p className="text-sm text-slate-500">
                Select a date range to export {activeTab} production records.
              </p>
              
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">From Date</label>
                  <input
                    type="date"
                    name="startDate"
                    value={dateRange.startDate}
                    onChange={handleDateChange}
                    max={new Date().toISOString().split('T')[0]}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-brand-red/20 focus:border-brand-red"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">To Date</label>
                  <input
                    type="date"
                    name="endDate"
                    value={dateRange.endDate}
                    onChange={handleDateChange}
                    max={new Date().toISOString().split('T')[0]}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-brand-red/20 focus:border-brand-red"
                    required
                  />
                </div>
              </div>

              <div className="flex justify-end gap-3 mt-6">
                <button
                  type="button"
                  onClick={() => setShowDateModal(false)}
                  className="px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-100 rounded-lg transition-colors border border-slate-200"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center justify-center w-full md:w-auto gap-2 px-4 py-1 bg-green-600 text-white text-sm font-semibold rounded-lg hover:bg-green-700 transition-all shadow-lg shadow-green-900/20 active:scale-95"
                >
                  Export CSV
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default FullKittingToolbar;
