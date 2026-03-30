import { useRef, useEffect } from 'react'; 
import { AlertCircle, CheckCircle, HelpCircle, X, AlertTriangle } from 'lucide-react';

export default function AlertModal({ isOpen, onClose, title, message, type = 'confirm', onConfirm, confirmText = 'Confirm', cancelText = 'Cancel', loading = false }) {
  const modalRef = useRef(null);

  // Close on Escape key
  useEffect(() => {
    const handleEscape = (e) => {
      if (e.key === 'Escape' && isOpen) onClose();
    };
    document.addEventListener('keydown', handleEscape);
    return () => document.removeEventListener('keydown', handleEscape);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  // Icon & Color Configuration
  const config = {
    success: {
      icon: CheckCircle,
      color: 'text-green-600',
      bgColor: 'bg-green-50',
      btnColor: 'bg-green-600 hover:bg-green-700',
      borderColor: 'border-green-100'
    },
    error: {
      icon: AlertCircle,
      color: 'text-red-600',
      bgColor: 'bg-red-50',
      btnColor: 'bg-red-600 hover:bg-red-700',
      borderColor: 'border-red-100'
    },
    warning: {
      icon: AlertTriangle,
      color: 'text-orange-600',
      bgColor: 'bg-orange-50',
      btnColor: 'bg-orange-600 hover:bg-orange-700',
      borderColor: 'border-orange-100'
    },
    confirm: {
      icon: HelpCircle,
      color: 'text-blue-600',
      bgColor: 'bg-blue-50',
      btnColor: 'bg-brand-red hover:bg-red-700', // Using Brand Red for primary action
      borderColor: 'border-blue-100'
    }
  };

  const currentConfig = config[type] || config.confirm;
  const Icon = currentConfig.icon;

  return (
    <div className="fixed inset-0 z-100 flex items-center justify-center p-4">
      {/* Backdrop */}
      <div 
        className="absolute inset-0 bg-black/50 transition-opacity" 
        onClick={onClose}
      />
      
      {/* Modal Card */}
      <div 
        ref={modalRef}
        className="relative w-full max-w-sm bg-white rounded-2xl shadow-2xl overflow-hidden animate-[scale_0.2s_ease-out] border border-slate-100"
      >
        <div className="p-6">
          <div className="flex gap-4">
            <div className={`w-12 h-12 rounded-xl ${currentConfig.bgColor} ${currentConfig.color} flex items-center justify-center shrink-0`}>
              <Icon className="w-6 h-6" />
            </div>
            
            <div className="flex-1">
              <h3 className="text-lg font-bold text-slate-900 mb-1">{title}</h3>
              <p className="text-sm text-slate-600 leading-relaxed">{message}</p>
            </div>
          </div>

          <div className="mt-6 flex items-center justify-end gap-3">
             {/* Only show Cancel for 'confirm' type or if explicitly handled */}
            {(type === 'confirm' || type === 'binary') && (
              <button 
                onClick={onClose}
                disabled={loading}
                className="px-4 py-2 text-sm font-semibold text-slate-600 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {cancelText}
              </button>
            )}
            
            <button 
              onClick={() => {
                if(onConfirm) onConfirm();
                else onClose();
              }}
              disabled={loading}
              className={`px-5 py-2 text-sm font-semibold text-white rounded-lg shadow-lg shadow-opacity-20 transition-all active:scale-95 flex items-center gap-2 disabled:opacity-70 disabled:cursor-not-allowed disabled:active:scale-100 ${currentConfig.btnColor}`}
            >
              {loading ? (
                <>
                  <svg className="animate-spin h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                  Processing...
                </>
              ) : (
                confirmText
              )}
            </button>
          </div>
        </div>

        {/* Close Button Top Right */}
        <button 
          onClick={onClose}
          className="absolute top-3 right-3 p-1 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-full transition-colors"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
