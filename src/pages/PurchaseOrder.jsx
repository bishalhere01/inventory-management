import { useState, useEffect } from "react";
import { useStore } from "../store";
import {
  Plus,
  Trash2,
  FileText,
  Save,
  Printer,
  Calendar,
  ChevronDown,
  ChevronRight,
  List,
  FileDown,
  Search,
  X,
  Clock,
} from "lucide-react";
import { Fragment } from "react";
import AlertModal from "../components/AlertModal";
import Logo from "../assets/swiftpdf.png";

import pdfMake from "pdfmake/build/pdfmake";
import pdfFonts from "pdfmake/build/vfs_fonts";

const initPdfMake = () => {
  if (pdfMake.vfs) return;
  if (pdfFonts?.pdfMake?.vfs) pdfMake.vfs = pdfFonts.pdfMake.vfs;
  else if (pdfFonts?.vfs) pdfMake.vfs = pdfFonts.vfs;
  else {
    console.warn(
      "PDFFonts vfs not found, PDF generation might fail without fonts.",
    );
  }
};
initPdfMake();

const getBase64ImageFromUrl = async (imageUrl) => {
  const res = await fetch(imageUrl);
  const blob = await res.blob();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
};

// Build pdfmake doc definition from PO data (works for form state or saved PO)
function buildPdfDocDefinition(supplierOrSnapshot, poNumber, poDateStr, expectedDeliveryDate, itemsForPdf, specialInstructions, logoBase64) {
  const supplier = supplierOrSnapshot?.name
    ? supplierOrSnapshot
    : { name: supplierOrSnapshot?.supplierSnapshot?.name || "Supplier", address: supplierOrSnapshot?.supplierSnapshot?.address || "", gstin: supplierOrSnapshot?.supplierSnapshot?.gstin || "" };
  const dateFormatted = poDateStr
    ? new Date(poDateStr).toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata" })
    : "";
  const expDateFormatted = expectedDeliveryDate
    ? new Date(expectedDeliveryDate).toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata" })
    : "";


  const tableBody = [
    [
      { text: "#", bold: true, fontSize: 9, color: "black", fillColor: "#bfb8b6", alignment: "center", margin: [0, 4, 0, 4] },
      { text: "Item Name", bold: true, fontSize: 9, color: "black", fillColor: "#bfb8b6", alignment: "center", margin: [0, 4, 0, 4] },
      { text: "Description", bold: true, fontSize: 9, color: "black", fillColor: "#bfb8b6", alignment: "center", margin: [0, 4, 0, 4] },
      { text: "Size/Unit", bold: true, fontSize: 9, color: "black", fillColor: "#bfb8b6", alignment: "center", margin: [0, 4, 0, 4] },
      { text: "No. of Units", bold: true, fontSize: 9, color: "black", fillColor: "#bfb8b6", alignment: "center", margin: [0, 4, 0, 4] },
      { text: "Unit", bold: true, fontSize: 9, color: "black", fillColor: "#bfb8b6", alignment: "center", margin: [0, 4, 0, 4] },
      { text: "Total Qty", bold: true, fontSize: 9, color: "black", fillColor: "#bfb8b6", alignment: "center", margin: [0, 4, 0, 4] },
    ],
    ...itemsForPdf.map((item, index) => [
      { text: (index + 1).toString(), alignment: "center", style: "tableRow", margin: [0, 3, 0, 3] },
      { text: item.itemName || "Item", bold: true, style: "tableRow", margin: [0, 3, 0, 3] },
      { text: item.description || "", style: "tableRow", margin: [0, 3, 0, 3], fontSize: 9, color: "#374151" },
      { text: String(item.sizePerUnit ?? ""), alignment: "center", style: "tableRow", margin: [0, 3, 0, 3] },
      { text: String(item.noOfUnits ?? ""), alignment: "center", style: "tableRow", margin: [0, 3, 0, 3] },
      { text: item.unit || "kg", alignment: "center", style: "tableRow", margin: [0, 3, 0, 3] },
      { text: String(item.quantity ?? ""), alignment: "center", bold: true, style: "tableRow", margin: [0, 3, 0, 3] },
    ]),
  ];

  return {
    pageSize: "A4",
    pageMargins: [40, 120, 40, 80],
    header: {
      margin: [40, 20, 40, 0],
      stack: [
        {
          table: {
            widths: ["auto", "auto"],
            body: [
              [
                logoBase64 ? { image: logoBase64, width: 190, height: 80, margin: [0, 0, 10, 0] } : {},
                {
                  stack: [
                    { text: "SwiftShell1960", style: "companyName" },
                    { text: "(Manufacturers of Food Products)", style: "subHeader" },
                    { text: "Hubli", style: "companyAddress" },
                    { columns: [{ text: "GST: 29AACCP6968P1ZD", style: "companyMeta" }, { text: "CIN: U01541KA2000PTC026931", style: "companyMeta" }], alignment: "center", columnGap: 6 },
                    { text: "Email: mails@SwiftShell1960.com | Web: www.SwiftShell1960.com", style: "companyMeta" },
                    { text: "Ph: 9901107771", style: "companyMeta" },
                  ],
                  alignment: "",
                  margin: [0, 0, 0, 0],
                },
              ],
            ],
          },
          layout: "noBorders",
          alignment: "center",
          margin: [0, 0, 0, 10],
        },
        { canvas: [{ type: "line", x1: 0, y1: 0, x2: 515, y2: 0, lineWidth: 2, lineColor: "#B91C1C" }] },
      ],
    },
    content: [
      { table: { widths: ["*"], body: [[{ text: "PURCHASE ORDER", style: "poTitle", fillColor: "#FEE2E2", border: [false, false, false, false] }]] }, margin: [0, 0, 0, 20] },
      ({
        columns: [
          { width: "55%", stack: [{ text: "SUPPLIER DETAILS", style: "sectionHeader" }, { text: [{ text: supplier.name + "\n", bold: true, fontSize: 11, color: "#1F2937" }, (supplier.address || "") + "\n", `GSTIN: ${supplier.gstin || ""}`], style: "infoText", margin: [0, 5, 0, 0] }] },
          { width: "45%", stack: [{ text: "ORDER DETAILS", style: "sectionHeader" }, { table: { widths: [80, "*"], body: [[{ text: "PO Number:", bold: true }, { text: poNumber, bold: true, color: "#B91C1C" }], [{ text: "Date:", bold: true }, dateFormatted], [{ text: "Exp Delivery:", bold: true }, expDateFormatted]] }, layout: "noBorders", style: "infoText", margin: [0, 5, 0, 0] }] },
        ],
        columnGap: 20,
      }),
      { style: "tableExample", margin: [0, 20, 0, 0], table: { headerRows: 1, widths: [25, 90, "*", 50, 50, 40, 50], body: tableBody }, layout: { 
        hLineWidth: () => 0.5, 
        vLineWidth: () => 0.5, 
        hLineColor: () => "#E5E7EB", 
        vLineColor: () => "#E5E7EB", 
        paddingTop: (i) => (i === 0 ? 4 : 3), 
        paddingBottom: (i) => (i === 0 ? 4 : 3), 
        paddingLeft: () => 5, 
        paddingRight: () => 5, 
        fillColor: () => null 
      } },
      { margin: [0, 40, 0, 0], table: { widths: ["*"], body: [[{ stack: [{ text: "SPECIAL INSTRUCTIONS:", bold: true, fontSize: 9, color: "#B91C1C", margin: [0, 0, 0, 5] }, { text: specialInstructions || "" }], fillColor: "#FEF2F2", border: [true, true, true, true], borderColor: ["#FECACA", "#FECACA", "#FECACA", "#FECACA"], margin: [5, 5, 5, 5] }]] }, layout: "noBorders" },
      { text: "Authorized Signatory", style: "signOff", margin: [0, 60, 20, 0], alignment: "right" },
    ],
    footer: (currentPage, pageCount) => ({ columns: [{ text: `Page ${currentPage} of ${pageCount}`, alignment: "right", fontSize: 8, margin: [0, 0, 40, 0], color: "#9CA3AF" }] }),
    styles: {
      companyName: { fontSize: 18, bold: true, alignment: "center", color: "#ce5a1cff", fontFeatures: ["smcp"] },
      subHeader: { fontSize: 9, alignment: "center", italics: true, color: "#4B5563", margin: [0, 2, 0, 2] },
      companyAddress: { fontSize: 9, alignment: "center", color: "#374151" },
      companyMeta: { fontSize: 8, alignment: "center", color: "#4B5563" },
      poTitle: { fontSize: 14, bold: true, alignment: "center", color: "#ce5a1cff", margin: [5, 5, 5, 5], characterSpacing: 2 },
      sectionHeader: { fontSize: 10, bold: true, color: "#6B7280", margin: [0, 0, 0, 5], decoration: "underline", decorationColor: "#E5E7EB" },
      infoText: { fontSize: 10, color: "#374151", lineHeight: 1.3 },
      tableRow: { fontSize: 10, color: "#1F2937", margin: [0, 5, 0, 5] },
      signOff: { bold: true, fontSize: 11, color: "#1F2937" },
    },
  };
}

