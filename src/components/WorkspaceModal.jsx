import { useState, useEffect } from 'react';
import { useStore } from '../store';
import { X, Plus, Edit2, Check, Trash2 } from 'lucide-react';

export default function WorkspaceModal({ isOpen, onClose }) {
  const { workspaces, currentWorkspace, fetchWorkspaces, createWorkspace, updateWorkspace, deleteWorkspace, setActiveWorkspace, currentUser } = useStore();
  const [editingId, setEditingId] = useState(null);
  const [editName, setEditName] = useState('');
  const [isCreating, setIsCreating] = useState(false);
  const [newWorkspaceName, setNewWorkspaceName] = useState('');
  
  const isAdmin = currentUser?.role === 'admin';

  useEffect(() => {
    if (isOpen) {
      fetchWorkspaces();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  const handleCreate = async () => {
    if (!newWorkspaceName.trim()) return;
    const success = await createWorkspace(newWorkspaceName.trim());
    if (success) {
      setNewWorkspaceName('');
      setIsCreating(false);
    }
  };

  const handleUpdate = async (id) => {
    if (!editName.trim()) return;
    const success = await updateWorkspace(id, editName.trim());
    if (success) {
      setEditingId(null);
      setEditName('');
    }
  };

  const handleDelete = async (id) => {
    if (window.confirm('Are you sure you want to delete this workspace? This action cannot be undone.')) {
      await deleteWorkspace(id);
    }
  };

  const handleSetActive = async (workspace) => {
    await setActiveWorkspace(workspace);
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-xl shadow-2xl max-w-2xl w-full max-h-[80vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200">
          <div>
            <h2 className="text-xl font-bold text-gray-900">
              {isAdmin ? 'Manage Workspaces' : 'View Workspaces'}
            </h2>
            {!isAdmin && (
              <p className="text-xs text-gray-500 mt-1">Read-only mode - Contact admin to make changes</p>
            )}
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
          >
            <X size={20} className="text-gray-600" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto px-6 py-4">
          {/* Current Workspace */}
          <div className="mb-6">
            <p className="text-sm text-gray-600 mb-2">Current Workspace:</p>
            <div className="px-4 py-3 bg-brand-red/10 border border-brand-red/20 rounded-lg">
              <p className="font-semibold text-brand-red">{currentWorkspace?.name || 'No workspace selected'}</p>
            </div>
          </div>

          {/* Workspace List */}
          <div className="space-y-2">
            <p className="text-sm font-semibold text-gray-700 mb-3">All Workspaces:</p>
            
            {workspaces.map((workspace) => (
              <div
                key={workspace._id}
                className={`flex items-center justify-between px-4 py-3 rounded-lg border ${
                  currentWorkspace?._id === workspace._id
                    ? 'border-brand-red bg-brand-red/5'
                    : 'border-gray-200 hover:border-gray-300'
                } transition-colors`}
              >
                {editingId === workspace._id && isAdmin ? (
                  <input
                    type="text"
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && handleUpdate(workspace._id)}
                    className="flex-1 px-3 py-1 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-red"
                    autoFocus
                  />
                ) : (
                  <div className="flex-1">
                    <p className="font-medium text-gray-900">{workspace.name}</p>
                    {workspace.isDefault && (
                      <span className="text-xs text-gray-500 italic">Default</span>
                    )}
                  </div>
                )}

                <div className="flex items-center gap-2 ml-4">
                  {editingId === workspace._id && isAdmin ? (
                    <>
                      <button
                        onClick={() => handleUpdate(workspace._id)}
                        className="p-2 text-green-600 hover:bg-green-50 rounded-lg transition-colors"
                        title="Save"
                      >
                        <Check size={16} />
                      </button>
                      <button
                        onClick={() => {
                          setEditingId(null);
                          setEditName('');
                        }}
                        className="p-2 text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
                        title="Cancel"
                      >
                        <X size={16} />
                      </button>
                    </>
                  ) : (
                    <>
                      {currentWorkspace?._id !== workspace._id && (
                        <button
                          onClick={() => handleSetActive(workspace)}
                          className="px-3 py-1 text-xs font-medium text-brand-red hover:bg-brand-red hover:text-white border border-brand-red rounded-lg transition-colors"
                        >
                          Switch
                        </button>
                      )}
                      {isAdmin && (
                        <button
                          onClick={() => {
                            setEditingId(workspace._id);
                            setEditName(workspace.name);
                          }}
                          className="p-2 text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
                          title="Rename"
                        >
                          <Edit2 size={16} />
                        </button>
                      )}
                      {!workspace.isDefault && isAdmin && (
                        <button
                          onClick={() => handleDelete(workspace._id)}
                          className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                          title="Delete"
                        >
                          <Trash2 size={16} />
                        </button>
                      )}
                    </>
                  )}
                </div>
              </div>
            ))}

            {/* Create New Workspace - Only for admin */}
            {isAdmin && (
              isCreating ? (
                <div className="flex items-center gap-2 px-4 py-3 rounded-lg border border-gray-300 bg-gray-50">
                  <input
                    type="text"
                    value={newWorkspaceName}
                    onChange={(e) => setNewWorkspaceName(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && handleCreate()}
                    placeholder="Enter workspace name..."
                    className="flex-1 px-3 py-1 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-red"
                    autoFocus
                  />
                  <button
                    onClick={handleCreate}
                    className="p-2 text-green-600 hover:bg-green-50 rounded-lg transition-colors"
                    title="Create"
                  >
                    <Check size={16} />
                  </button>
                  <button
                    onClick={() => {
                      setIsCreating(false);
                      setNewWorkspaceName('');
                    }}
                    className="p-2 text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
                    title="Cancel"
                  >
                    <X size={16} />
                  </button>
                </div>
              ) : (
                <button
                  onClick={() => setIsCreating(true)}
                  className="flex items-center gap-2 w-full px-4 py-3 text-brand-red hover:bg-gray-50 rounded-lg border border-dashed border-gray-300 hover:border-brand-red transition-colors"
                >
                  <Plus size={18} />
                  <span className="font-medium">Create New Workspace</span>
                </button>
              )
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-gray-200">
          <button
            onClick={onClose}
            className="w-full px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 font-medium rounded-lg transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
