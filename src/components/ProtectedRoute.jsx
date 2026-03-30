import { Navigate, useLocation } from 'react-router-dom';
import { useStore } from '../store';

/**
 * ProtectedRoute Component
 * 
 * Protects routes based on:
 * 1. Authentication - User must be logged in
 * 2. Authorization - User must have required role(s)
 * 
 * @param {ReactNode} children - The component to render if authorized
 * @param {string[]} allowedRoles - Array of roles allowed to access this route
 *                                  If empty/undefined, only authentication is required
 */
export default function ProtectedRoute({ children, allowedRoles = [] }) {
  const { currentUser } = useStore();
  const location = useLocation();

  // Check if user is authenticated
  if (!currentUser) {
    // Redirect to login page, saving the attempted location
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  // Check if user has required role (if roles are specified)
  if (allowedRoles.length > 0 && !allowedRoles.includes(currentUser.role)) {
    // User doesn't have required role - redirect to dashboard or show unauthorized
    return <Navigate to="/" replace />;
  }

  // User is authenticated and authorized
  return children;
}

/**
 * Role hierarchy for permission checks
 * admin > manager > user > qr-scan
 */
export const ROLES = {
  ADMIN: 'admin',
  MANAGER: 'manager',
  USER: 'user',
  QR_SCAN: 'qr-scan'
};

/**
 * Route permissions configuration
 * Define which roles can access each route
 */
export const ROUTE_PERMISSIONS = {
  // Dashboard - Everyone except QR Scan
  '/': [ROLES.ADMIN, ROLES.MANAGER, ROLES.USER],
  
  // QR Scan - Only for QR Scan role
  '/scan-public': [ROLES.QR_SCAN],
  
  // User Management - Admin only
  '/user-master': [ROLES.ADMIN],
  
  // Inventory - Admin and Manager
  '/rm-master': [ROLES.ADMIN, ROLES.MANAGER],
  '/fg-master': [ROLES.ADMIN, ROLES.MANAGER],
  '/inward': [ROLES.ADMIN, ROLES.MANAGER],
  '/issuance': [ROLES.ADMIN, ROLES.MANAGER, ROLES.QR_SCAN],
  '/stock': [ROLES.ADMIN, ROLES.MANAGER, ROLES.USER],
  '/fg-stock': [ROLES.ADMIN, ROLES.MANAGER, ROLES.USER],
  '/bom': [ROLES.ADMIN, ROLES.MANAGER],
  '/purchase-order': [ROLES.ADMIN, ROLES.MANAGER],
  '/supplier-master': [ROLES.ADMIN, ROLES.MANAGER],
  '/category-master': [ROLES.ADMIN, ROLES.MANAGER],
  
  // Production - Admin and Manager
  '/full-kitting': [ROLES.ADMIN, ROLES.MANAGER],
  '/production-inward': [ROLES.ADMIN, ROLES.MANAGER],

  // Reports - Admin and Manager
  '/date-wise-output-report': [ROLES.ADMIN, ROLES.MANAGER],
  '/batch-yield-report': [ROLES.ADMIN, ROLES.MANAGER],
  '/product-report': [ROLES.ADMIN, ROLES.MANAGER],
};

/**
 * Helper function to check if user has permission for a route
 */
export const hasPermission = (userRole, route) => {
  const allowedRoles = ROUTE_PERMISSIONS[route];
  if (!allowedRoles) return true; // If not defined, allow access
  return allowedRoles.includes(userRole);
};
