import { useState, useEffect , useCallback} from 'react';
import { useLocation } from 'react-router-dom';
import { useAdminCheck } from './useAdminCheck';

/**
 * Custom hook to manage the Emergency Administration sub menu visibility
 * Shows the sub menu only on Image Management and User Role Management pages
 */
const targetPages = [
  '/admin/image-management',
  '/admin/system-admin/user-role-management',
  '/admin/register/staff',
  '/admin/register/vehicles',
  '/admin/register/staff-dropdown-management',
  '/admin/register/vehicle-dropdown-management'
];

export const useEmergencyAdminSubMenu = () => {
  const [isSubMenuVisible, setIsSubMenuVisible] = useState(false);
  const location = useLocation();
  const { isAdmin, isSystemAdmin } = useAdminCheck();

  // Check if current page should show the sub menu
  const shouldShowSubMenu = useCallback(() => {
    // Must be an admin user
    if (!isAdmin) return false;
    
    // Must be on one of the target pages
    const isTargetPage = targetPages.some(page => location.pathname === page);
    
    // For User Role Management, must be System Administrator
    if (location.pathname === '/admin/system-admin/user-role-management' && !isSystemAdmin) {
      return false;
    }
    
    return isTargetPage;
  }, [isAdmin, isSystemAdmin, location.pathname]);

  // Auto-show/hide sub menu based on current route
  useEffect(() => {
    const shouldShow = shouldShowSubMenu();
    setIsSubMenuVisible(shouldShow);
  }, [location.pathname, isAdmin, isSystemAdmin, shouldShowSubMenu]);

  const showSubMenu = () => setIsSubMenuVisible(true);
  const hideSubMenu = () => setIsSubMenuVisible(false);
  const toggleSubMenu = () => setIsSubMenuVisible(!isSubMenuVisible);

  return {
    isSubMenuVisible,
    shouldShowSubMenu: shouldShowSubMenu(),
    showSubMenu,
    hideSubMenu,
    toggleSubMenu
  };
};