export default function PurchaseOrder() {
  const { suppliers, setSuppliers, rawMaterials, setRawMaterials, getAuthHeaders, getAuthHeadersWithWorkspace, currentWorkspace, API_URL, createPurchaseOrder } = useStore();

  const [activeTab, setActiveTab] = useState("create"); // "create" | "list" | "pendency"
  const [searchTerm, setSearchTerm] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [purchaseOrders, setPurchaseOrders] = useState([]);
  const [poNumber, setPoNumber] = useState(() => {
    const y1 = new Date().getFullYear().toString().slice(-2);
    const y2 = (new Date().getFullYear() + 1).toString().slice(-2);
    return `PN 001/${y1}/${y2}`;
  });
  const [poDate, setPoDate] = useState(new Date().toISOString().split("T")[0]);
  const [expectedDeliveryDate, setExpectedDeliveryDate] = useState("");
  const [selectedSupplier, setSelectedSupplier] = useState("");
  const [specialInstructions, setSpecialInstructions] = useState("1) Please Mention PO Number in Tax Invoice");
  const [items, setItems] = useState([{ id: Date.now(), rmId: "", description: "", sizePerUnit: "", noOfUnits: "", unit: "kg", conversionToKg: 1, availableUnits: [] }]);
  const [submitting, setSubmitting] = useState(false);
  const [alertInfo, setAlertInfo] = useState({ open: false, type: "info", title: "", message: "" });
  const [expandedPoIds, setExpandedPoIds] = useState(new Set());
  const [poInwardSummaries, setPoInwardSummaries] = useState({}); // poId -> { items: [...] }
  
  // Low stock filter toggle
  const [showLowStockOnly, setShowLowStockOnly] = useState(false);
  
  // Supplier mapped items
  const [supplierMappedItems, setSupplierMappedItems] = useState([]);


  const fetchSuppliers = async () => {
    if (!currentWorkspace) return;
    try {
      const res = await fetch(`${API_URL}/suppliers`, { headers: getAuthHeadersWithWorkspace() });
      if (res.ok) setSuppliers(await res.json());
    } catch (e) {
      console.error(e);
    }
  };
  const fetchRawMaterials = async () => {
    try {
      const res = await fetch(`${API_URL}/raw-materials`, { headers: getAuthHeadersWithWorkspace() });
      if (res.ok) setRawMaterials(await res.json());
    } catch (e) {
      console.error(e);
    }
  };
  const fetchPurchaseOrders = async () => {
    if (!currentWorkspace) return;
    try {
      const res = await fetch(`${API_URL}/purchase-orders`, { headers: getAuthHeadersWithWorkspace() });
      if (res.ok) setPurchaseOrders(await res.json());
    } catch (e) {
      console.error(e);
    }
  };
  
  // Fetch supplier mapped items
  const fetchSupplierItems = async (supplierId) => {
    if (!supplierId) {
      setSupplierMappedItems([]);
      return;
    }
    try {
      const res = await fetch(`${API_URL}/suppliers/${supplierId}/items`, { headers: getAuthHeadersWithWorkspace() });
      if (res.ok) {
        const data = await res.json();
        setSupplierMappedItems(data);
      } else {
        setSupplierMappedItems([]);
      }
    } catch (e) {
      console.error(e);
      setSupplierMappedItems([]);
    }
  };

  const togglePoExpand = async (poId) => {
    setExpandedPoIds((prev) => {
      const next = new Set(prev);
      if (next.has(poId)) next.delete(poId);
      else next.add(poId);
      return next;
    });
    if (!poInwardSummaries[poId]) {
      try {
        const res = await fetch(`${API_URL}/purchase-orders/${poId}/inward-summary`, { headers: getAuthHeadersWithWorkspace() });
        if (res.ok) {
          const summary = await res.json();
          setPoInwardSummaries((s) => ({ ...s, [poId]: summary }));
        }
      } catch (e) {
        console.error(e);
      }
    }
  };

  const fetchNextPoNumber = async () => {
    try {
      const res = await fetch(`${API_URL}/purchase-orders/next-number`, { headers: getAuthHeadersWithWorkspace() });
      if (res.ok) {
        const data = await res.json();
        if (data.nextNumber) setPoNumber(data.nextNumber);
      }
    } catch (e) {
      console.error(e);
      const y1 = new Date().getFullYear().toString().slice(-2);
      const y2 = (new Date().getFullYear() + 1).toString().slice(-2);
      setPoNumber(`PN 001/${y1}/${y2}`);
    }
  };

  const fetchLatestInstructions = async () => {
      try {
          const res = await fetch(`${API_URL}/purchase-orders?limit=1`, { headers: getAuthHeadersWithWorkspace() });
          if(res.ok) {
              const data = await res.json();
              if(data && data.length > 0 && data[0].specialInstructions) {
                  setSpecialInstructions(data[0].specialInstructions);
              }
          }
      } catch (err) {
          console.error("Failed to fetch latest instructions:", err);
      }
  };

  useEffect(() => {
    if (currentWorkspace) {
      fetchSuppliers();
      fetchRawMaterials();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentWorkspace]);
  useEffect(() => {
    if (activeTab === "list" || activeTab === "pendency") {
      fetchPurchaseOrders();
    }
  }, [activeTab]);
  
  // Fetch inward summaries for all POs when they are loaded
  useEffect(() => {
    if ((activeTab === "list" || activeTab === "pendency") && purchaseOrders.length > 0) {
      purchaseOrders.forEach(async (po) => {
        if (!poInwardSummaries[po._id]) {
          try {
            const res = await fetch(`${API_URL}/purchase-orders/${po._id}/inward-summary`, { headers: getAuthHeadersWithWorkspace() });
            if (res.ok) {
              const summary = await res.json();
              setPoInwardSummaries((s) => ({ ...s, [po._id]: summary }));
            }
          } catch (e) {
            console.error(e);
          }
        }
      });
    }
  }, [activeTab, purchaseOrders]);
  
  useEffect(() => {
    if (activeTab === "create") {
        fetchNextPoNumber();
        fetchLatestInstructions();
    }
  }, [activeTab]);
  
  // Fetch supplier items when supplier changes
  useEffect(() => {
    fetchSupplierItems(selectedSupplier);
    // Reset items when supplier changes
    setItems([{ id: Date.now(), rmId: "", description: "", sizePerUnit: "", noOfUnits: "", unit: "kg", conversionToKg: 1, availableUnits: [] }]);
  }, [selectedSupplier]);

  const handleAddItem = () => {
    setItems([...items, { id: Date.now(), rmId: "", description: "", sizePerUnit: "", noOfUnits: "", unit: "kg", conversionToKg: 1, availableUnits: [] }]);
  };
  const handleRemoveItem = (index) => {
    if (items.length > 1) setItems(items.filter((_, i) => i !== index));
  };


  // --- LIST & PENDENCY FILTERING LOGIC ---
  let allPoItems = [];
  let poItemIndex = 0;

  if (activeTab === "list" || activeTab === "pendency") {
      purchaseOrders.forEach((po) => {
        const summary = poInwardSummaries[po._id];
        
        // Use summary if available, otherwise use po.items
        const itemsToShow = summary?.items || (po.items || []).map((it) => ({
          rawMaterial: it.rawMaterial,
          rawMaterialId: (it.rawMaterial && it.rawMaterial._id) ? it.rawMaterial._id : it.rawMaterial,
          orderedQty: it.quantity,
          inwardedQty: 0,
          remainingQty: it.quantity,
          unit: it.unit || "kg",
        }));
        
           itemsToShow.forEach((it, idx) => {
            const poStatus = po.status === "complete" ? "Complete" : 
                             po.status === "partially_inwarded" ? "Partially Inwarded" : 
                             po.status === "cancelled" ? "Cancelled" :
                             po.status === "closed" ? "Closed" : "Pending";
            allPoItems.push({
             ...it,
             po: po,
             poIndex: poItemIndex++,
             itemName: it.rawMaterial?.name ?? (po.items?.[idx]?.rawMaterial?.name || "Item"),
             poStatusLabel: poStatus,
             statusReason: po.reason || "-", // Mapping the reason
             supplierName: po.supplierSnapshot?.name || po.supplier?.name || "-",
           });
        });
      });
  }

  const filteredPoItems = allPoItems.filter(item => {
    // Date Filter
    let matchesDate = true;
    if (startDate || endDate) {
       const itemDate = new Date(item.po?.poDate).setHours(0, 0, 0, 0); 
       if (startDate) {
          matchesDate = matchesDate && itemDate >= new Date(startDate).setHours(0, 0, 0, 0);
       }
       if (endDate) {
          matchesDate = matchesDate && itemDate <= new Date(endDate).setHours(0, 0, 0, 0);
       }
    }

    // Search Filter
    const term = searchTerm.toLowerCase();
    const matchesSearch = !term || (
        (item.itemName && item.itemName.toLowerCase().includes(term)) ||
        (item.po?.poNumber && item.po.poNumber.toLowerCase().includes(term)) ||
        (item.po?.supplierSnapshot?.name && item.po.supplierSnapshot.name.toLowerCase().includes(term)) ||
        (item.po?.status && item.po.status.toLowerCase().includes(term))
    );

    // Pendency Filter
    if (activeTab === "pendency") {
      const remaining = item.remainingQty !== undefined && item.remainingQty !== null && item.remainingQty !== "-" 
        ? Number(item.remainingQty) 
        : Number(item.orderedQty || 0);
      
      return matchesSearch && matchesDate && remaining > 0;
    }

    return matchesSearch && matchesDate;
  });

  const downloadPoCsv = () => {
    const headers = ["PO Number", "Date", "Exp. Delivery", "Supplier", "Item Name", "Quantity", "Unit", "Status"];
    const data = filteredPoItems.map(item => [
        item.po?.poNumber || "-",
        formatDateTime(item.po?.poDate),
        item.po?.expectedDeliveryDate ? formatDateTime(item.po.expectedDeliveryDate).split(',')[0] : "-",
        item.po?.supplierSnapshot?.name || "-",
        item.itemName || "-",
        item.orderedQty || 0,
        item.unit || "kg",
        item.po?.status || "-"
    ]);
    
    const csvContent = [headers.join(","), ...data.map(row => row.map(cell => `"${cell || ''}"`).join(","))].join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const link = document.createElement("a");
    const url = URL.createObjectURL(blob);
    link.setAttribute("href", url);
    link.setAttribute("download", `PO_Report_${new Date().toISOString().split('T')[0]}.csv`);
    link.style.visibility = "hidden";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleItemChange = (index, field, value) => {
    const newItems = [...items];
    newItems[index][field] = value;
    if (field === "rmId") {
      const rm = rawMaterials?.find((r) => r._id === value);
      if (rm) {
        // Get all available units from RM Master
        const availableUnits = rm.purchaseUoms || [];
        newItems[index].availableUnits = availableUnits;
        
        // Set first available unit as default
        if (availableUnits.length > 0) {
          newItems[index].unit = availableUnits[0].unit;
          newItems[index].conversionToKg = availableUnits[0].conversionToKg || 1;
        } else {
          newItems[index].unit = rm.issuanceUom || "kg";
          newItems[index].conversionToKg = 1;
        }
        newItems[index].description = rm.name || "";
      }
    } else if (field === "unit") {
      // When unit changes, update conversion factor
      const availableUnits = newItems[index].availableUnits || [];
      const selectedUnitData = availableUnits.find(u => u.unit === value);
      if (selectedUnitData) {
        newItems[index].conversionToKg = selectedUnitData.conversionToKg || 1;
      }
    }
    setItems(newItems);
  };

  // Calculate raw quantity (in original unit)
  const calculateQuantity = (item) => {
    const size = Number(item.sizePerUnit) || 0;
    const units = Number(item.noOfUnits) || 0;
    return size * units;
  };
  
  // Convert quantity to base unit (kg for gram, ltr for ml)
  const convertToBaseUnit = (quantity, unit) => {
    const unitLower = (unit || 'kg').toLowerCase();
    switch (unitLower) {
      case 'gram':
      case 'g':
        return { value: quantity / 1000, unit: 'kg' };
      case 'ml':
        return { value: quantity / 1000, unit: 'ltr' };
      case 'kg':
        return { value: quantity, unit: 'kg' };
      case 'ltr':
        return { value: quantity, unit: 'ltr' };
      case 'pcs':
      default:
        return { value: quantity, unit: unit || 'pcs' };
    }
  };
  
  // Get base unit for display
  const getBaseUnit = (unit) => {
    const unitLower = (unit || 'kg').toLowerCase();
    if (unitLower === 'gram' || unitLower === 'g' || unitLower === 'kg') return 'kg';
    if (unitLower === 'ml' || unitLower === 'ltr') return 'ltr';
    return unit || 'pcs';
  };

  const handleSubmit = async () => {
    if (!selectedSupplier) {
      setAlertInfo({ open: true, type: "error", title: "Validation", message: "Please select a supplier." });
      return;
    }
    if (items.some((i) => !i.description?.trim() || !i.sizePerUnit || !i.noOfUnits)) {
      setAlertInfo({ open: true, type: "error", title: "Validation", message: "Ensure all items have description, size per unit and number of units." });
      return;
    }
    setSubmitting(true);
    try {
      const payload = {
        poNumber,
        poDate,
        expectedDeliveryDate,
        supplierId: selectedSupplier,
        items: items.map((i) => ({ 
          rmId: i.rmId, 
          rawMaterial: i.rmId, 
          description: i.description, 
          quantity: calculateQuantity(i),
          unit: i.unit,
          sizePerUnit: Number(i.sizePerUnit) || 1,
          noOfUnits: Number(i.noOfUnits) || 1,
        })),
        specialInstructions,
      };
      const result = await createPurchaseOrder(payload);
      if (result?.success === false) {
        setAlertInfo({ open: true, type: "error", title: "Error", message: result.message || "Failed to create PO." });
        return;
      }
      if (result?._id) {
        // Generate PDF automatically
        const supplier = getSupplierForForm();
        if (supplier) {
            await downloadPdf(supplier, poNumber, poDate, expectedDeliveryDate, itemsForPdfFromForm(), specialInstructions);
        }

        setAlertInfo({ open: true, type: "success", title: "Success", message: "Purchase order submitted successfully. PDF generated." });
        setActiveTab("list");
        fetchPurchaseOrders();
        fetchNextPoNumber();
        // Reset form
        setSelectedSupplier("");
        setExpectedDeliveryDate("");
        setItems([{ id: Date.now(), rmId: "", description: "", sizePerUnit: "", noOfUnits: "", unit: "kg", conversionToKg: 1, availableUnits: [] }]);
      }
    } catch (e) {
      setAlertInfo({ open: true, type: "error", title: "Error", message: "Network error." });
    } finally {
      setSubmitting(false);
    }
  };

  const getSupplierForForm = () => {
    if (!selectedSupplier) return null;
    return suppliers?.find((s) => s._id === selectedSupplier) || null;
  };

  const itemsForPdfFromForm = () =>
    items.map((i) => ({
      itemName: rawMaterials?.find((r) => r._id === i.rmId)?.name || "Item",
      description: i.description,
      sizePerUnit: i.sizePerUnit || 0,
      noOfUnits: i.noOfUnits || 0,
      quantity: calculateQuantity(i).toFixed(2),
      unit: i.unit,
    }));
  const itemsForPdfFromSavedPo = (po) =>
    (po.items || []).map((i) => ({
      itemName: i.rawMaterial?.name || "Item",
      description: i.description,
      sizePerUnit: i.sizePerUnit || 0,
      noOfUnits: i.noOfUnits || 0,
      quantity: i.quantity,
      unit: i.unit,
    }));

  const downloadPdf = async (supplierOrSnapshot, poNum, poDateStr, expectedDeliveryDate, itemsForPdf, instructions) => {
    try {
      let logoBase64 = null;
      try {
        logoBase64 = await getBase64ImageFromUrl(Logo);
      } catch (e) {}
      const docDef = buildPdfDocDefinition(supplierOrSnapshot, poNum, poDateStr, expectedDeliveryDate, itemsForPdf, instructions, logoBase64);
      const filename = `PO_${(poNum || "").replace(/\//g, "-")}.pdf`;
      pdfMake.createPdf(docDef).download(filename);
    } catch (err) {
      console.error(err);
      setAlertInfo({ open: true, type: "error", title: "PDF Error", message: "Failed to generate PDF." });
    }
  };



  const handleDownloadPdfForPo = async (po) => {
    const supplierOrSnapshot = po.supplierSnapshot ? { supplierSnapshot: po.supplierSnapshot } : po.supplier;
    const poDateStr = po.poDate ? (typeof po.poDate === "string" ? po.poDate : new Date(po.poDate).toISOString().split("T")[0]) : "";
    const expDateStr = po.expectedDeliveryDate ? (typeof po.expectedDeliveryDate === "string" ? po.expectedDeliveryDate : new Date(po.expectedDeliveryDate).toISOString().split("T")[0]) : "";
    await downloadPdf(supplierOrSnapshot, po.poNumber, poDateStr, expDateStr, itemsForPdfFromSavedPo(po), po.specialInstructions);
  };

   // Helper to format created at
  const formatDateTime = (dateStr) => {
    if (!dateStr) return "-";
    return new Date(dateStr).toLocaleString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  return (
    <div className="text-gray-900 bg-gray-50">
      <AlertModal isOpen={alertInfo.open} type={alertInfo.type} title={alertInfo.title} message={alertInfo.message} onClose={() => setAlertInfo((p) => ({ ...p, open: false }))} />

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-3">
        <div>
          <h1 className="text-lg font-semibold text-gray-900">Purchase Order</h1>
          <p className="text-gray-600 text-xs">Create and manage purchase orders</p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-0 sm:gap-2 mb-0 border-b border-slate-200 overflow-x-auto custom-scrollbar no-scrollbar">
        <button
          onClick={() => setActiveTab("create")}
          className={`px-2 sm:px-4 py-1 sm:text-sm text-xs whitespace-nowrap font-semibold rounded-t-lg transition-colors flex items-center gap-2 shrink-0 ${activeTab === "create" ? "bg-brand-red text-white shadow" : "bg-slate-100 text-slate-600 hover:bg-slate-200"}`}
        >
          <FileText className="w-4 h-4" /> Create PO
        </button>
        <button
          onClick={() => setActiveTab("list")}
          className={`px-2 sm:px-4 py-1 sm:text-sm text-xs whitespace-nowrap font-semibold rounded-t-lg transition-colors flex items-center gap-2 shrink-0 ${activeTab === "list" ? "bg-brand-red text-white shadow" : "bg-slate-100 text-slate-600 hover:bg-slate-200"}`}
        >
          <List className="w-4 h-4" /> All Purchase Orders
        </button>
        <button
          onClick={() => setActiveTab("pendency")}
          className={`px-2 sm:px-4 py-1 sm:text-sm text-xs whitespace-nowrap font-semibold rounded-t-lg transition-colors flex items-center gap-2 shrink-0 ${activeTab === "pendency" ? "bg-brand-red text-white shadow" : "bg-slate-100 text-slate-600 hover:bg-slate-200"}`}
        >
          <Clock className="w-4 h-4" /> PO Pendency
        </button>
      </div>

      {activeTab === "create" && (
        <div className="flex flex-col lg:flex-row gap-6 items-start lg:h-[calc(100vh-180px)] w-full">
          {/* Left Panel: PO Metadata & Supplier */}
          <div className="w-full lg:w-[320px] shrink-0 flex flex-col gap-4 h-full overflow-y-auto pr-1 custom-scrollbar">
            
            {/* PO Info Card */}
            <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
              <div className="bg-slate-50/50 px-4 py-3 border-b border-slate-100">
                <h3 className="font-semibold text-slate-800 text-sm flex items-center gap-2">
                  <FileText className="w-4 h-4 text-brand-red" /> 
                  PO Details
              </h3>
              </div>
              <div className="p-4 space-y-4">
                <div>
                  <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1">PO Number</label>
                  <div className="text-xs font-bold text-slate-700 bg-slate-50 px-3 py-1 rounded-lg border border-slate-200">
                    {poNumber}
                  </div>
                </div>
                
                <div className="grid grid-cols-2 gap-3">
                    <div>
                        <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1">Date</label>
                        <input 
                            type="date" 
                            value={poDate} 
                            onChange={(e) => setPoDate(e.target.value)} 
                            className="w-full px-3 py-1 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-brand-red focus:ring-1 focus:ring-brand-red transition-all text-slate-700"
                        />
                    </div>
                     <div>
                        <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1">Exp. Delivery</label>
                        <input 
                            type="date" 
                            value={expectedDeliveryDate} 
                            onChange={(e) => setExpectedDeliveryDate(e.target.value)} 
                            className="w-full px-3 py-1 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-brand-red focus:ring-1 focus:ring-brand-red transition-all text-slate-700"
                        />
                    </div>
                </div>
                <hr className="border-slate-100" />

                <div>
                  <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-2">Supplier <span className="text-red-500">*</span></label>
                  <div className="relative">
                    <select 
                        value={selectedSupplier} 
                        onChange={(e) => setSelectedSupplier(e.target.value)} 
                        className="w-full pl-3 pr-8 py-1 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-brand-red focus:ring-1 focus:ring-brand-red transition-all text-slate-700 appearance-none"
                    >
                      <option value="">Select Supplier...</option>
                      {(suppliers || []).map((s) => (
                        <option key={s._id} value={s._id}>{s.name}</option>
                      ))}
                    </select>
                    <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
                  </div>
                  
                  {selectedSupplier && getSupplierForForm() && (
                    <div className="mt-3 p-3 bg-blue-50/50 rounded-lg border border-blue-100">
                        <div className="flex items-start gap-2">
                             <div className="mt-0.5 w-1.5 h-1.5 rounded-full bg-blue-500 shrink-0" />
                             <div>
                                <div className="text-xs font-bold text-slate-700 leading-tight mb-0.5">{getSupplierForForm().name}</div>
                                <div className="text-[11px] text-slate-500 leading-snug">{getSupplierForForm().address || "No Address"}</div>
                                <div className="text-[10px] text-slate-400 mt-1">GST: {getSupplierForForm().gstin || "N/A"}</div>
                             </div>
                        </div>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Notes Card */}
            <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden flex-1 flex flex-col">
               <div className="bg-slate-50/50 px-4 py-2 border-b border-slate-100">
                <h3 className="font-semibold text-slate-700 text-xs">Notes / Instructions</h3>
              </div>
              <textarea 
                value={specialInstructions} 
                onChange={(e) => setSpecialInstructions(e.target.value)} 
                className="w-full h-full p-3 text-sm text-slate-600 focus:outline-none resize-none bg-slate-50/30 focus:bg-white transition-colors"
                placeholder="Add special instructions here..."
              />
            </div>
          </div>

          {/* Right Panel: Items Table */}
<div className="flex-1 w-full h-full bg-white rounded-xl shadow-sm border border-slate-200 flex flex-col overflow-hidden">             {/* Table Header / Toolbar */}
             <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between bg-white shrink-0">
                 <div className="flex items-center gap-4">
                    <h3 className="font-bold text-slate-800 text-sm">Order Items</h3>
                    <label className="flex items-center gap-2 cursor-pointer bg-slate-100 hover:bg-slate-200 px-2 py-1 rounded-full transition-colors select-none">
                        <input
                            type="checkbox"
                            checked={showLowStockOnly}
                            onChange={(e) => setShowLowStockOnly(e.target.checked)}
                            className="w-3.5 h-3.5 text-brand-red rounded focus:ring-0 cursor-pointer accent-brand-red"
                        />
                        <span className="text-[10px] font-semibold text-slate-600 uppercase tracking-tight">Show Low Stock Only</span>
                    </label>
                 </div>
                 
                 <div className="flex items-center gap-2">
                     {/* <div className="text-xs text-slate-500 font-medium mr-2">
                        Total Items: <span className="text-slate-900 font-bold">{items.length}</span>
                     </div> */}
                     <button 
                        onClick={handleAddItem} 
                        className="flex items-center gap-1.5 text-xs font-bold text-white bg-brand-red hover:bg-red-700 px-3 py-1.5 rounded-lg transition-colors"
                     >
                        <Plus className="w-3.5 h-3.5" /> Add Row
                    </button>
                 </div>
             </div>
             {/* Table Content */}
            <div className="flex-1 overflow-x-auto overflow-y-auto custom-scrollbar relative">
                 <table className="min-w-full text-left border-collapse">
                     <thead className="sticky top-0 z-10 shadow-sm">
                         <tr>
                             <th className="bg-gray-200 py-2.5 px-3 text-[11px] font-bold text-slate-500 whitespace-nowrap tracking-wider w-10 text-center border-b border-r border-slate-100">#</th>
                             <th className="bg-gray-200 py-2.5 px-3 text-[11px] font-bold text-slate-500 whitespace-nowrap tracking-wider w-10 text-center border-b border-r border-slate-100"></th>
                             <th className="bg-gray-200 py-2.5 px-3 text-[11px] font-bold text-slate-500 whitespace-nowrap tracking-wider min-w-[180px] border-b border-r border-slate-100">Item Details</th>
                             <th className="bg-gray-200 py-2.5 px-3 text-[11px] font-bold text-slate-500 whitespace-nowrap tracking-wider min-w-[120px] border-b border-r border-slate-100">Description</th>
                             <th className="bg-gray-200 py-2.5 px-3 text-[11px] font-bold text-slate-500 whitespace-nowrap tracking-wider w-24 text-center border-b border-r border-slate-100">Size / Unit</th>
                             <th className="bg-gray-200 py-2.5 px-3 text-[11px] font-bold text-slate-500 whitespace-nowrap tracking-wider w-20 text-center border-b border-r border-slate-100">Units</th>
                             <th className="bg-gray-200 py-2.5 px-3 text-[11px] font-bold text-slate-500 whitespace-nowrap tracking-wider w-24 text-right border-b border-slate-100">Total Qty</th>
                         </tr>
                     </thead>
                     <tbody className="divide-y divide-slate-100">
                        {items.map((item, index) => {
                             // Filter logic (reused from before)
                             const getAvailableItems = () => {
                                let availableItems = rawMaterials || [];
                                if (showLowStockOnly) {
                                    availableItems = availableItems.filter((rm) => {
                                        const stock = rm.stock || {};
                                        const inHand = (stock.opening || 0) + (stock.inward || 0) - (stock.issued || 0) - Math.abs(stock.allocated || 0) - (stock.damaged || 0);
                                        if (inHand <= 0) return true;
                                        if ((stock.minLevel || 0) > 0 && inHand < (stock.minLevel || 0)) return true;
                                        if ((stock.reOrderLevel || 0) > 0 && inHand < (stock.reOrderLevel || 0)) return true;
                                        if ((stock.allocated || 0) > 0 && inHand < Math.abs(stock.allocated || 0)) return true;
                                        return false;
                                    });
                                }
                                return availableItems;
                             };
                             const availableItems = getAvailableItems();
                             const calculatedQty = calculateQuantity(item);
                             const isValid = item.rmId && item.sizePerUnit > 0 && item.noOfUnits > 0;

                             return (
                                 <tr key={item.id} className="group hover:bg-slate-50/50 transition-colors">
                                     <td className="py-2 px-2 text-center text-xs text-slate-400 border-r border-slate-100">
                                         {(index + 1).toString().padStart(2, '0')}
                                     </td>
                                     <td className="py-2 px-2 text-center border-r border-slate-100">
                                         <button 
                                            onClick={() => handleRemoveItem(index)} 
                                            disabled={items.length === 1}
                                            className="text-slate-300 hover:text-red-500 disabled:opacity-30 transition-colors"
                                         >
                                             <Trash2 className="w-3.5 h-3.5" />
                                         </button>
                                     </td>
                                     <td className="py-2 px-3 border-r border-slate-100">
                                         <select 
                                            value={item.rmId} 
                                            onChange={(e) => handleItemChange(index, "rmId", e.target.value)} 
                                            className="w-full text-xs px-2 py-1.5 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-brand-red focus:ring-1 focus:ring-brand-red transition-all truncate"
                                            style={{ fontWeight: item.rmId ? 600 : 400, color: item.rmId ? '#1f2937' : '#9ca3af' }}
                                         >
                                             <option value="">Select Item</option>
                                             {availableItems.map((rm) => (
                                                 <option key={rm._id} value={rm._id}>{rm.name}</option>
                                             ))}
                                         </select>
                                         {!item.rmId && !showLowStockOnly && availableItems.length === 0 && (
                                            <div className="text-[9px] text-red-500 mt-0.5 px-2">No items found</div>
                                         )}
                                     </td>
                                     <td className="py-2 px-3 border-r border-slate-100">
                                          <input 
                                            type="text" 
                                            value={item.description} 
                                            onChange={(e) => handleItemChange(index, "description", e.target.value)} 
                                            placeholder="Item description" 
                                            className="w-full text-xs px-2 py-1.5 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-brand-red focus:ring-1 focus:ring-brand-red transition-all placeholder:text-slate-400" 
                                          />
                                     </td>
                                     <td className="py-2 px-3 border-r border-slate-100">
                                         <div className="flex items-center gap-1">
                                             <input 
                                                type="number" 
                                                value={item.sizePerUnit} 
                                                onChange={(e) => handleItemChange(index, "sizePerUnit", e.target.value)} 
                                                placeholder="Size" 
                                                min="0"
                                                className="w-16 text-right text-xs px-1 py-1.5 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-brand-red focus:ring-1 focus:ring-brand-red transition-all"
                                             />
                                             <span className="text-xs text-slate-400">/</span>
                                             <span className="text-[10px] font-bold text-slate-600 bg-slate-100 px-1 py-0.5 rounded uppercase">{item.unit || 'kg'}</span>
                                         </div>
                                     </td>
                                     <td className="py-2 px-3 border-r border-slate-100">
                                         <input 
                                            type="number" 
                                            value={item.noOfUnits} 
                                            onChange={(e) => handleItemChange(index, "noOfUnits", e.target.value)} 
                                            placeholder="Qty" 
                                            min="0"
                                            className="w-full text-center text-xs px-1 py-1.5 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-brand-red focus:ring-1 focus:ring-brand-red transition-all font-bold text-slate-700"
                                         />
                                     </td>
                                     <td className="py-2 px-3 text-right">
                                         <div className="text-xs font-bold text-brand-red">
                                             {isValid ? (
                                                 <span>
                                                     {calculatedQty.toFixed(2)} <span className="text-[9px] text-slate-400 font-normal uppercase">{item.unit}</span>
                                                 </span>
                                             ) : (
                                                 <span className="text-slate-300">-</span>
                                             )}
                                         </div>
                                     </td>
                                 </tr>
                             );
                        })}
                         <tr>
                             <td colSpan="7" className="p-2">
                                <button 
                                    onClick={handleAddItem}
                                    className="w-full py-2 border border-dashed border-slate-300 rounded-lg text-slate-500 hover:text-brand-red hover:border-brand-red hover:bg-red-50 transition-all text-xs font-medium flex items-center justify-center gap-2"
                                >
                                    <Plus className="w-3.5 h-3.5" /> Add Another Item
                                </button>
                             </td>
                         </tr>
                     </tbody>
                 </table>
             </div>
             
             {/* Footer Actions */}
             <div className="p-4 border-t border-slate-100 bg-slate-50 flex items-center justify-between shrink-0">
                 {!selectedSupplier ? (
                     <div className="text-xs font-semibold text-amber-600 flex items-center gap-1.5">
                         <div className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse" />
                         Please select a supplier to proceed
                     </div>
                 ) : (
                    <div className="text-xs text-slate-500">
                        Ready to create purchase order for <span className="font-bold text-slate-800">{getSupplierForForm()?.name}</span>
                    </div>
                 )}
                 
                 <div className="flex items-center gap-3">
                     <button
                        onClick={handleSubmit} 
                        disabled={submitting || !selectedSupplier || items.length === 0}
                        className={`
                            px-4 py-1 rounded-lg text-sm font-bold shadow-lg transition-all flex items-center gap-2
                            ${submitting || !selectedSupplier || items.length === 0 
                                ? 'bg-slate-300 text-slate-500 cursor-not-allowed shadow-none' 
                                : 'bg-brand-red text-white hover:bg-red-700 hover:shadow-red-200 hover:-translate-y-0.5'
                            }
                        `}
                     >
                         {submitting ? (
                             <>
                                 <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                                 Processing...
                             </>
                         ) : (
                             <>
                                <Save className="w-4 h-4" /> Create PO
                             </>
                         )}
                     </button>
                 </div>
             </div>
          </div>
        </div>
      )}

      {(activeTab === "list" || activeTab === "pendency") && (
        <div className="bg-white rounded-xl shadow border border-slate-100 overflow-hidden">
          <div className="p-1 border-b border-slate-100 bg-gray-100 flex flex-col md:flex-row gap-2 sm:gap-4 justify-between">
            <div>
              <h3 className="font-bold text-slate-800">{activeTab === "pendency" ? "PO Pendency" : "All Purchase Orders"}</h3>
              <p className="text-xs text-slate-500 mt-0">{activeTab === "pendency" ? "Track pending items." : "View organized by items with PO details."}</p>
            </div>
             {/* Search Bar */}
              <div className="flex items-center gap-2 w-full md:w-auto">
              <div className="relative w-full md:w-80 group">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 group-focus-within:text-brand-red transition-colors" />
                <input
                  type="text"
                  placeholder="Search Item, PO, Supplier, Status..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full pl-10 pr-4 py-1 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-brand-red focus:ring-1 focus:ring-brand-red transition-all placeholder:text-slate-400"
                />
              </div>
              <button
                onClick={() => {
                  setSearchTerm('');
                  setStartDate('');
                  setEndDate('');
                }}
                disabled={!searchTerm && !startDate && !endDate}
                className={`px-3 py-1 text-sm font-semibold rounded-lg border transition-colors flex items-center justify-center ${
                  searchTerm || startDate || endDate
                    ? "text-slate-500 hover:text-slate-700 bg-slate-200 hover:bg-slate-200 border-slate-200 cursor-pointer" 
                    : "text-slate-800 bg-slate-300 border-slate-100 cursor-not-allowed"
                }`}
              >
                Reset
              </button>
            </div>
          </div>
          <div className="p-1 border-b border-slate-100 bg-white flex flex-col lg:flex-row items-center justify-between gap-3">
               <div className="w-full lg:w-auto">
                  <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                     <div className="flex items-center gap-1.5 flex-1 sm:flex-none min-w-0">
                        <span className="text-[10px] font-semibold text-slate-600 shrink-0">From:</span>
                        <input 
                           type="date"
                           value={startDate}
                           onChange={(e) => setStartDate(e.target.value)}
                           className="flex-1 sm:flex-none min-w-0 px-2 py-1 text-xs font-semibold bg-white border border-slate-200 rounded-lg shadow-sm focus:outline-none focus:border-brand-red focus:ring-1 focus:ring-brand-red transition-all text-slate-900 cursor-pointer [&::-webkit-calendar-picker-indicator]:cursor-pointer"
                        />
                     </div>
                     <span className="hidden sm:block text-slate-300 font-medium">-</span>
                     <div className="flex items-center gap-1.5 flex-1 sm:flex-none min-w-0">
                        <span className="text-[10px] font-semibold text-slate-600 shrink-0">To:</span>
                        <input 
                           type="date"
                           value={endDate}
                           onChange={(e) => setEndDate(e.target.value)}
                           className="flex-1 sm:flex-none min-w-0 px-2 py-1 text-xs font-semibold bg-white border border-slate-200 rounded-lg shadow-sm focus:outline-none focus:border-brand-red focus:ring-1 focus:ring-brand-red transition-all text-slate-900 cursor-pointer [&::-webkit-calendar-picker-indicator]:cursor-pointer"
                        />
                     </div>
                  </div>
               </div>
               <button onClick={downloadPoCsv} className="inline-flex items-center justify-center w-full lg:w-auto gap-2 px-4 py-1.5 bg-green-600 text-white text-sm font-bold rounded-lg hover:bg-green-700 transition-all shadow-md active:scale-95 shrink-0 tracking-tight">
                  <FileDown className="w-4 h-4" />
                  Export CSV
               </button>
            </div>
          <div className="overflow-x-auto max-h-[calc(100vh-280px)] overflow-y-auto">
            <table className="w-full table-auto text-left border-collapse">
              <thead className="sticky top-0 z-10 bg-gray-200 text-gray-700 text-xs">
                <tr>
                  <th className="px-4 py-2 w-12">#</th>
                  <th className="px-4 py-2 whitespace-nowrap w-[120px]">Date & Time</th>
                  <th className="px-4 py-2 whitespace-nowrap w-[125px]">Exp. Delivery</th>
                  <th className="px-4 py-2 whitespace-nowrap w-[180px]">Item Name</th>
                  <th className="px-4 py-2 whitespace-nowrap w-[140px]">PO Number</th>
                  <th className="px-4 py-2 whitespace-nowrap w-[160px]">Supplier</th>
                  <th className="px-4 py-2 w-24 whitespace-nowrap text-center min-w-[100px]">Ord. Qty</th>
                  <th className="px-4 py-2 w-24 whitespace-nowrap text-center">Inwarded</th>
                  <th className="px-4 py-2 w-24 whitespace-nowrap text-center">Remaining</th>
                  <th className="px-4 py-2 w-28 whitespace-nowrap text-center">Reason</th>
                  <th className="px-4 py-2 w-28 whitespace-nowrap text-center">Status</th>
                  <th className="px-4 py-2 w-24 whitespace-nowrap text-center">Actions</th>
                </tr>
              </thead>
              <tbody>
                {purchaseOrders.length === 0 && (
                  <tr>
                    <td colSpan={10} className="px-4 py-10 text-center text-slate-500">No purchase orders yet. Create one from the Create PO tab.</td>
                  </tr>
                )}
                {filteredPoItems.length === 0 && (searchTerm || activeTab === "pendency" || startDate || endDate) && (
                  <tr>
                    <td colSpan={10} className="px-4 py-10 text-center text-slate-500">
                        {searchTerm || startDate || endDate ? "No results found for your search/filter." : "No pending items found."}
                    </td>
                  </tr>
                )}
                {filteredPoItems.map((item, index) => {
                    const po = item.po;
                    const statusLabel = item.poStatusLabel;
                    const statusClass = po.status === "complete" ? "bg-green-100 text-green-800" : 
                                        po.status === "partially_inwarded" ? "bg-blue-100 text-blue-800" : 
                                        po.status === "cancelled" ? "bg-red-100 text-red-800" :
                                        po.status === "closed" ? "bg-slate-200 text-slate-800" : "bg-amber-100 text-amber-800";
                    
                    return (
                      <tr key={`${po._id}-${index}`} className="hover:bg-slate-50 bg-white border-b border-slate-200">
                        <td className="border-r border-gray-200 px-1 py-1 text-slate-500 text-xs">{(index + 1).toString().padStart(2, "0")}</td>
                        <td className="border-r border-gray-200 whitespace-nowrap px-1 py-1 text-slate-600 text-xs">
                           {formatDateTime(po.poDate)}
                        </td>
                        <td className="border-r border-gray-200 whitespace-nowrap px-1 py-1 text-slate-600 text-xs">
                           {po.expectedDeliveryDate ? formatDateTime(po.expectedDeliveryDate).split(',')[0] : "-"}
                        </td>
                        <td className="border-r border-gray-200 whitespace-nowrap px-1 py-1 text-slate-900 text-xs">{item.itemName}</td>
                        <td className="border-r border-gray-200 whitespace-nowrap px-1 py-1 text-slate-700 text-xs">{po.poNumber}</td>
                        <td className="border-r border-gray-200 whitespace-nowrap px-1 py-1 text-slate-700 text-xs">
                          {item.supplierName}
                        </td>
                        <td className="border-r border-gray-200 px-1 py-1 text-center text-slate-600 text-xs">
                          {item.orderedQty} {item.unit}
                        </td>
                        <td className="border-r border-gray-200 px-1 py-1 text-center text-slate-600 text-xs">
                          {item.inwardedQty !== undefined && item.inwardedQty !== null && item.inwardedQty !== "-" ? `${Number(item.inwardedQty).toFixed(2)} ${item.unit}` : `0.00 ${item.unit}`}
                        </td>
                        <td className="border-r border-gray-200 px-1 py-1 text-center text-green-700 text-xs">
                          {item.remainingQty !== undefined && item.remainingQty !== null && item.remainingQty !== "-" ? `${Number(item.remainingQty).toFixed(2)} ${item.unit}` : `${Number(item.orderedQty || 0).toFixed(2)} ${item.unit}`}
                        </td>
                        <td className="border-r border-gray-200 px-1 py-1 text-center text-slate-500 text-xs max-w-[150px] truncate" title={item.statusReason}>
                          {item.statusReason}
                        </td>
                        <td className="border-r border-gray-200 px-1 py-1 text-center text-xs">
                          <span className={`inline-flex px-2 py-0.5 text-xs font-semibold rounded-full text-[10px] ${statusClass}`}>
                            {statusLabel}
                          </span>
                        </td>
                        <td className="border-r border-gray-200 px-1 py-1 text-center text-xs">
                          <button onClick={() => handleDownloadPdfForPo(po)} className="inline-flex items-center gap-1 px-2 py-1 text-xs font-semibold text-brand-red hover:bg-red-50 rounded-lg transition-colors">
                            <FileDown className="w-3 h-3" /> PDF
                          </button>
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
  );
}