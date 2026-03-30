import { useState, useEffect } from "react";
import { useStore } from "../store";
import {
  Plus,
  Search,
  X,
  Pencil,
  Trash2,
  Package,
  Calendar,
  User,
  Save,
  ChevronRight,
  Upload,
  FileSpreadsheet,
} from "lucide-react";
import AlertModal from "../components/AlertModal";
import Pagination from "../components/Pagination";

export default function RMMaster() {
  const {
    rawMaterials,
    setRawMaterials,
    setStockData,
    getAuthHeaders,
    getAuthHeadersWithWorkspace,
    currentWorkspace,
    API_URL,
  } = useStore();
  
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 20;

  const [searchTerm, setSearchTerm] = useState("");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isEditMode, setIsEditMode] = useState(false);
  const [editingId, setEditingId] = useState(null);

  // Bulk Add State - simplified structure matching reference design
  const [bulkItems, setBulkItems] = useState([
    {
      name: "",
      purchaseUnits: [], // Multi-select: ['kg', 'Box', 'Bag']
      consumptionUnit: "gram", // Single select for kitchen use
      purchaseUomConversions: {}, // { 'Box': 10, 'Bag': 25 } - conversion to kg
      minLevel: 0,
      reOrderLevel: 0,
      opening: 0,
      gst: "",
      hsn: "",
      brand: "",
    },
  ]);

  // Available units
  const PURCHASE_UNITS = [
    "kg",
    "gram",
    "ltr",
    "pcs",
    "Box",
    "Bag",
    "Packet",
    "Carton",
    "Dozen",
  ];
  const CONSUMPTION_UNITS = ["gram", "kg", "ml", "ltr", "pcs"];

  // Alert State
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

  // Excel upload state
  const [selectedFile, setSelectedFile] = useState(null);
  const [isUploading, setIsUploading] = useState(false);

  const fetchRawMaterials = async () => {
    if (!currentWorkspace) return;
    try {
      const rmRes = await fetch(`${API_URL}/raw-materials`, {
        headers: getAuthHeadersWithWorkspace(),
      });
      if (rmRes.ok) {
        const rmData = await rmRes.json();
        setRawMaterials(rmData);

        const stockMap = {};
        rmData.forEach((rm) => {
          stockMap[rm._id] = rm.stock;
        });
        setStockData(stockMap);
      }
    } catch (err) {
      console.error("Failed to fetch raw materials", err);
    }
  };

  useEffect(() => {
    fetchRawMaterials();
  }, [currentWorkspace]);

  const handleBulkChange = (index, field, value) => {
    const newItems = [...bulkItems];
    newItems[index][field] = value;
    setBulkItems(newItems);
  };

  // Toggle purchase unit selection
  const togglePurchaseUnit = (itemIndex, unit) => {
    const newItems = [...bulkItems];
    const currentUnits = newItems[itemIndex].purchaseUnits || [];
    if (currentUnits.includes(unit)) {
      newItems[itemIndex].purchaseUnits = currentUnits.filter(
        (u) => u !== unit,
      );
      // Remove conversion if unit is deselected
      const conversions = { ...newItems[itemIndex].purchaseUomConversions };
      delete conversions[unit];
      newItems[itemIndex].purchaseUomConversions = conversions;
    } else {
      newItems[itemIndex].purchaseUnits = [...currentUnits, unit];
      // Set default conversion for non-base units (exclude gram/ml which have fixed conversions)
      if (!["kg", "ltr", "pcs", "gram", "ml"].includes(unit)) {
        newItems[itemIndex].purchaseUomConversions = {
          ...newItems[itemIndex].purchaseUomConversions,
          [unit]: "",
        };
      }
    }
    setBulkItems(newItems);
  };

  // Update conversion factor for a unit
  const updateConversion = (itemIndex, unit, value) => {
    const newItems = [...bulkItems];
    newItems[itemIndex].purchaseUomConversions = {
      ...newItems[itemIndex].purchaseUomConversions,
      [unit]: value,
    };
    setBulkItems(newItems);
  };

  const addBulkRow = () => {
    setBulkItems([
      ...bulkItems,
      {
        name: "",
        category: "",
        purchaseUnits: [],
        consumptionUnit: "gram",
        purchaseUomConversions: {},
        minLevel: 0,
        reOrderLevel: 0,
        opening: 0,
        gst: "",
        hsn: "",
        brand: "",
      },
    ]);
  };

  const removeBulkRow = (index) => {
    if (bulkItems.length > 1) {
      setBulkItems(bulkItems.filter((_, i) => i !== index));
    }
  };

  const handleSubmit = async () => {
    // Validate
    const invalid = bulkItems.some((i) => !i.name.trim());
    if (invalid) {
      setAlertInfo({
        open: true,
        title: "Validation Error",
        message: "Please fill name for all items.",
        type: "error",
      });
      return;
    }

    // Validate at least one purchase unit is selected
    const noPurchaseUnits = bulkItems.some(
      (i) => !i.purchaseUnits || i.purchaseUnits.length === 0,
    );
    if (noPurchaseUnits) {
      setAlertInfo({
        open: true,
        title: "Validation Error",
        message: "Please select at least one purchase unit.",
        type: "error",
      });
      return;
    }

    try {
      // Convert form data to backend format
      const convertToBackendFormat = (item) => {
        // Ensure consumptionUnit has a value
        const consumptionUnit = item.consumptionUnit || "gram";

        // Determine base unit from consumption unit
        let baseUnit = "kg";
        if (consumptionUnit === "ml" || consumptionUnit === "ltr")
          baseUnit = "ltr";
        else if (consumptionUnit === "pcs") baseUnit = "pcs";

        // Build purchaseUoms array with proper conversion factors
        const purchaseUoms = (item.purchaseUnits || []).map((unit) => {
          let conversionToKg = 1;
          if (unit === "kg" || unit === "ltr" || unit === "pcs") {
            conversionToKg = 1;
          } else if (unit === "gram") {
            conversionToKg = 0.001; // 1 gram = 0.001 kg
          } else if (unit === "ml") {
            conversionToKg = 0.001; // 1 ml = 0.001 ltr
          } else {
            conversionToKg = Number(item.purchaseUomConversions?.[unit]) || 1;
          }
          return { unit, conversionToKg };
        });

        return {
          name: item.name,
          category: item.category || "",
          issuanceUom: consumptionUnit,
          baseUnit,
          purchaseUoms,
          brand: item.brand,
          gst: Number(item.gst) || 0,
          hsn: item.hsn,
          stock: {
            opening: Number(item.opening) || 0,
            minLevel: Number(item.minLevel) || 0,
            reOrderLevel: Number(item.reOrderLevel) || 0,
          },
        };
      };

      const method = isEditMode ? "PUT" : "POST";
      const url = isEditMode
        ? `${API_URL}/raw-materials/${editingId}`
        : `${API_URL}/raw-materials`;
      const body = isEditMode
        ? convertToBackendFormat(bulkItems[0])
        : bulkItems.map(convertToBackendFormat);

      const res = await fetch(url, {
        method,
        headers: {
          "Content-Type": "application/json",
          ...getAuthHeadersWithWorkspace(),
        },
        body: JSON.stringify(body),
      });

      if (res.ok) {
        fetchRawMaterials();
        closeModal();
        setAlertInfo({
          open: true,
          title: "Success",
          message: isEditMode
            ? "Item updated successfully."
            : "Items added successfully.",
          type: "success",
        });
      } else {
        const data = await res.json();
        setAlertInfo({
          open: true,
          title: "Error",
          message: data.message || "Operation failed.",
          type: "error",
        });
      }
    } catch (err) {
      setAlertInfo({
        open: true,
        title: "Error",
        message: "Network error occurred.",
        type: "error",
      });
    }
  };

  const handleEdit = (item) => {
    setIsEditMode(true);
    setEditingId(item._id);

    // Convert from backend format to form format
    const purchaseUnits = item.purchaseUoms?.map((p) => p.unit) || [];
    const conversions = {};
    item.purchaseUoms?.forEach((p) => {
      if (!["kg", "ltr", "pcs"].includes(p.unit)) {
        conversions[p.unit] = p.conversionToKg;
      }
    });

    setBulkItems([
      {
        name: item.name,
        category: item.category || "",
        purchaseUnits: purchaseUnits,
        consumptionUnit: item.issuanceUom || item.consumptionUnit || "gram",
        purchaseUomConversions: conversions,
        minLevel: item.stock?.minLevel || 0,
        reOrderLevel: item.stock?.reOrderLevel || 0,
        opening: item.stock?.opening || 0,
        brand: item.brand || "",
        gst: item.gst || "",
        hsn: item.hsn || "",
      },
    ]);
    setIsModalOpen(true);
  };

  const handleDeleteClick = (item) => {
    setConfirmDialog({
      open: true,
      title: "Confirm Deletion",
      message: `Are you sure you want to delete '${item.name}'? This action cannot be undone.`,
      onConfirm: () => executeDelete(item._id),
    });
  };

  const executeDelete = async (id) => {
    setConfirmDialog((prev) => ({ ...prev, open: false }));

    try {
      const res = await fetch(`${API_URL}/raw-materials/${id}`, {
        method: "DELETE",
        headers: getAuthHeadersWithWorkspace(),
      });

      if (res.ok) {
        fetchRawMaterials();
        setAlertInfo({
          open: true,
          title: "Deleted",
          message: "Item deleted successfully.",
          type: "success",
        });
      } else {
        const data = await res.json();
        setAlertInfo({
          open: true,
          title: "Cannot Delete",
          message: data.message || "Failed to delete item.",
          type: "error",
        });
      }
    } catch (err) {
      console.error(err);
      setAlertInfo({
        open: true,
        title: "Error",
        message: "Failed to delete item.",
        type: "error",
      });
    }
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setIsEditMode(false);
    setBulkItems([
      {
        name: "",
        category: "",
        purchaseUnits: [],
        consumptionUnit: "gram",
        purchaseUomConversions: {},
        minLevel: 0,
        reOrderLevel: 0,
        opening: 0,
        gst: "",
        hsn: "",
        brand: "",
      },
    ]);
  };

  // Handle Excel file selection
  const handleFileSelect = (e) => {
    const file = e.target.files[0];
    if (file) {
      // Validate file type
      const validTypes = [
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'application/vnd.ms-excel'
      ];
      if (!validTypes.includes(file.type)) {
        setAlertInfo({
          open: true,
          title: "Invalid File",
          message: "Please select a valid Excel file (.xlsx or .xls)",
          type: "error",
        });
        return;
      }
      setSelectedFile(file);
    }
  };

  // Handle Excel upload
  const handleExcelUpload = async () => {
    if (!selectedFile) {
      setAlertInfo({
        open: true,
        title: "No File Selected",
        message: "Please select an Excel file first",
        type: "error",
      });
      return;
    }

    setIsUploading(true);
    try {
      // Parse Excel file on frontend
      const XLSX = await import('xlsx');
      const reader = new FileReader();
      
      reader.onload = (e) => {
        try {
          const data = new Uint8Array(e.target.result);
          const workbook = XLSX.read(data, { type: 'array' });
          const sheetName = workbook.SheetNames[0];
          const worksheet = workbook.Sheets[sheetName];
          const jsonData = XLSX.utils.sheet_to_json(worksheet);

          if (jsonData.length === 0) {
            setAlertInfo({
              open: true,
              title: "Empty File",
              message: "The Excel file is empty",
              type: "error",
            });
            setIsUploading(false);
            return;
          }

          // Parse Excel data into bulkItems format
          const parsedItems = jsonData.map(row => {
            // Parse purchase units
            const purchaseUnitsStr = row['Purchase Units'] || row['purchase units'] || '';
            const purchaseUnits = purchaseUnitsStr.split(',').map(u => u.trim()).filter(Boolean);

            // Parse conversions
            const purchaseUomConversions = {};
            Object.keys(row).forEach(key => {
              const match = key.match(/^(.+)\s+Conversion$/i);
              if (match) {
                const unit = match[1].trim();
                const value = row[key];
                if (value) {
                  purchaseUomConversions[unit] = value;
                }
              }
            });

            // Parse and validate consumption unit
            const rawConsumptionUnit = String(row['Consumption Unit'] || row['consumption unit'] || 'gram').toLowerCase().trim();
            const validConsumptionUnits = ['gram', 'kg', 'ml', 'ltr', 'pcs'];
            const consumptionUnit = validConsumptionUnits.includes(rawConsumptionUnit) ? rawConsumptionUnit : 'gram';

            return {
              name: row.Name || row.name || '',
              purchaseUnits: purchaseUnits,
              consumptionUnit: consumptionUnit,
              purchaseUomConversions: purchaseUomConversions,
              opening: row['Opening Stock'] || row['opening stock'] || 0,
              minLevel: row['Min Level'] || row['min level'] || 0,
              reOrderLevel: row['Re-Order Level'] || row['re-order level'] || 0,
              gst: row.GST || row.gst || '',
              hsn: row.HSN || row.hsn || '',
            };
          });

          // Set bulk items and open modal
          setBulkItems(parsedItems);
          setIsModalOpen(true);
          setSelectedFile(null);
          
          setAlertInfo({
            open: true,
            title: "Excel Loaded",
            message: `${parsedItems.length} items loaded. Please review and save.`,
            type: "success",
          });
        } catch (parseError) {
          console.error(parseError);
          setAlertInfo({
            open: true,
            title: "Parse Error",
            message: "Failed to parse Excel file. Please check the format.",
            type: "error",
          });
        }
        setIsUploading(false);
      };

      reader.onerror = () => {
        setAlertInfo({
          open: true,
          title: "Read Error",
          message: "Failed to read the file",
          type: "error",
        });
        setIsUploading(false);
      };

      reader.readAsArrayBuffer(selectedFile);
    } catch (err) {
      console.error(err);
      setAlertInfo({
        open: true,
        title: "Error",
        message: "Failed to process Excel file",
        type: "error",
      });
      setIsUploading(false);
    }
  };

  // Download Excel template
  const downloadTemplate = () => {
    // Create a sample template
    const template = [
      {
        Name: "Sugar",
        Brand: "Tata",
        "Purchase Units": "kg",
        "Bag Conversion": "25",
        "Consumption Unit": "gram",
        GST: "5",
        HSN: "1701.99",
        "Opening Stock": "100",
        "Min Level": "10",
        "Re-Order Level": "20"
      },
      {
        Name: "Milk",
        Brand: "Amul",
        "Purchase Units": "ltr",
       
        "Consumption Unit": "ml",
        GST: "0",
        HSN: "0401.20",
        "Opening Stock": "50",
        "Min Level": "5",
        "Re-Order Level": "10"
      }
    ];

    // Convert to CSV
    const headers = Object.keys(template[0]);
    const csvContent = [
      headers.join(','),
      ...template.map(row => headers.map(h => row[h] || '').join(','))
    ].join('\n');

    // Download
    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'rm_master_template.csv';
    a.click();
    window.URL.revokeObjectURL(url);
  };

  const formatDate = (dateString) => {
    if (!dateString) return "-";
    return new Date(dateString).toLocaleString("en-IN", {
      day: "numeric",
      month: "short",
      year: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const filteredItems = rawMaterials
    .filter((rm) => rm.name.toLowerCase().includes(searchTerm.toLowerCase()))
    .sort((a, b) => a.name.localeCompare(b.name));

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

      {/* Header */}
      <div className="flex flex-row items-center justify-between gap-3 mb-2">
        <div>
          <h1 className="text-lg font-semibold text-gray-900">Raw Materials Master</h1>
          <p className="text-gray-600 text-xs">
            Manage ingredients and consumable stock items
            {/* <span className="ml-1 px-1.5 py-0.5 bg-primary-100 text-primary-700 rounded text-xs font-semibold">
              {filteredItems.length} Items
            </span> */}
          </p>
        </div>

        <button
          onClick={() => {
            setIsEditMode(false);
            setIsModalOpen(true);
          }}
          className="flex items-center justify-center gap-1.5 px-3 py-1 bg-brand-red text-white rounded-lg hover:bg-red-700 transition-colors text-sm font-semibold"
        >
          <Plus className="w-3.5 h-3.5" />
          Materials
        </button>
      </div>

      {/* Excel Upload Section */}
      <div className="bg-gradient-to-r from-green-50 to-emerald-50 rounded-lg shadow-xs border border-green-200 p-1.5 mb-2">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-1 sm:gap-4">
          <div className="flex items-start gap-3">
            <div className="p-1.5 bg-green-100 rounded-lg">
              <FileSpreadsheet className="w-4 h-4 text-green-600" />
            </div>
            <div>
              <h3 className="text-xs font-semibold text-gray-900">Bulk Upload from Excel</h3>
              <p className="text-[10px] text-gray-600 mt-0.5">
                Upload multiple raw materials at once using an Excel file
              </p>
            </div>
          </div>
          <div className="flex flex sm:flex-row items-stretch sm:items-center gap-1 w-full md:w-auto">
            <button
              onClick={downloadTemplate}
              className="inline-flex items-center justify-center gap-2 px-4 py-1 text-xs font-semibold text-green-700 bg-white border border-green-300 rounded-lg hover:bg-green-50 transition-all shadow-sm"
            >
              <FileSpreadsheet className="w-4 h-4" />
              Download Template
            </button>
            <div className="relative">
              <input
                type="file"
                accept=".xlsx,.xls"
                onChange={handleFileSelect}
                className="hidden"
                id="excel-upload"
              />
              <label
                htmlFor="excel-upload"
                className="inline-flex w-full items-center justify-center gap-2 px-4 py-1 text-xs font-semibold text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-all cursor-pointer shadow-sm"
              >
                <Upload className="w-4 h-4" />
                {selectedFile ? selectedFile.name : 'Choose File'}
              </label>
            </div>
            <button
              onClick={handleExcelUpload}
              disabled={!selectedFile || isUploading}
              className={`inline-flex items-center justify-center gap-2 px-4 py-1 text-xs font-semibold rounded-lg transition-all shadow-sm ${
                !selectedFile || isUploading
                  ? 'bg-gray-300 text-gray-500 cursor-not-allowed'
                  : 'bg-green-600 text-white hover:bg-green-700'
              }`}
            >
              <Upload className="w-4 h-4" />
              {isUploading ? 'Uploading...' : 'Upload'}
            </button>
          </div>
        </div>
      </div>

      {/* Table Card */}
      <div className="bg-white border border-gray-200 rounded-lg shadow-xs overflow-hidden">
        <div className="p-1 flex flex-col md:flex-row gap-4 items-center justify-between bg-gray-50">
          <div className="flex gap-2 w-full md:w-auto">
            <div className="relative w-full md:w-80 group">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 group-focus-within:text-brand-red transition-colors" />
              <input
                type="text"
                placeholder="Search materials..."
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
        </div>

        <div className="overflow-x-auto max-h-[calc(100vh-280px)] overflow-y-auto">
          <table className="w-full text-xs border-collapse">
            <thead className="bg-gray-200 border-b border-gray-200 text-gray-700 sticky top-0 z-10">
              <tr>
                <th className="px-3 py-2 text-center font-bold tracking-wide whitespace-nowrap w-12">
                  #
                </th>
                <th className="px-3 py-2 text-left font-bold tracking-wide whitespace-nowrap">Item Code</th>
                <th className="px-3 py-2 text-left font-bold tracking-wide whitespace-nowrap">Item Name</th>
                <th className="px-3 py-2 text-center font-bold tracking-wide whitespace-nowrap">
                  Purchase UOM
                </th>
                <th className="px-3 py-2 text-center font-bold tracking-wide whitespace-nowrap">
                  Cons. UOM
                </th>
                <th className="px-3 py-2 text-center font-bold tracking-wide whitespace-nowrap">
                  Re-Order
                </th>
                <th className="px-3 py-2 text-center font-bold tracking-wide whitespace-nowrap">
                  Min Level
                </th>
                <th className="px-3 py-2 text-center font-bold tracking-wide whitespace-nowrap">
                   GST %
                </th>
                <th className="px-3 py-2 text-center font-bold tracking-wide whitespace-nowrap">
                   HSN
                </th>
                <th className="px-3 py-2 text-center font-bold tracking-wide whitespace-nowrap">Actions</th>
              </tr>
            </thead>
            <tbody className="bg-white">
              {filteredItems.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage).map((rm, index) => {
                const actualIndex = (currentPage - 1) * itemsPerPage + index;
                return (
                <tr
                  key={rm._id}
                  className="border-b border-gray-200 hover:bg-gray-50 transition-colors"
                >
                  <td className="border-r border-gray-200 px-3 py-1 text-center text-gray-500 align-middle">
                    {actualIndex + 1}
                  </td>
                  <td className="border-r border-gray-200 px-3 py-1 text-gray-500 align-middle">
                    {rm.itemCode || "-"}
                  </td>
                  <td className="border-r border-gray-200 px-3 py-1 text-gray-900 align-middle">
                    {rm.name}
                  </td>
                  <td className="border-r border-gray-200 px-3 py-1 text-center align-middle">
                    {rm.purchaseUoms?.length > 0 ? (
                      rm.purchaseUoms.map((p) => p.unit).join(", ")
                    ) : (
                      "-"
                    )}
                  </td>
                   <td className="border-r border-gray-200 px-3 py-1 text-gray-600 font-semibold text-center align-middle">
                    {rm.issuanceUom || rm.uom}
                  </td>
                  <td className="border-r border-gray-200 px-3 py-1 text-center text-orange-600 font-semibold align-middle">
                    {rm.stock?.reOrderLevel || 0}
                  </td>
                  <td className="border-r border-gray-200 px-3 py-1 text-center text-red-600 font-semibold align-middle">
                    {rm.stock?.minLevel || 0}
                  </td>
                  <td className="border-r border-gray-200 px-3 py-1 text-center text-gray-600 align-middle">
                    {rm.gst}%
                  </td>
                  <td className="border-r border-gray-200 px-3 py-1 text-center text-gray-600 align-middle">
                    {rm.hsn || "-"}
                  </td>
                  <td className="border-r border-gray-200 px-3 py-1 text-center align-middle">
                    <div className="flex items-center justify-center gap-1">
                      <button
                        onClick={() => handleEdit(rm)}
                        className="p-1 text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded transition-all"
                        title="Edit"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => handleDeleteClick(rm)}
                        className="p-1 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded transition-all"
                        title="Delete"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              )})}
              {filteredItems.length === 0 && (
                <tr>
                  <td
                    colSpan="10"
                    className="px-3 py-6 text-center"
                  >
                    <div className="flex flex-col items-center gap-1.5">
                      <div className="p-1.5 bg-gray-50 rounded-full">
                        <Search size={20} className="text-gray-300" />
                      </div>
                      <p className="text-xs font-medium text-gray-400">No items found</p>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <Pagination 
            currentPage={currentPage}
            totalPages={Math.ceil(filteredItems.length / itemsPerPage)}
            onPageChange={setCurrentPage}
            itemsPerPage={itemsPerPage}
            totalItems={filteredItems.length}
        />
      </div>

      {/* Add/Edit Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="absolute inset-0 backdrop-blur-xs bg-black/50 transition-opacity"
            onClick={closeModal}
          ></div>

          <div className="relative w-full max-w-lg bg-white rounded-xl shadow-2xl overflow-hidden">
            <div className="px-4 py-3 border-b border-gray-100 flex items-center justify-between bg-gray-50/50">
              <div>
                <h3 className="text-sm font-semibold text-gray-900">
                  {isEditMode ? "Edit Material" : "Add Materials"}
                </h3>
                <p className="text-[10px] text-gray-500 mt-0.5">
                  {isEditMode
                    ? "Update material details."
                    : "Add new raw materials to inventory."}
                </p>
              </div>
              <button
                onClick={closeModal}
                className="text-gray-400 hover:text-gray-600 hover:bg-gray-100 p-1.5 rounded-lg transition-colors"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="p-4 space-y-3 max-h-[60vh] overflow-y-auto">
              {bulkItems.map((item, idx) => (
                <div
                  key={idx}
                  className="space-y-3 bg-slate-50 p-3 rounded-lg border border-slate-100"
                >
                  {!isEditMode && (
                    <h4 className="text-sm font-semibold text-red-700 underline text-left">
                      Item {idx + 1}
                    </h4>
                  )}
                  <InputGroup
                    label="Raw Material Name"
                    name={`name-${idx}`}
                    value={item.name}
                    onChange={(e) =>
                      handleBulkChange(idx, "name", e.target.value)
                    }
                    placeholder="e.g. Sugar"
                    required
                    autoFocus={idx === 0}
                  />

                  {/* Units Section */}
                  <div className="border-t border-slate-200 pt-3 mt-3">
                    <h5 className="text-sm font-bold text-slate-700 mb-3">
                      Units
                    </h5>

                    {/* Purchase Units - Multi Select */}
                    <div className="mb-4">
                      <label className="block text-xs font-semibold text-slate-700 mb-2">
                        Purchase Units <span className="text-red-500">*</span>
                      </label>
                      <div className="flex flex-wrap gap-2 mb-2">
                        {PURCHASE_UNITS.map((unit) => (
                          <button
                            key={unit}
                            type="button"
                            onClick={() => togglePurchaseUnit(idx, unit)}
                            className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-all ${
                              item.purchaseUnits?.includes(unit)
                                ? "bg-brand-red text-white border-brand-red"
                                : "bg-white text-slate-600 border-slate-200 hover:border-brand-red"
                            }`}
                          >
                            {unit}
                          </button>
                        ))}
                      </div>
                      <p className="text-xs text-slate-400 flex items-center gap-1">
                        <Package className="w-3 h-3" /> A purchase unit is the
                        unit used to order or receive goods from a supplier.
                        (Example: kg, ltr, Box)
                      </p>

                      {/* Conversion factors for non-base units */}
                      {item.purchaseUnits?.filter(
                        (u) => !["kg", "ltr", "pcs", "gram", "ml"].includes(u),
                      ).length > 0 && (
                        <div className="mt-3 space-y-2 bg-slate-100 p-3 rounded-lg">
                          <p className="text-xs font-semibold text-slate-600">
                            Set conversion factors:
                          </p>
                          {item.purchaseUnits
                            .filter(
                              (u) =>
                                !["kg", "ltr", "pcs", "gram", "ml"].includes(u),
                            )
                            .map((unit) => (
                              <div
                                key={unit}
                                className="flex items-center gap-2"
                              >
                                <span className="text-xs text-slate-600 w-16">
                                  1 {unit} =
                                </span>
                                <input
                                  type="number"
                                  step="any"
                                  className="w-20 text-sm rounded border border-slate-200 px-2 py-1 focus:border-brand-red focus:outline-none"
                                  placeholder="0"
                                  value={
                                    item.purchaseUomConversions?.[unit] || ""
                                  }
                                  onChange={(e) =>
                                    updateConversion(idx, unit, e.target.value)
                                  }
                                />
                                <span className="text-xs text-slate-500">
                                  kg
                                </span>
                              </div>
                            ))}
                        </div>
                      )}
                    </div>

                    {/* Consumption Units - Single Select */}
                    <div>
                      <SelectGroup
                        label="Consumption Units"
                        value={item.consumptionUnit}
                        onChange={(e) =>
                          handleBulkChange(
                            idx,
                            "consumptionUnit",
                            e.target.value,
                          )
                        }
                        required
                      >
                        {CONSUMPTION_UNITS.map((unit) => (
                          <option key={unit} value={unit}>
                            {unit}
                          </option>
                        ))}
                      </SelectGroup>
                      <p className="text-xs text-slate-400 flex items-center gap-1 mt-1">
                        <Package className="w-3 h-3" /> A consumption unit is
                        the unit in which goods are used or consumed. (Example:
                        Gram, ml)
                      </p>
                    </div>
                  </div>

                  {/* Opening Qty & Min Level */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 border-t border-slate-200 pt-3 mt-3">
                    <InputGroup
                      label="Opening Qty (kg)"
                      name={`opening-${idx}`}
                      value={item.opening}
                      onChange={(e) =>
                        handleBulkChange(idx, "opening", e.target.value)
                      }
                      placeholder="0"
                      type="number"
                      required
                    />
                    <InputGroup
                      label="Min Stock Level"
                      name={`minLevel-${idx}`}
                      value={item.minLevel}
                      onChange={(e) =>
                        handleBulkChange(idx, "minLevel", e.target.value)
                      }
                      placeholder="0"
                      type="number"
                      required
                    />
                    <InputGroup
                      label="Re-Order Level"
                      name={`reOrderLevel-${idx}`}
                      value={item.reOrderLevel}
                      onChange={(e) =>
                        handleBulkChange(idx, "reOrderLevel", e.target.value)
                      }
                      placeholder="0"
                      type="number"
                      required
                    />
                    <InputGroup
                      label="GST %"
                      name={`gst-${idx}`}
                      value={item.gst}
                      onChange={(e) =>
                        handleBulkChange(idx, "gst", e.target.value)
                      }
                      placeholder="0"
                      type="number"
                      step="0.01"
                      required
                    />
                    <InputGroup
                      label="HSN Number"
                      name={`hsn-${idx}`}
                      value={item.hsn}
                      onChange={(e) =>
                        handleBulkChange(idx, "hsn", e.target.value)
                      }
                      placeholder="e.g. 1001.90"
                      type="text"
                      required
                    />
                  </div>

                  {!isEditMode && bulkItems.length > 1 && (
                    <button
                      onClick={() => removeBulkRow(idx)}
                      className="w-full text-sm font-semibold text-red-600 hover:text-red-700 py-1.5 rounded-lg hover:bg-red-50 transition-colors flex items-center justify-center gap-2 mt-3"
                    >
                      <Trash2 className="w-4 h-4" /> Remove This Item
                    </button>
                  )}
                </div>
              ))}

              {!isEditMode && (
                <button
                  onClick={addBulkRow}
                  className="w-full flex items-center justify-center gap-2 text-sm font-semibold text-brand-red hover:text-red-700 py-2 rounded-lg hover:bg-red-50 transition-colors"
                >
                  <Plus className="w-4 h-4" /> Add Another Item
                </button>
              )}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleSubmit();
              }}
              className="p-4 pt-0 space-y-3"
            >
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
                  className="px-4 py-2 text-sm font-semibold text-white bg-brand-red rounded-lg shadow-lg shadow-red-900/20 hover:bg-red-700 hover:shadow-red-900/30 transition-all active:scale-95 flex items-center gap-2"
                >
                  <Save className="w-4 h-4" />{" "}
                  {isEditMode ? "Update Material" : "Add Materials"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

function InputGroup({ label, required = false, type = "text", ...props }) {
  return (
    <div>
      <label className="block text-xs font-semibold text-slate-700 mb-1">
        {label} {required && <span className="text-red-500">*</span>}
      </label>
      <input
        type={type}
        required={required}
        className="block w-full text-sm rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-slate-900 placeholder:text-slate-400 focus:border-brand-red focus:ring-1 focus:ring-brand-red focus:outline-none transition-all shadow-sm hover:border-slate-300"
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
