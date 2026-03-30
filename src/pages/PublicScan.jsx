import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useStore } from "../store";
import { CheckCircle, XCircle, Loader2, ArrowLeft, Box, QrCode, Package } from "lucide-react";

export default function PublicScan() {
  const { batchId } = useParams();
  const navigate = useNavigate();
  const { publicIssueBatch, getProductionBatch, API_URL, getAuthHeaders, getAuthHeadersWithWorkspace, currentWorkspace, currentUser } = useStore();
  
  const [status, setStatus] = useState("loading"); // loading, success, error, auth-required, ready
  const [message, setMessage] = useState("Processing scan...");
  const [details, setDetails] = useState(null);
  const [batchData, setBatchData] = useState(null);
  const [processing, setProcessing] = useState(false);
  const [batches, setBatches] = useState([]);
  const [showBatchList, setShowBatchList] = useState(false);

  useEffect(() => {
    if (!batchId) {
        // No batchId - show list for qr-scan users
        if (currentUser?.role === 'qr-scan') {
          setShowBatchList(true);
          fetchAvailableBatches();
        } else {
          setStatus("error");
          setMessage("Invalid Link: No Batch ID found.");
        }
        return;
    }
    
    checkAuthAndScan();
  }, [batchId]);

  const checkAuthAndScan = async () => {
    // Prevent duplicate scans if already processed
    if (status === "success" || status === "error") {
      return;
    }
    
    // Check if user is authenticated by checking sessionStorage
    const savedUser = sessionStorage.getItem('crm_auth_user');
    const sessionExpiry = sessionStorage.getItem('crm_session_expiry');
    
    // Check if session exists and is not expired
    const isAuthenticated = savedUser && sessionExpiry && parseInt(sessionExpiry, 10) > Date.now();
    
    if (!isAuthenticated) {
      // Not authenticated - redirect to login with return URL
      setStatus("auth-required");
      setMessage("Authentication required. Redirecting to login...");
      
      // Wait a moment to show the message
      await new Promise(resolve => setTimeout(resolve, 1000));
      
      // Redirect to login with return URL
      navigate(`/login?returnUrl=/scan-public/${batchId}`, { replace: true });
      return;
    }

    // User is authenticated - fetch batch details first
    fetchBatchDetails();
  };

  const fetchBatchDetails = async () => {
    setStatus("loading");
    setMessage("Fetching batch details...");
    
    try {
        const data = await getProductionBatch(batchId);
        if (data) {
            setBatchData(data);
            setStatus("ready");
        } else {
            setStatus("error");
            setMessage("Batch not found or unauthorized");
        }
    } catch (err) {
        setStatus("error");
        setMessage("Failed to load batch details");
    }
  };

  const fetchAvailableBatches = async () => {
    if (!currentWorkspace) return;
    setStatus("loading");
    try {
      const res = await fetch(`${API_URL}/production/batches`, {
        headers: getAuthHeadersWithWorkspace(),
      });
      if (res.ok) {
        const data = await res.json();
        setBatches(data.filter(batch => batch.status === 'pending' || batch.status === 'in-progress'));
        setStatus("ready");
      } else {
        setStatus("error");
        setMessage("Failed to fetch batches");
      }
    } catch (err) {
      setStatus("error");
      setMessage("Network error");
    }
  };

  const handleSelectBatch = (id) => {
    navigate(`/scan-public/${id}`);
  };

  const initScan = async () => {
    if (processing) return;

    setProcessing(true);
    setStatus("loading");
    setMessage("Processing issuance...");
    
    // Artificial delay for UX perception
    await new Promise(resolve => setTimeout(resolve, 500));

    try {
        const res = await publicIssueBatch(batchId, 1);
        if (res.success) {
            setStatus("success");
            setMessage("Issued Successfully");
            setDetails(`Batch ID: ${batchId?.slice(-6).toUpperCase() || ''}`);
        } else {
            setStatus("error");
            setMessage(res.message || "Failed to issue");
        }
    } catch (err) {
        setStatus("error");
        setMessage("Network connection error");
    } finally {
        setProcessing(false);
    }
  };

  // Show batch list for qr-scan users
  if (showBatchList) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-4">
        <div className="w-full max-w-4xl">
          <div className="mb-4 text-center">
            <h1 className="text-2xl font-bold text-slate-900 flex items-center justify-center gap-2">
              <QrCode className="w-6 h-6 text-brand-red" />
              QR Scanner - Available Batches
            </h1>
            <p className="text-sm text-slate-600 mt-1">Select a batch to scan and process</p>
          </div>
          
          <div className="flex justify-center mb-6">
             <button
                onClick={() => navigate('/issuance')}
                className="flex items-center gap-2 px-6 py-2.5 bg-white text-slate-700 font-semibold rounded-xl shadow-sm border border-slate-200 hover:bg-slate-50 hover:text-brand-red hover:border-brand-red transition-all active:scale-[0.98]"
             >
                <Package className="w-5 h-5" />
                Go to Issuance Register
                <ArrowLeft className="w-4 h-4 rotate-180" />
             </button>
          </div>

          <div className="bg-white rounded-xl shadow-lg border border-slate-200 overflow-hidden">
            {status === "loading" ? (
              <div className="flex flex-col items-center justify-center py-12">
                <Loader2 className="w-8 h-8 text-brand-red animate-spin mb-3" />
                <p className="text-sm text-slate-500">Loading batches...</p>
              </div>
            ) : status === "error" ? (
              <div className="flex flex-col items-center justify-center py-12">
                <XCircle className="w-8 h-8 text-red-500 mb-3" />
                <p className="text-sm text-red-600 mb-3">{message}</p>
                <button
                  onClick={fetchAvailableBatches}
                  className="px-4 py-2 bg-brand-red text-white rounded-lg hover:bg-red-700"
                >
                  Retry
                </button>
              </div>
            ) : batches.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-12">
                <Box className="w-12 h-12 text-slate-300 mb-3" />
                <p className="text-sm text-slate-500">No batches available</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-slate-100 border-b border-slate-200">
                    <tr>
                      <th className="px-4 py-3 text-left text-xs font-semibold text-slate-700">#</th>
                      <th className="px-4 py-3 text-left text-xs font-semibold text-slate-700">Batch ID</th>
                      <th className="px-4 py-3 text-left text-xs font-semibold text-slate-700">Product</th>
                      <th className="px-4 py-3 text-left text-xs font-semibold text-slate-700">BOM</th>
                      <th className="px-4 py-3 text-left text-xs font-semibold text-slate-700">Status</th>
                      <th className="px-4 py-3 text-center text-xs font-semibold text-slate-700">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {batches.map((batch, idx) => (
                      <tr key={batch._id} className="border-b border-slate-100 hover:bg-slate-50">
                        <td className="px-4 py-3 text-sm text-slate-600">{idx + 1}</td>
                        <td className="px-4 py-3">
                          <span className="font-mono text-xs bg-slate-100 px-2 py-1 rounded">
                            {batch._id.slice(-8).toUpperCase()}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-sm text-slate-900 font-medium">{batch.fgName}</td>
                        <td className="px-4 py-3 text-sm text-slate-600">{batch.bomName || '-'}</td>
                        <td className="px-4 py-3">
                          <span className={`inline-flex px-2 py-1 text-xs font-medium rounded ${batch.status === 'pending' ? 'bg-yellow-100 text-yellow-700' : 'bg-blue-100 text-blue-700'}`}>
                            {batch.status}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-center">
                          <button
                            onClick={() => handleSelectBatch(batch._id)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 bg-brand-red text-white rounded-lg hover:bg-red-700 text-sm font-medium"
                          >
                            <QrCode className="w-4 h-4" />
                            Scan
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-2 text-center">
        
        {/* Logo/Brand Header */}
        <div className="mb-4">
            <h1 className="text-lg font-bold text-slate-400 tracking-wider uppercase">
                {batchData?.fgName || "J & J Baker's Cakes"}
            </h1>
            <p className="text-[10px] text-slate-400 mt-1">Production Tracking System</p>
        </div>

        {(status === "loading" || status === "auth-required") && (
            <div className="flex flex-col items-center animate-pulse">
                <div className="w-20 h-20 bg-white rounded-full flex items-center justify-center shadow-lg mb-6">
                    <Loader2 className="w-10 h-10 text-brand-red animate-spin" />
                </div>
                <h2 className="text-2xl font-bold text-slate-700">
                  {status === "auth-required" ? "Redirecting..." : "Processing..."}
                </h2>
                <p className="text-slate-500 mt-2">{message}</p>
            </div>
        )}

        {status === "ready" && batchData && (
            <div className="w-full max-w-md bg-white rounded-3xl shadow-xl overflow-hidden animate-[fadeIn_0.4s_ease-out] border border-slate-100">
                <div className="bg-slate-900 p-4 text-white text-left relative overflow-hidden">
                    <div className="absolute right-0 top-0 p-4 opacity-10">
                        <Box size={60} />
                    </div>
                    <p className="text-slate-400 text-[10px] font-bold uppercase tracking-widest mb-1">Production Batch</p>
                    <h2 className="text-xl font-bold mb-1">{batchData.fgName}</h2>
                    <div className="flex items-center justify-between mt-2">
                        <div className="flex items-center gap-2">
                            <span className="bg-slate-700 text-slate-300 text-[9px] px-2 py-0.5 rounded font-bold uppercase tracking-wider">BOM</span>
                            <p className="text-xs text-slate-300">{batchData.bomName || 'Standard BOM'}</p>
                        </div>
                        <div className="text-right">
                             <span className="block text-[9px] text-slate-400 font-bold uppercase tracking-wider">Batch Wt.</span>
                             <span className="block text-sm font-bold text-white">
                                {(batchData.bomSnapshot?.ingredients?.reduce((sum, item) => {
                                    let q = Number(item.qty) || 0;
                                    const uom = (item.uom || '').toLowerCase();
                                    if (uom === 'g' || uom === 'ml' || uom === 'gram') q /= 1000;
                                    return sum + q;
                                }, 0) || 0).toFixed(3)} kg
                             </span>
                        </div>
                    </div>
                </div>

                <div className="p-4 text-left">
                    <div className="mb-4">
                        <h3 className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2">Material Ingredients</h3>
                        <div className="space-y-2 max-h-[40vh] overflow-y-auto pr-1">
                            {batchData.bomSnapshot?.ingredients?.length > 0 && batchData.bomSnapshot.ingredients.map((item, idx) => (
                                <div key={idx} className="flex justify-between items-center p-2 bg-slate-50 rounded-lg border border-slate-100">
                                    <div>
                                        <p className="text-xs font-bold text-slate-700">{item.rmId?.name || 'Unknown Item'}</p>
                                        <p className="text-[9px] text-slate-400 uppercase font-medium">{item.rmId?.issuanceUom || item.uom}</p>
                                    </div>
                                    <div className="text-right">
                                        <p className="text-xs font-mono font-bold text-brand-red">{item.qty}</p>
                                        <p className="text-[9px] text-slate-400">per unit</p>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>

                    <div className="bg-blue-50 p-4 rounded-2xl border border-blue-100 mb-6 flex flex-col items-left justify-center gap-3">
                        <div className="flex items-start gap-3">
                            <div className="bg-blue-500 text-white p-1 rounded-full mt-0.5">
                                <CheckCircle size={14} />
                            </div>
                            <div>
                                <p className="text-xs font-bold text-blue-800 uppercase tracking-tight">Issuance Summary</p>
                                <p className="text-sm text-blue-700 mt-0.5">Confirming 1 unit of production will deduct materials for <b>{batchData.fgName}</b> from stock.</p>
                            </div>
                        </div>
                    </div>

                    <button 
                        onClick={initScan}
                        disabled={processing}
                        className="w-full py-4 bg-brand-red text-white font-bold rounded-2xl shadow-lg shadow-red-200 hover:bg-red-700 transition-all active:scale-[0.98] disabled:opacity-50 text-lg flex items-center justify-center gap-2"
                    >
                        {processing ? <Loader2 className="animate-spin" /> : null}
                        Confirm & Issue Material
                    </button>
                    
                    <button 
                        onClick={() => navigate(currentUser?.role === 'qr-scan' ? '/scan-public' : '/')}
                        className="w-full mt-3 py-3 text-slate-400 font-bold text-sm hover:text-slate-600 transition-all text-center"
                    >
                        Cancel
                    </button>
                </div>
            </div>
        )}

        {status === "success" && (
            <div className="flex flex-col items-center animate-[fadeIn_0.5s_ease-out] w-full max-w-md bg-white p-8 rounded-3xl shadow-xl border border-slate-100">
                <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center shadow-inner mb-6">
                    <CheckCircle className="w-10 h-10 text-green-600" />
                </div>
                <h2 className="text-2xl font-extrabold text-slate-900 mb-2">{message}</h2>
                <p className="text-slate-500 mb-8">
                    Production for <b>{batchData?.fgName}</b> has been updated.
                </p>
                
                <div className="w-full bg-slate-50 border border-slate-100 rounded-2xl p-4 mb-8">
                    <div className="flex justify-between items-center mb-2">
                        <span className="text-xs text-slate-400 font-bold uppercase">Batch ID</span>
                        <span className="font-mono text-sm font-bold text-slate-700">{(batchId || '').slice(-6).toUpperCase()}</span>
                    </div>
                    <div className="flex justify-between items-center">
                        <span className="text-xs text-slate-400 font-bold uppercase">Status</span>
                        <span className="text-xs font-bold text-green-600 bg-green-50 px-2 py-0.5 rounded">SUCCESS</span>
                    </div>
                </div>
                
                <button 
                    onClick={() => navigate(currentUser?.role === 'qr-scan' ? '/issuance' : '/', { replace: true })}
                    className="w-full py-4 bg-slate-900 text-white font-bold rounded-2xl shadow-lg hover:bg-slate-800 transition-all active:scale-[0.98] text-lg"
                >
                    {currentUser?.role === 'qr-scan' ? 'Back to Issuance' : 'Back to Dashboard'}
                </button>
            </div>
        )}

        {status === "error" && (
            <div className="flex flex-col items-center animate-[fadeIn_0.5s_ease-out] w-full max-w-md bg-white p-8 rounded-3xl shadow-xl border border-slate-100">
                <div className="w-20 h-20 bg-red-100 rounded-full flex items-center justify-center shadow-inner mb-6">
                    <XCircle className="w-10 h-10 text-red-600" />
                </div>
                <h2 className="text-2xl font-extrabold text-slate-900 mb-2">Issue Failed</h2>
                <div className="bg-red-50 text-red-700 px-6 py-4 rounded-2xl border border-red-100 w-full mb-8">
                     <p className="text-sm font-bold">{message}</p>
                </div>
                
                <button 
                    onClick={() => batchData ? setStatus("ready") : window.location.reload()}
                    className="w-full py-4 bg-white text-slate-700 font-bold rounded-2xl border-2 border-slate-100 shadow-sm hover:bg-slate-50 transition-all active:scale-[0.98] mb-3"
                >
                    {batchData ? "Try Again" : "Retry Scan"}
                </button>
                
                <button 
                    onClick={() => navigate(currentUser?.role === 'qr-scan' ? '/scan-public' : '/')}
                    className="text-slate-400 font-bold text-sm"
                >
                    Go Back
                </button>
            </div>
        )}

        <div className="mt-12 text-slate-300 text-[10px] font-bold uppercase tracking-widest">
             &copy; {new Date().getFullYear()} Culinary Management Systems
        </div>
    </div>
  );
}
