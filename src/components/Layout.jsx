import { useNavigate, useLocation, Link, Outlet, Navigate } from 'react-router-dom'; 
import { useStore } from '../store';
import { hasPermission } from './ProtectedRoute';
import { 
  Menu, X, Users, Package, Layers, ChevronRight, LogOut, 
  ArrowDownLeft, ArrowUpRight, Calculator, Gift, Truck, 
  FileText, Box, BarChart3, Briefcase, AlertTriangle 
} from 'lucide-react';
import { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import Logo from '../assets/logo.png';
import Footer from './Footer';
import WorkspaceModal from './WorkspaceModal';

export default function Layout() {
  const { currentUser, sessionExpiry, logout, currentWorkspace } = useStore();
  const location = useLocation();
  const navigate = useNavigate();
  const [isSidebarOpen, setIsSidebarOpen] = useState(window.innerWidth >= 1024);
  const [timeRemaining, setTimeRemaining] = useState('');
  const [isWorkspaceModalOpen, setIsWorkspaceModalOpen] = useState(false);
  const [openSection, setOpenSection] = useState(null);

  // Map routes to sections for persistence
  const routeSectionMap = useMemo(() => ({
    '/': 'Dashboard', // Updated this to reflect it's no longer inside "Main Menu"
    '/stock': 'Inventory',
    '/fg-stock': 'Inventory',
    '/inward': 'Inventory',
    '/issuance': 'Inventory',
    '/purchase-order': 'Inventory',
    '/category-master': 'Masters',
    '/rm-master': 'Masters',
    '/fg-master': 'Masters',
    '/supplier-master': 'Masters',
    '/user-master': 'Masters',
    '/bom': 'Masters',
    '/production-inward': 'Production',
    '/full-kitting': 'Production',
    '/date-wise-output-report': 'Reports',
    '/batch-yield-report': 'Reports',
    '/product-report': 'Reports',
    '/reports': 'Reports'
  }), []);

  // Sync open section with current route
  useEffect(() => {
    const currentPath = location.pathname;
    const section = routeSectionMap[currentPath] || routeSectionMap['/'];
    if (section) {
      setOpenSection(section);
    }
  }, [location.pathname, routeSectionMap]);

  const toggleSection = (sectionName) => {
    setOpenSection(openSection === sectionName ? null : sectionName);
  };

  // Session timer effect
  useEffect(() => {
    if (!sessionExpiry || !currentUser) return;

    const updateTimer = () => {
      const now = Date.now();
      const remaining = sessionExpiry - now;

      if (remaining <= 0) {
        logout();
        navigate('/login', { replace: true });
        return;
      }

      const hours = Math.floor(remaining / (1000 * 60 * 60));
      const minutes = Math.floor((remaining % (1000 * 60 * 60)) / (1000 * 60));
      const seconds = Math.floor((remaining % (1000 * 60)) / 1000);
      
      setTimeRemaining(
        `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`
      );
    };

    updateTimer();
    const interval = setInterval(updateTimer, 1000);
    return () => clearInterval(interval);
  }, [sessionExpiry, currentUser, logout, navigate]);

  if (!currentUser) return <Navigate to="/login" replace />;

  if (currentUser.role === 'qr-scan' && location.pathname === '/') {
    return <Navigate to="/scan-public" replace />;
  }

  if (currentUser.role === 'qr-scan' && !location.pathname.startsWith('/scan-public') && !location.pathname.startsWith('/issuance')) {
    return <Navigate to="/scan-public" replace />;
  }

  const handleNavClick = () => {
    if (window.innerWidth < 1024) setIsSidebarOpen(false);
  };

  return (
    <div className="flex h-screen w-full bg-gray-50 overflow-hidden text-slate-900 font-sans">
      
      {/* Mobile Backdrop with Blur */}
      <AnimatePresence>
        {isSidebarOpen && window.innerWidth < 1024 && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-slate-900/40 z-40 lg:hidden backdrop-blur-sm"
            onClick={() => setIsSidebarOpen(false)}
          />
        )}
      </AnimatePresence>

      {/* High-End Sidebar - Gradient Red */}
      <aside 
        className={`fixed lg:relative inset-y-0 left-0 bg-gradient-to-b from-brand-red to-red-800 shrink-0 flex flex-col transition-all duration-300 ease-in-out z-50 shadow-2xl ${
          isSidebarOpen ? 'w-52 translate-x-0' : 'w-20 -translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="absolute inset-0 bg-white opacity-[0.02] pointer-events-none mix-blend-overlay"></div>
        
        <div className="h-16 flex items-center bg-slate-50 border-b border-white/10 z-10 px-3">
           {isSidebarOpen ? (
               <div className="flex items-center w-full h-full gap-2">
                   <div className="flex-1 h-full flex items-center">
                         <img src={Logo} alt="J & J Baker's Cakes" className="w-full h-full object-contain" />
                   </div>
                   <button 
                       onClick={() => setIsSidebarOpen(!isSidebarOpen)} 
                       className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600 transition-colors"
                   >
                       <Menu className="h-4 w-4" />
                   </button>
               </div>
           ) : (
               <div className="w-full flex items-center justify-center">
                   <button 
                        onClick={() => setIsSidebarOpen(!isSidebarOpen)} 
                        className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600 transition-colors"
                   >
                       <Menu className="h-4 w-4" />
                   </button>
               </div>
           )}
        </div>

        {/* Scrollable Nav Area */}
        <div className="flex-1 overflow-y-auto py-1 px-3 space-y-3 z-10 scrollbar-thin scrollbar-thumb-white/20 scrollbar-track-transparent">
           
           {/* Workspace Selector Widget */}
           <div className="relative">
              {currentWorkspace ? (
                <button
                  onClick={() => setIsWorkspaceModalOpen(true)}
                  className={`w-full flex items-center gap-3 p-2 rounded-xl bg-white/10 hover:bg-white/15 border border-white/10 transition-all group ${!isSidebarOpen && 'justify-center'}`}
                >
                  <div className="p-1 rounded-lg bg-white/10 text-white shadow-inner shrink-0">
                    <Briefcase size={14} />
                  </div>
                  {isSidebarOpen && (
                    <div className="text-left flex-1 min-w-0">
                      <p className="text-[9px] text-white/50 font-bold uppercase tracking-widest leading-none mb-1">Workspace</p>
                      <p className="text-xs font-semibold text-white truncate leading-none">{currentWorkspace.name}</p>
                    </div>
                  )}
                </button>
              ) : (
                <button
                  onClick={() => setIsWorkspaceModalOpen(true)}
                  className={`w-full flex items-center gap-3 p-2 rounded-xl bg-yellow-500/20 border border-yellow-500/30 hover:bg-yellow-500/30 transition-all ${!isSidebarOpen && 'justify-center'}`}
                >
                  <AlertTriangle size={20} className="text-yellow-400 shrink-0 animate-pulse" />
                  {isSidebarOpen && <span className="text-xs font-bold text-yellow-100">Select Workspace</span>}
                </button>
              )}
           </div>
           
           {/* Navigation Menus */}
           <nav className="space-y-1">
                
                {/* DIRECT DASHBOARD LINK - REMOVED MAIN MENU WRAPPER */}
                {hasPermission(currentUser?.role, '/') && (
                  <div className="mb-2">
                    <NavItem 
                      to="/" 
                      icon={<Layers size={16} />} 
                      label="Dashboard" 
                      isOpen={isSidebarOpen} 
                      isActive={location.pathname === '/'} 
                      onClick={handleNavClick} 
                    />
                  </div>
                )}

                {/* Inventory Section */}
                {(hasPermission(currentUser?.role, '/stock') || hasPermission(currentUser?.role, '/fg-stock') || hasPermission(currentUser?.role, '/inward') || hasPermission(currentUser?.role, '/issuance') || hasPermission(currentUser?.role, '/purchase-order')) && (
                  <SidebarSection label="Inventory" isOpen={openSection === 'Inventory'} toggle={() => toggleSection('Inventory')} isSidebarOpen={isSidebarOpen}>
                      {hasPermission(currentUser?.role, '/stock') && <NavItem to="/stock" icon={<Layers size={16} />} label="Stock Register" isOpen={isSidebarOpen} isActive={location.pathname === '/stock'} onClick={handleNavClick} />}
                      {hasPermission(currentUser?.role, '/fg-stock') && <NavItem to="/fg-stock" icon={<Box size={16} />} label="FG Stock" isOpen={isSidebarOpen} isActive={location.pathname === '/fg-stock'} onClick={handleNavClick} />}
                      {hasPermission(currentUser?.role, '/inward') && <NavItem to="/inward" icon={<ArrowDownLeft size={16} />} label="Inward" isOpen={isSidebarOpen} isActive={location.pathname === '/inward'} onClick={handleNavClick} />}
                      {hasPermission(currentUser?.role, '/issuance') && <NavItem to="/issuance" icon={<ArrowUpRight size={16} />} label="Issuance" isOpen={isSidebarOpen} isActive={location.pathname === '/issuance'} onClick={handleNavClick} />}
                      {hasPermission(currentUser?.role, '/purchase-order') && <NavItem to="/purchase-order" icon={<FileText size={16} />} label="Purchase Order" isOpen={isSidebarOpen} isActive={location.pathname === '/purchase-order'} onClick={handleNavClick} />}
                  </SidebarSection>
                )}
                
                {/* Masters Section */}
                {(hasPermission(currentUser?.role, '/category-master') || hasPermission(currentUser?.role, '/rm-master') || hasPermission(currentUser?.role, '/fg-master') || hasPermission(currentUser?.role, '/supplier-master') || hasPermission(currentUser?.role, '/user-master') || hasPermission(currentUser?.role, '/bom')) && (
                  <SidebarSection label="Masters" isOpen={openSection === 'Masters'} toggle={() => toggleSection('Masters')} isSidebarOpen={isSidebarOpen}>
                      {hasPermission(currentUser?.role, '/category-master') && <NavItem to="/category-master" icon={<Package size={16} />} label="Category Master" isOpen={isSidebarOpen} isActive={location.pathname === '/category-master'} onClick={handleNavClick} />}
                      {hasPermission(currentUser?.role, '/rm-master') && <NavItem to="/rm-master" icon={<Package size={16} />} label="RM Master" isOpen={isSidebarOpen} isActive={location.pathname === '/rm-master'} onClick={handleNavClick} />}
                      {hasPermission(currentUser?.role, '/fg-master') && <NavItem to="/fg-master" icon={<Gift size={16} />} label="FG Master" isOpen={isSidebarOpen} isActive={location.pathname === '/fg-master'} onClick={handleNavClick} />}
                      {hasPermission(currentUser?.role, '/supplier-master') && <NavItem to="/supplier-master" icon={<Truck size={16} />} label="Supplier Master" isOpen={isSidebarOpen} isActive={location.pathname === '/supplier-master'} onClick={handleNavClick} />}
                      {hasPermission(currentUser?.role, '/user-master') && <NavItem to="/user-master" icon={<Users size={16} />} label="User Management" isOpen={isSidebarOpen} isActive={location.pathname === '/user-master'} onClick={handleNavClick} />}
                      {hasPermission(currentUser?.role, '/bom') && <NavItem to="/bom" icon={<Calculator size={16} />} label="Bill of Materials" isOpen={isSidebarOpen} isActive={location.pathname === '/bom'} onClick={handleNavClick} />}
                  </SidebarSection>
                )}

                {/* Production Section */}
                {hasPermission(currentUser?.role, '/full-kitting') && (
                  <SidebarSection label="Production" isOpen={openSection === 'Production'} toggle={() => toggleSection('Production')} isSidebarOpen={isSidebarOpen}>
                      <NavItem to="/production-inward" icon={<Box size={16} />} label="Production Inward" isOpen={isSidebarOpen} isActive={location.pathname === '/production-inward'} onClick={handleNavClick} />
                      <NavItem to="/full-kitting" icon={<Calculator size={16} />} label="Full Kitting" isOpen={isSidebarOpen} isActive={location.pathname === '/full-kitting'} onClick={handleNavClick} />
                  </SidebarSection>
                )}

                {/* Reports Section */}
                {(hasPermission(currentUser?.role, '/date-wise-output-report') || hasPermission(currentUser?.role, '/batch-yield-report') || hasPermission(currentUser?.role, '/product-report')) && (
                  <SidebarSection label="Reports" isOpen={openSection === 'Reports'} toggle={() => toggleSection('Reports')} isSidebarOpen={isSidebarOpen}>
                      <NavItem to="/reports" icon={<BarChart3 size={16} />} label="Comprehensive" isOpen={isSidebarOpen} isActive={location.pathname === '/reports'} onClick={handleNavClick} />
                      <NavItem to="/date-wise-output-report" icon={<FileText size={16} />} label="Date Wise Output" isOpen={isSidebarOpen} isActive={location.pathname === '/date-wise-output-report'} onClick={handleNavClick} />
                      <NavItem to="/batch-yield-report" icon={<FileText size={16} />} label="Batch Yield Report" isOpen={isSidebarOpen} isActive={location.pathname === '/batch-yield-report'} onClick={handleNavClick} />
                      <NavItem to="/product-report" icon={<BarChart3 size={16} />} label="Product Report" isOpen={isSidebarOpen} isActive={location.pathname === '/product-report'} onClick={handleNavClick} />
                  </SidebarSection>
                )}
           </nav>
        </div>

        {/* User Actions / Footer Area */}
        <div className="p-3 border-t border-white/10 bg-black/15 z-10 backdrop-blur-sm">
             <button 
                onClick={logout} 
                className={`flex items-center gap-3 w-full p-2.5 text-white/90 bg-white/5 hover:bg-white hover:text-red-600 rounded-xl transition-all duration-300 group ${!isSidebarOpen && 'justify-center'}`}
                title={!isSidebarOpen ? "Sign Out" : ""}
            >
                 <LogOut size={18} className="transition-colors" />
                 {isSidebarOpen && <span className="font-bold text-sm tracking-wide">Sign Out</span>}
             </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col h-full overflow-hidden relative bg-gray-50">
        
        {/* Top Header */}
        <header className="h-16 bg-white/80 backdrop-blur-md border-b border-gray-200 flex items-center justify-between px-4 sm:px-6 z-20 shrink-0 sticky top-0 shadow-sm">
             <div className="flex items-center gap-3">
                 {!isSidebarOpen && (
                   <button 
                      onClick={() => setIsSidebarOpen(true)}
                      className="lg:hidden p-1.5 hover:bg-gray-100 rounded-lg transition-colors text-gray-600"
                   >
                      <Menu size={20} />
                   </button>
                 )}
                 <h2 className="text-base sm:text-lg font-bold text-gray-800 tracking-tight capitalize">
                    {location.pathname === '/' ? 'Dashboard Overview' : location.pathname.split('/')[1].replace(/-/g, ' ')}
                 </h2>
             </div>
             
             <div className="flex items-center gap-5">
                 {/* Styled Session Timer */}
                 {timeRemaining && (
                  <div className={`hidden md:flex px-3 py-1.5 text-xs font-bold rounded-lg border items-center gap-2 shadow-sm ${
                    timeRemaining.startsWith('00:') 
                      ? 'bg-red-50 text-red-600 border-red-200'
                      : timeRemaining.startsWith('00:0') || timeRemaining.startsWith('00:1')
                        ? 'bg-amber-50 text-amber-600 border-amber-200'
                        : 'bg-white text-gray-600 border-gray-200'
                  }`}>
                      <span className={`w-2 h-2 rounded-full animate-pulse shadow-sm ${
                        timeRemaining.startsWith('00:') ? 'bg-red-500' : 'bg-emerald-500'
                      }`}></span>
                      <span className="text-gray-400">Session</span>
                      <span className="font-mono tracking-wider">{timeRemaining}</span>
                  </div>
                 )}

                 {/* Premium User Profile Pill */}
                 <div className="flex items-center gap-3 pl-5 border-l border-gray-200">
                     <div className="text-right hidden sm:block">
                         <div className="text-[10px] text-gray-400 font-bold uppercase tracking-widest">Active User</div>
                         <div className="text-sm font-bold text-gray-800 leading-none mt-0.5">{currentUser.username || 'Admin'}</div>
                     </div>
                     <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-brand-red to-red-600 flex items-center justify-center text-white font-bold text-lg shadow-md border border-red-700/50">
                         {currentUser.username ? currentUser.username[0].toUpperCase() : 'A'}
                     </div>
                 </div>
             </div>
        </header>

        {/* DYNAMIC FULL-WIDTH CONTENT WRAPPER */}
        <main className="flex-1 overflow-y-auto bg-gray-50 flex flex-col pt-1 sm:pt-1">
           <div className="w-full flex-1 px-1 sm:px-1 mb-4 flex flex-col">
                <Outlet />
           </div>
           <Footer />
        </main>
      </div>

      <WorkspaceModal 
        isOpen={isWorkspaceModalOpen} 
        onClose={() => setIsWorkspaceModalOpen(false)} 
      />
    </div>
  );
}

function SidebarSection({ label, isOpen, toggle, isSidebarOpen, children }) {
  // When sidebar is closed, render children without the accordion wrapper
  if (!isSidebarOpen) return <div className="py-2 border-t border-white/10 mt-2">{children}</div>;

  return (
    <div className="mb-1">
      <button 
        onClick={toggle}
        className={`w-full flex items-center justify-between p-2.5 rounded-xl transition-all duration-200 group ${
          isOpen ? 'bg-black/15 text-white shadow-inner' : 'text-white/70 hover:text-white hover:bg-white/5'
        }`}
      >
        <span className="text-[11px] font-bold uppercase tracking-widest">{label}</span>
        <ChevronRight size={14} className={`transition-transform duration-300 ${isOpen ? 'rotate-90 text-white' : 'opacity-40 group-hover:opacity-100'}`} />
      </button>
      
      {/* Framer Motion for buttery smooth dropdowns */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.25, ease: 'easeInOut' }}
            className="overflow-hidden"
          >
            {/* ADDED DISTINCT BACKGROUND COLOR FOR DROPDOWN AREA */}
            <div className="mt-1.5 bg-white/10 rounded-xl p-1.5 space-y-1 shadow-inner">
              {children}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function NavItem({ to, icon, label, isActive, isOpen, onClick }) {
  const activeClasses = isActive 
    ? 'bg-white text-brand-red shadow-lg scale-[1.02]' 
    : 'text-white/70 hover:bg-white/15 hover:text-white';

  const closedClasses = isActive
    ? 'bg-white text-brand-red shadow-lg'
    : 'text-white/60 hover:bg-white/15 hover:text-white';

  if (!isOpen) {
    return (
      <Link 
        to={to} 
        onClick={onClick} 
        title={label} // Shows tooltip on hover when collapsed
        className={`flex items-center justify-center w-full aspect-square rounded-xl mb-1 transition-all duration-200 ${closedClasses}`}
      >
        {icon}
      </Link>
    );
  }

  return (
    <Link 
      to={to} 
      onClick={onClick} 
      className={`group flex items-center justify-between px-3 py-2 rounded-xl cursor-pointer transition-all duration-200 ${activeClasses}`}
    >
      <div className="flex items-center gap-3">
        <span className={`transition-transform duration-200 ${isActive ? 'scale-110' : 'group-hover:scale-110'}`}>
          {icon}
        </span>
        <span className={`text-xs truncate tracking-wide ${isActive ? 'font-bold' : 'font-medium'}`}>
          {label}
        </span>
      </div>
    </Link>
  );
}
