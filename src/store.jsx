import { createContext, useContext, useState, useEffect } from 'react';

const StoreContext = createContext();
const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
const SESSION_DURATION_MS = 1 * 60 * 60 * 1000; // 2 minutes in milliseconds (TESTING - change back to 2 * 60 * 60 * 1000 after testing)

export const StoreProvider = ({ children }) => {
  const [users, setUsers] = useState([]);
  const [sessionExpiry, setSessionExpiry] = useState(() => {
    const saved = sessionStorage.getItem('crm_session_expiry');
    return saved ? parseInt(saved, 10) : null;
  });
  const [currentUser, setCurrentUser] = useState(() => {
    const saved = sessionStorage.getItem('crm_auth_user');
    const expiry = sessionStorage.getItem('crm_session_expiry');
    // Check if session has expired
    if (saved && expiry && parseInt(expiry, 10) < Date.now()) {
      // Session expired - clear storage
      sessionStorage.removeItem('crm_auth_user');
      sessionStorage.removeItem('crm_session_expiry');
      return null;
    }
    return saved ? JSON.parse(saved) : null;
  });

  // Master Data
  const [rawMaterials, setRawMaterials] = useState([]);
  const [finishedGoods, setFinishedGoods] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  
  // Workspace Data
  const [workspaces, setWorkspaces] = useState([]);
  const [currentWorkspace, setCurrentWorkspace] = useState(() => {
    const saved = localStorage.getItem('crm_current_workspace');
    return saved ? JSON.parse(saved) : null;
  });
  
  // Derived Data Maps (to maintain compatibility with existing frontend logic)
  const [bomData, setBomData] = useState({});
  const [stockData, setStockData] = useState({});

  // Transaction Data
  const [inwardData, setInwardData] = useState([]);
  const [issuanceData, setIssuanceData] = useState([]);
  const [damagedData, setDamagedData] = useState([]);
  const [productionData, setProductionData] = useState([]);

  // --- Initial Data Fetching ---
  // API calls are now handled by individual pages to optimize performance
  // and ensure data is loaded only when needed.

  useEffect(() => {
    if (currentUser) {
      sessionStorage.setItem('crm_auth_user', JSON.stringify(currentUser));
    } else {
      sessionStorage.removeItem('crm_auth_user');
      sessionStorage.removeItem('crm_session_expiry');
      setSessionExpiry(null);
    }
  }, [currentUser]);

  // --- Helper to get auth headers ---
  const getAuthHeaders = () => {
    const headers = { 'Content-Type': 'application/json' };
    if (currentUser?.token) {
      headers['Authorization'] = `Bearer ${currentUser.token}`;
    }
    return headers;
  };

  // --- Actions ---

  const login = async (identifier, password) => {
    try {
        const res = await fetch(`${API_URL}/auth/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ identifier, password })
        });
        const data = await res.json();
        if (res.ok) {
            // Set session expiry to 2 hours from now
            const expiryTime = Date.now() + SESSION_DURATION_MS;
            setSessionExpiry(expiryTime);
            sessionStorage.setItem('crm_session_expiry', expiryTime.toString());
            setCurrentUser(data); // data now includes token
            return { success: true, user: data };
        } else {
            return { success: false, message: data.message };
        }
    } catch (err) {
        return { success: false, message: 'Network error' };
    }
  };

  const logout = () => {
    setCurrentUser(null);
  };

  const addUser = async (userData) => {
    try {
        const res = await fetch(`${API_URL}/auth/register`, {
            method: 'POST',
            headers: getAuthHeadersWithWorkspace(),
            body: JSON.stringify(userData)
        });
        return res.ok;
    } catch (err) { console.error(err); }
  };

  const addRawMaterial = async (data) => {
    try {
        const res = await fetch(`${API_URL}/raw-materials`, {
            method: 'POST',
            headers: getAuthHeadersWithWorkspace(),
            body: JSON.stringify(data)
        });
        return res.ok;
    } catch (err) { console.error(err); }
  };

  const updateRawMaterial = async (id, data) => {
    try {
        const res = await fetch(`${API_URL}/raw-materials/${id}`, {
            method: 'PUT',
            headers: getAuthHeadersWithWorkspace(),
            body: JSON.stringify(data)
        });
        return res.ok;
    } catch (err) { console.error(err); }
  };

  const addFinishedGood = async (data) => {
    try {
        const res = await fetch(`${API_URL}/finished-goods`, {
            method: 'POST',
            headers: getAuthHeaders(),
            body: JSON.stringify(data)
        });
        if (res.ok) {
            return await res.json();
        }
    } catch (err) { console.error(err); }
  };

  const updateFinishedGood = async (id, data) => {
    try {
        const res = await fetch(`${API_URL}/finished-goods/${id}`, {
            method: 'PUT',
            headers: getAuthHeaders(),
            body: JSON.stringify(data)
        });
        return res.ok;
    } catch (err) { console.error(err); }
  };

  const updateBOM = async (fgId, bomList, outputYield) => {
    try {
        const body = { bom: bomList };
        if (outputYield) body.outputYield = outputYield;

        const res = await fetch(`${API_URL}/finished-goods/${fgId}/bom`, {
            method: 'PUT',
            headers: getAuthHeaders(),
            body: JSON.stringify(body)
        });
        return res.ok;
    } catch (err) { console.error(err); }
  };

  const allocateStock = async (fgId, quantity, bom, bomId, bomName, outputYield) => {
    try {
        const fg = finishedGoods.find(f => f._id === fgId);
        
        // Format ingredients to ensure rmId is saved with _id and name
        const formattedIngredients = bom.map(item => {
            // Extract the rmId (could be string or object with _id)
            const rmIdValue = item.rmId?._id || item.rmId;
            
            // Look up the material name from rawMaterials array
            const material = rawMaterials.find(rm => rm._id === rmIdValue);
            const materialName = material?.name || item.rmId?.name || 'Unknown';
            
            return {
                rmId: {
                    _id: rmIdValue,
                    name: materialName
                },
                qty: item.qty,
                uom: item.uom
            };
        });
        
        // Structure bomSnapshot with ingredients and outputYield
        const bomSnapshot = {
            ingredients: formattedIngredients,
            outputYield: outputYield || { qty: 1, uom: 'kg' }
        };
        
        const res = await fetch(`${API_URL}/production/plan`, {
            method: 'POST',
            headers: getAuthHeaders(),
            body: JSON.stringify({
                date: new Date().toISOString().split('T')[0],
                fgId,
                fgName: fg?.name || 'Unknown',
                quantity,
                bomSnapshot,
                bomId,
                bomName
            })
        });
        if (res.ok) {
            return await res.json();
        }
        return false;
    } catch (err) { console.error(err); return false; }
  };

  const issueBatch = async (batchId, issueQty) => {
    try {
        const res = await fetch(`${API_URL}/production/${batchId}/issue`, {
            method: 'POST',
            headers: getAuthHeadersWithWorkspace(),
            body: JSON.stringify({
                date: new Date().toISOString().split('T')[0],
                issueQty
            })
        });
        const data = await res.json().catch(() => ({}));
        return { success: res.ok, message: data.message || (res.ok ? 'Issued successfully' : 'Failed to issue') };
    } catch (err) { console.error(err); return { success: false, message: 'Network error' }; }
  };
  
  const getProductionBatch = async (batchId) => {
    try {
        const res = await fetch(`${API_URL}/production/${batchId}`, {
            headers: getAuthHeadersWithWorkspace()
        });
        if (res.ok) return await res.json();
        return null;
    } catch (err) { console.error(err); return null; }
  };

  const publicIssueBatch = async (batchId, issueQty = 1) => {
    try {
        const res = await fetch(`${API_URL}/production/public-scan`, {
            method: 'POST',
            headers: getAuthHeaders(), // Now requires authentication
            body: JSON.stringify({ batchId, issueQty })
        });
        const data = await res.json().catch(() => ({}));
        return { success: res.ok, message: data.message || (res.ok ? 'Issued successfully' : 'Failed to issue') };
    } catch (err) { console.error(err); return { success: false, message: 'Network error' }; }
  };

  const inwardBatch = async (batchId, actualQty, remarks = '', inwardDetails = []) => {
    try {
        const res = await fetch(`${API_URL}/production/${batchId}/complete`, {
            method: 'POST',
            headers: getAuthHeadersWithWorkspace(),
            body: JSON.stringify({
                date: new Date().toISOString().split('T')[0],
                actualQty,
                remarks,
                inwardDetails
            })
        });
        return res.ok;
    } catch (err) { console.error(err); }
  };

  const addInward = async (data) => {
    try {
        const res = await fetch(`${API_URL}/inventory/inward`, {
            method: 'POST',
            headers: getAuthHeadersWithWorkspace(),
            body: JSON.stringify({
                ...data,
                date: data.date || new Date().toISOString().split('T')[0]
            })
        });
        const json = await res.json().catch(() => ({}));
        return { ok: res.ok, message: json.message };
    } catch (err) { console.error(err); return { ok: false, message: 'Network error' }; }
  };

  const addIssuance = async (data, updateStock = true) => {
    try {
        const res = await fetch(`${API_URL}/inventory/issuance`, {
            method: 'POST',
            headers: getAuthHeadersWithWorkspace(),
            body: JSON.stringify({
                ...data,
                date: data.date || new Date().toISOString().split('T')[0],
                updateStock
            })
        });
        return res.ok;
    } catch (err) { console.error(err); }
  };

  const addDamagedWithRetry = async (data) => {
      try {
          const res = await fetch(`${API_URL}/inventory/damaged`, {
              method: 'POST',
              headers: getAuthHeadersWithWorkspace(),
              body: JSON.stringify({
                  ...data,
                  date: data.date || new Date().toISOString().split('T')[0]
              })
          });
          return res.ok;
      } catch (err) { console.error(err); }
  };

  const addReturn = async (data) => {
    try {
        const res = await fetch(`${API_URL}/inventory/return`, {
            method: 'POST',
            headers: getAuthHeadersWithWorkspace(),
            body: JSON.stringify({
                ...data,
                date: data.date || new Date().toISOString().split('T')[0]
            })
        });
        return res.ok;
    } catch (err) { console.error(err); }
  };

  const deleteTransaction = async (id) => {
    try {
        const res = await fetch(`${API_URL}/inventory/transaction/${id}`, {
            method: 'DELETE',
            headers: getAuthHeadersWithWorkspace()
        });
        return res.ok;
    } catch (err) { console.error(err); }
  };

  const cancelProduction = async (id) => {
    try {
        const res = await fetch(`${API_URL}/production/${id}`, {
            method: 'DELETE',
            headers: getAuthHeaders()
        });
        return res.ok;
    } catch (err) { console.error(err); }
  };

  const addSupplier = async (data) => {
    try {
        const res = await fetch(`${API_URL}/suppliers`, {
            method: 'POST',
            headers: getAuthHeadersWithWorkspace(),
            body: JSON.stringify(data)
        });
        const json = await res.json().catch(() => ({}));
        return { ok: res.ok, message: json.message };
    } catch (err) { 
        console.error(err); 
        return { ok: false, message: 'Network error' };
    }
  };

  const updateSupplier = async (id, data) => {
    try {
        const res = await fetch(`${API_URL}/suppliers/${id}`, {
            method: 'PUT',
            headers: getAuthHeadersWithWorkspace(),
            body: JSON.stringify(data)
        });
        const json = await res.json().catch(() => ({}));
        return { ok: res.ok, message: json.message };
    } catch (err) { 
        console.error(err); 
        return { ok: false, message: 'Network error' };
    }
  };

  const deleteSupplier = async (id) => {
    try {
        const res = await fetch(`${API_URL}/suppliers/${id}`, {
            method: 'DELETE',
            headers: getAuthHeaders()
        });
        const json = await res.json().catch(() => ({}));
        return { ok: res.ok, message: json.message };
    } catch (err) { 
        console.error(err); 
        return { ok: false, message: 'Network error' };
    }
  };

  const createPurchaseOrder = async (data) => {
    try {
        const res = await fetch(`${API_URL}/purchase-orders`, {
            method: 'POST',
            headers: getAuthHeadersWithWorkspace(),
            body: JSON.stringify(data)
        });
        if (res.ok) return await res.json();
        const err = await res.json().catch(() => ({}));
        return { success: false, message: err.message };
    } catch (err) {
        return { success: false, message: 'Network error' };
    }
  };

  const getRMName = (idOrObj) => {
      if (!idOrObj) return 'Unknown';
      if (typeof idOrObj === 'object' && idOrObj.name) return idOrObj.name;
      const id = typeof idOrObj === 'object' && idOrObj._id != null ? idOrObj._id : idOrObj;
      const idStr = String(id);
      const found = rawMaterials.find(r => {
        const rId = r._id != null ? r._id : r.id;
        return rId == id || (rId != null && String(rId) === idStr);
      });
      return found?.name || 'Unknown';
  };
    
  const closeBatch = async (batchId, remarks, closeBatchQty) => {
    try {
        const res = await fetch(`${API_URL}/production/${batchId}/close`, {
            method: 'POST',
            headers: getAuthHeaders(),
            body: JSON.stringify({ remarks, closeBatchQty })
        });
        return res.ok;
    } catch (err) { console.error(err); return false; }
  };

  // --- Workspace Management Functions ---
  
  const fetchWorkspaces = async () => {
    try {
      const res = await fetch(`${API_URL}/workspaces`, {
        headers: getAuthHeaders()
      });
      if (res.ok) {
        const data = await res.json();
        setWorkspaces(data);
        
        // If no current workspace, set default or first workspace
        if (!currentWorkspace && data.length > 0) {
          const defaultWs = data.find(w => w.isDefault) || data[0];
          setCurrentWorkspace(defaultWs);
          localStorage.setItem('crm_current_workspace', JSON.stringify(defaultWs));
        }
      }
    } catch (err) {
      console.error('Error fetching workspaces:', err);
    }
  };

  const createWorkspace = async (name) => {
    try {
      const res = await fetch(`${API_URL}/workspaces`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({ name })
      });
      if (res.ok) {
        const newWorkspace = await res.json();
        setWorkspaces([...workspaces, newWorkspace]);
        return true;
      }
      return false;
    } catch (err) {
      console.error('Error creating workspace:', err);
      return false;
    }
  };

  const updateWorkspace = async (id, name) => {
    try {
      const res = await fetch(`${API_URL}/workspaces/${id}`, {
        method: 'PUT',
        headers: getAuthHeaders(),
        body: JSON.stringify({ name })
      });
      if (res.ok) {
        const updated = await res.json();
        setWorkspaces(workspaces.map(w => w._id === id ? updated : w));
        if (currentWorkspace?._id === id) {
          setCurrentWorkspace(updated);
          localStorage.setItem('crm_current_workspace', JSON.stringify(updated));
        }
        return true;
      }
      return false;
    } catch (err) {
      console.error('Error updating workspace:', err);
      return false;
    }
  };

  const deleteWorkspace = async (id) => {
    try {
      const res = await fetch(`${API_URL}/workspaces/${id}`, {
        method: 'DELETE',
        headers: getAuthHeaders()
      });
      if (res.ok) {
        setWorkspaces(workspaces.filter(w => w._id !== id));
        if (currentWorkspace?._id === id) {
          const defaultWs = workspaces.find(w => w.isDefault) || workspaces[0];
          setCurrentWorkspace(defaultWs);
          localStorage.setItem('crm_current_workspace', JSON.stringify(defaultWs));
        }
        return true;
      }
      return false;
    } catch (err) {
      console.error('Error deleting workspace:', err);
      return false;
    }
  };

  const setActiveWorkspace = async (workspace) => {
    try {
      const res = await fetch(`${API_URL}/workspaces/${workspace._id}/set-active`, {
        method: 'PUT',
        headers: getAuthHeaders()
      });
      if (res.ok) {
        setCurrentWorkspace(workspace);
        localStorage.setItem('crm_current_workspace', JSON.stringify(workspace));
        return true;
      }
      return false;
    } catch (err) {
      console.error('Error setting active workspace:', err);
      return false;
    }
  };

  // Initialize workspaces on user login
  useEffect(() => {
    if (currentUser) {
      fetchWorkspaces();
    } else {
      setWorkspaces([]);
      setCurrentWorkspace(null);
      localStorage.removeItem('crm_current_workspace');
    }
  }, [currentUser]);

  // Helper to get auth headers with workspace ID
  const getAuthHeadersWithWorkspace = () => {
    const headers = getAuthHeaders();
    console.log('=== STORE DEBUG: getAuthHeadersWithWorkspace ===');
    console.log('currentWorkspace:', currentWorkspace);
    console.log('currentWorkspace._id:', currentWorkspace?._id);
    if (currentWorkspace?._id) {
      headers['x-workspace-id'] = currentWorkspace._id;
      console.log('Added x-workspace-id header:', currentWorkspace._id);
    } else {
      console.log('WARNING: No workspace ID to add to headers!');
    }
    console.log('Final headers:', headers);
    return headers;
  };

  return (
    <StoreContext.Provider value={{ 
        API_URL,
        users, setUsers,
        rawMaterials, setRawMaterials,
        finishedGoods, setFinishedGoods,
        suppliers, setSuppliers,
        workspaces, setWorkspaces,
        currentWorkspace, setCurrentWorkspace,
        bomData, setBomData,
        stockData, setStockData,
        inwardData, setInwardData,
        issuanceData, setIssuanceData,
        damagedData, setDamagedData,
        productionData, setProductionData,
        currentUser, sessionExpiry, login, logout, addUser,
        getAuthHeaders, // Export for use in pages
        getAuthHeadersWithWorkspace, // Export headers with workspace ID
        getRMName, addRawMaterial, updateRawMaterial,
        addFinishedGood, updateFinishedGood,
        addInward, addIssuance, addReturn, deleteTransaction,
        allocateStock, issueBatch, publicIssueBatch, getProductionBatch, inwardBatch, closeBatch, updateBOM, cancelProduction, addDamagedWithRetry,
        addSupplier, updateSupplier, deleteSupplier,
        createPurchaseOrder,
        fetchWorkspaces, createWorkspace, updateWorkspace, deleteWorkspace, setActiveWorkspace
    }}>
      {children}
    </StoreContext.Provider>
  );
};

export const useStore = () => useContext(StoreContext);
