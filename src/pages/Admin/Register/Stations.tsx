import React, { useState, useEffect, useRef , useCallback} from 'react';
import { useNavigate } from 'react-router-dom';
import styled from 'styled-components';
import { supabase } from '../../../lib/supabase';
import { isAdmin } from '../../../utils/adminCheck';
import { areStationFieldsDisabled, isStationQuotaReached } from './stationQuota';

const MainContent = styled.main`
  margin: 10px;
  font-family: 'Segoe UI Variable Display', 'Poppins', Arial, sans-serif;
  font-size: 112.5%;
`;

const Section = styled.section`
  margin-bottom: 2rem;
`;

const FlexRow = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  gap: 20px;
  
  @media (max-width: 768px) {
    flex-direction: column;
  }
`;

const Column = styled.div<{ $width?: string }>`
  width: ${props => props.$width || '48%'};
  vertical-align: top;
  text-align: left;
  
  @media (max-width: 768px) {
    width: 100% !important;
  }
`;

const ImageColumn = styled.div`
  width: 240px;
  display: flex;
  justify-content: center;
  align-items: flex-start;
  
  @media (max-width: 768px) {
    width: 100% !important;
    justify-content: center;
    margin-top: 20px;
  }
`;

const Title = styled.h1`
  font-size: 2.2rem;
  color: #FF9900;
  font-weight: bold;
  margin-bottom: 10px;
`;



const Divider = styled.hr`
  width: 100%;
  border: 5px solid #FF9900;
  border-radius: 3px;
  margin: 15px 0;
`;

const Paragraph = styled.p`
  font-size: 125%;
  letter-spacing: 1.25px;
  line-height: 25px;
  text-align: justify;
  margin-bottom: 15px;
`;

const HeaderImage = styled.img`
  width: 224px;
  height: auto;
  max-width: 224px;
  border-radius: 8px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
`;



const FormSection = styled.div`
  margin-bottom: 3rem;
  padding: 20px;
  border: 1px solid #e0e0e0;
  border-radius: 8px;
  background-color: #fafafa;
`;



const ThreeColumnRow = styled.div`
  display: grid;
  grid-template-columns: 1fr 1fr 1fr;
  gap: 20px;
  margin-bottom: 15px;
  
  @media (max-width: 1024px) {
    grid-template-columns: 1fr 1fr;
  }
  
  @media (max-width: 768px) {
    grid-template-columns: 1fr;
    gap: 15px;
  }
`;

const FieldRow = styled.div`
  display: flex;
  gap: 20px;
  margin-bottom: 15px;
  
  @media (max-width: 768px) {
    flex-direction: column;
    gap: 15px;
  }
`;

const FieldColumn = styled.div<{ $flex?: string }>`
  flex: ${props => props.$flex || '1'};
  display: flex;
  flex-direction: column;
  gap: 5px;
`;

const FormContainer = styled.form`
  display: flex;
  flex-direction: column;
  gap: 15px;
  margin-top: 15px;
`;

const StationFields = styled.fieldset`
  min-width: 0;
  margin: 0;
  padding: 0;
  border: 0;

  &:disabled input {
    background: #f0f0f0;
    color: #777;
    cursor: not-allowed;
  }
`;

const Label = styled.label`
  font-weight: 600;
  color: #1177BB;
  font-size: 14px;
  margin-bottom: 5px;
`;

const Input = styled.input<{ $hasError?: boolean }>`
  padding: 10px 12px;
  border: 2px solid ${props => props.$hasError ? '#e74c3c' : '#e0e0e0'};
  border-radius: 6px;
  font-size: 14px;
  font-family: inherit;
  transition: border-color 0.3s ease;
  
  &:focus {
    outline: none;
    border-color: ${props => props.$hasError ? '#e74c3c' : '#1177BB'};
    box-shadow: 0 0 0 3px ${props => props.$hasError ? 'rgba(231, 76, 60, 0.1)' : 'rgba(17, 119, 187, 0.1)'};
  }
`;

const Select = styled.select<{ $hasError?: boolean }>`
  padding: 10px 12px;
  border: 2px solid ${props => props.$hasError ? '#e74c3c' : '#e0e0e0'};
  border-radius: 6px;
  font-size: 14px;
  font-family: inherit;
  background-color: white;
  transition: border-color 0.3s ease;
  
  &:focus {
    outline: none;
    border-color: ${props => props.$hasError ? '#e74c3c' : '#1177BB'};
    box-shadow: 0 0 0 3px ${props => props.$hasError ? 'rgba(231, 76, 60, 0.1)' : 'rgba(17, 119, 187, 0.1)'};
  }
`;

const FileInput = styled.input`
  padding: 8px;
  border: 2px dashed #e0e0e0;
  border-radius: 6px;
  font-size: 14px;
  font-family: inherit;
  background-color: #f9f9f9;
  cursor: pointer;
  transition: border-color 0.3s ease;
  
  &:hover {
    border-color: #1177BB;
    background-color: #f0f7ff;
  }
  
  &:focus {
    outline: none;
    border-color: #1177BB;
    box-shadow: 0 0 0 3px rgba(17, 119, 187, 0.1);
  }
`;

const SubmitButton = styled.button`
  background-color: #1177BB;
  color: white;
  padding: 12px 24px;
  border: none;
  border-radius: 6px;
  font-size: 16px;
  font-weight: 600;
  cursor: pointer;
  transition: background-color 0.3s ease;
  margin-top: 10px;
  
  &:hover {
    background-color: #0f5c99;
  }
  
  &:active {
    transform: translateY(1px);
  }
  
  &:disabled {
    background-color: #cccccc;
    cursor: not-allowed;
  }
`;

const RefreshButton = styled.button`
  background-color: #28a745;
  color: white;
  padding: 8px 16px;
  border: none;
  border-radius: 4px;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  transition: background-color 0.3s ease;
  margin-left: 10px;
  
  &:hover {
    background-color: #218838;
  }
  
  &:disabled {
    background-color: #cccccc;
    cursor: not-allowed;
  }
`;



const ErrorMessage = styled.div`
  background-color: #fee;
  color: #c33;
  padding: 10px;
  border-radius: 6px;
  border: 1px solid #fcc;
  margin-bottom: 15px;
  font-size: 14px;
`;

const SuccessMessage = styled.div`
  background-color: #efe;
  color: #363;
  padding: 10px;
  border-radius: 6px;
  border: 1px solid #cfc;
  margin-bottom: 15px;
  font-size: 14px;
`;

const InfoMessage = styled.div`
  background-color: #e7f3ff;
  color: #0969da;
  padding: 10px;
  border-radius: 6px;
  border: 1px solid #b6e3ff;
  margin-bottom: 15px;
  font-size: 14px;
`;



const SubTitle = styled.h2`
  font-size: 1.5rem;
  color: #1177BB;
  font-weight: bold;
  margin-bottom: 15px;
`;



const DeleteButton = styled.button`
  background-color: #dc3545;
  color: white;
  padding: 6px 12px;
  border: none;
  border-radius: 4px;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  transition: background-color 0.3s ease;
  
  &:hover {
    background-color: #c82333;
  }
  
  &:disabled {
    background-color: #cccccc;
    cursor: not-allowed;
  }
`;

const CancelButton = styled.button`
  background-color: #6c757d;
  color: white;
  padding: 12px 24px;
  border: none;
  border-radius: 6px;
  font-size: 16px;
  font-weight: 600;
  cursor: pointer;
  transition: background-color 0.3s ease;
  margin-top: 10px;
  margin-left: 10px;
  
  &:hover {
    background-color: #5a6268;
  }
`;

interface FireStationFormData {
  departmentId: string;
  fireStationName: string;
  fireStationCity: string;
  fireStationSuburb: string;
  fireStationStreetName: string;
  fireStationBuildingNumber: string;
  fireStationTelephone: string;
  fireStationContactName: string;
  fireStationContactRank: string;
  fireStationContactEmail: string;
  fireStationContactTelephone: string;
  numberOfStationStaff: string;
  numberOfStationVehicles: string;
  stationPicture: File | null;
}

interface Department {
  id: number;
  dept_name: string;
  dept_picture_url?: string;
  department_type?: string;
  number_of_fire_stations: number;
  number_of_staff: number;
  number_of_fire_vehicles: number;
  is_default?: boolean;
}

interface DepartmentAllocationInfo {
  departmentId: number;
  departmentName: string;
  stationLimit: number;
  staffLimit: number;
  currentStaffAllocated: number;
  availableStaff: number;
  vehicleLimit: number;
  currentVehiclesAllocated: number;
  availableVehicles: number;
}

interface FireStation {
  id: number;
  department_id: number;
  fire_station_name: string;
  fire_station_city: string;
  fire_station_suburb: string;
  fire_station_street_name: string;
  fire_station_building_number: string;
  fire_station_telephone: string;
  fire_station_contact_name: string;
  fire_station_contact_rank: string;
  fire_station_contact_email: string;
  fire_station_contact_telephone: string;
  number_of_station_staff: number;
  number_of_station_vehicles: number;
  station_image_url: string | null;
  created_at: string;
  department_name?: string;
}

export const RegisterStations: React.FC = () => {
  useNavigate();

  const [stationData, setStationData] = useState<FireStationFormData>({
    departmentId: '',
    fireStationName: '',
    fireStationCity: '',
    fireStationSuburb: '',
    fireStationStreetName: '',
    fireStationBuildingNumber: '',
    fireStationTelephone: '',
    fireStationContactName: '',
    fireStationContactRank: '',
    fireStationContactEmail: '',
    fireStationContactTelephone: '',
    numberOfStationStaff: '0',
    numberOfStationVehicles: '0',
    stationPicture: null
  });

  const [departments, setDepartments] = useState<Department[]>([]);
  const [stations, setStations] = useState<FireStation[]>([]);
  const [departmentAllocationInfo, setDepartmentAllocationInfo] = useState<DepartmentAllocationInfo | null>(null);
  const [stationCount, setStationCount] = useState<{ departmentId: string; count: number } | null>(null);
  const [quotaError, setQuotaError] = useState('');
  const [stationsReady, setStationsReady] = useState(false);
  const [loading, setLoading] = useState(false);
  const [departmentsLoading, setDepartmentsLoading] = useState(false);
  const [_stationsLoading, setStationsLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, boolean>>({});
  const [isEditing, setIsEditing] = useState(false);
  const [editingStationId, setEditingStationId] = useState<number | null>(null);
  const [originalDepartmentId, setOriginalDepartmentId] = useState<string | null>(null);
  const [_deletingIds, setDeletingIds] = useState<Set<number>>(new Set());
  const [_isGeneratingPDF, _setIsGeneratingPDF] = useState(false);
  const [_currentUser, setCurrentUser] = useState<any>(null);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [stationToDelete, _setStationToDelete] = useState<FireStation | null>(null);

  // Load current user
  const loadCurrentUser = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        // Get user profile to get display name
        const { data: profile } = await supabase
          .from('profiles')
          .select('display_name, full_name, first_name, last_name')
          .eq('user_id', user.id)
          .single();
        
        setCurrentUser({
          ...user,
          profile: profile
        });
      }
    } catch (error) {
      console.error('Error loading current user:', error);
    }
  };

  // Load departments on component mount
  useEffect(() => {
    loadCurrentUser();
    loadDepartments();
    loadStations();
  }, []);

  const editLoadedRef = useRef(false);
  useEffect(() => {
    try {
      if (editLoadedRef.current) return;
      const raw = sessionStorage.getItem('editing_station');
      if (raw) {
        const station = JSON.parse(raw) as FireStation;
        setIsEditing(true);
        setEditingStationId(station.id);
        setOriginalDepartmentId(station.department_id?.toString() || null);
        setStationData({
          departmentId: station.department_id?.toString() || '',
          fireStationName: station.fire_station_name || '',
          fireStationCity: station.fire_station_city || '',
          fireStationSuburb: station.fire_station_suburb || '',
          fireStationStreetName: station.fire_station_street_name || '',
          fireStationBuildingNumber: station.fire_station_building_number || '',
          fireStationTelephone: station.fire_station_telephone || '',
          fireStationContactName: station.fire_station_contact_name || '',
          fireStationContactRank: station.fire_station_contact_rank || '',
          fireStationContactEmail: station.fire_station_contact_email || '',
          fireStationContactTelephone: station.fire_station_contact_telephone || '',
          numberOfStationStaff: String(station.number_of_station_staff ?? '0'),
          numberOfStationVehicles: String(station.number_of_station_vehicles ?? '0'),
          stationPicture: null
        });
        setError('');
        setSuccess('');
        editLoadedRef.current = true;
      }
    } catch { /* Best-effort operation; errors are intentionally ignored. */ }
  }, []);

  const loadDepartments = async () => {
    setDepartmentsLoading(true);
    try {
      const { data, error } = await supabase
        .from('02_admin_register_fd1_departments')
        .select('id, dept_name, dept_picture_url, dept_type, number_of_fire_stations, number_of_staff, number_of_fire_vehicles, is_default')
        .order('created_at', { ascending: false });
      if (error) throw error;
      setDepartments(data || []);
    } catch (error: any) {
      console.error('Error loading departments:', error);
      setError(error.message || 'Failed to load departments');
    } finally {
      setDepartmentsLoading(false);
    }
  };

  const loadDepartmentAllocationInfo = useCallback(async (departmentId: string, excludeStationId?: string) => {
    try {
      const deptId = parseInt(departmentId);
      const dept = departments.find(d => d.id === deptId || d.id.toString() === departmentId);
      if (!dept) {
        setDepartmentAllocationInfo(null);
        return;
      }

      const stationLimit = Number(dept.number_of_fire_stations || 0);
      const staffLimit = Number(dept.number_of_staff || 0);
      const vehicleLimit = Number(dept.number_of_fire_vehicles || 0);

      const deptStations = stations.filter(s => s.department_id === deptId && (!excludeStationId || s.id.toString() !== excludeStationId));
      const currentStaffAllocated = deptStations.reduce((sum, s) => sum + Number(s.number_of_station_staff || 0), 0);
      const currentVehiclesAllocated = deptStations.reduce((sum, s) => sum + Number(s.number_of_station_vehicles || 0), 0);

      const availableStaff = Math.max(0, staffLimit - currentStaffAllocated);
      const availableVehicles = Math.max(0, vehicleLimit - currentVehiclesAllocated);

      const info: DepartmentAllocationInfo = {
        departmentId: deptId,
        departmentName: dept.dept_name,
        stationLimit,
        staffLimit,
        currentStaffAllocated,
        availableStaff,
        vehicleLimit,
        currentVehiclesAllocated,
        availableVehicles
      };
      setDepartmentAllocationInfo(info);
    } catch (error) {
      console.error('Allocation info computation failed:', error);
      setDepartmentAllocationInfo(null);
    }
  }, [departments, stations]);

  // Load department allocation info when department is selected
  useEffect(() => {
    if (stationData.departmentId) {
      loadDepartmentAllocationInfo(stationData.departmentId, isEditing && editingStationId !== null ? String(editingStationId) : undefined);
    } else {
      setDepartmentAllocationInfo(null);
    }
  }, [stationData.departmentId, isEditing, editingStationId, loadDepartmentAllocationInfo]);

  useEffect(() => {
    if (isEditing && editingStationId !== null && stationData.departmentId) {
      try { sessionStorage.removeItem('editing_station'); } catch { /* Best-effort operation; errors are intentionally ignored. */ }
    }
  }, [isEditing, editingStationId, stationData.departmentId]);

  useEffect(() => {
    const departmentId = stationData.departmentId;
    setStationCount(null);
    setQuotaError('');
    if (!departmentId || !stationsReady) return;
    let cancelled = false;
    const loadCount = async () => {
      const { count, error } = await supabase.from('02_admin_register_fd3_stations')
        .select('id', { count: 'exact', head: true }).eq('department_id', departmentId);
      if (cancelled) return;
      if (error || count === null) {
        console.error('Error loading station quota:', error);
        setQuotaError('Unable to check the department station quota. Please refresh the page and try again.');
        return;
      }
      setStationCount({ departmentId, count });
    };
    void loadCount().catch(error => {
      if (!cancelled) {
        console.error('Error loading station quota:', error);
        setQuotaError('Unable to check the department station quota. Please refresh the page and try again.');
      }
    });
    return () => { cancelled = true; };
  }, [stationData.departmentId, stations, stationsReady]);

  const selectedDepartment = departments.find(dept => String(dept.id) === stationData.departmentId);
  const quotaReady = !!selectedDepartment && stationCount?.departmentId === stationData.departmentId && stationsReady;
  const quotaReached = quotaReady && isStationQuotaReached(Number(selectedDepartment.number_of_fire_stations || 0), stationCount.count, stationData.departmentId, isEditing ? originalDepartmentId : null);
  const stationFieldsDisabled = areStationFieldsDisabled(quotaReady, quotaReached);

  const loadStations = async () => {
    setStationsReady(false);
    setStationCount(null);
    setStationsLoading(true);
    try {
      const { data, error } = await supabase
        .from('02_admin_register_fd3_stations')
        .select('*')
        .order('created_at', { ascending: false });
      if (error) throw error;
      setStations(data || []);
      setStationsReady(true);
    } catch (error: any) {
      console.error('Error loading stations:', error);
      setError(error.message || 'Failed to load fire stations');
    } finally {
      setStationsLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    // Validate required fields (only departmentId and fireStationName)
    const requiredFields = ['departmentId', 'fireStationName'];
    const errors: Record<string, boolean> = {};
    let hasErrors = false;

    requiredFields.forEach(field => {
      if (!stationData[field as keyof FireStationFormData]) {
        errors[field] = true;
        hasErrors = true;
      }
    });

    if (hasErrors) {
      setFieldErrors(errors);
      setError('Please fill in all required fields.');
      return;
    }

    if (!quotaReady || quotaReached) {
      setError(quotaReached
        ? 'The department has reached its fire station limit. Update the quota in the Fire Department Register before adding another station.'
        : 'The department station quota could not be verified. Please refresh the page and try again.');
      return;
    }

    setLoading(true);
    setError('');
    setSuccess('');

    try {
      const { count, error: countError } = await supabase.from('02_admin_register_fd3_stations')
        .select('id', { count: 'exact', head: true }).eq('department_id', stationData.departmentId);
      if (countError || count === null) throw new Error('Unable to check the department station quota. Please try again.');
      setStationCount({ departmentId: stationData.departmentId, count });
      if (isStationQuotaReached(Number(selectedDepartment.number_of_fire_stations || 0), count, stationData.departmentId, isEditing ? originalDepartmentId : null)) {
        throw new Error('The department has reached its fire station limit. Update the quota in the Fire Department Register before adding another station.');
      }
      if (isEditing && editingStationId) {
        const payload: any = {
          department_id: parseInt(stationData.departmentId),
          fire_station_name: stationData.fireStationName,
          fire_station_city: stationData.fireStationCity,
          fire_station_suburb: stationData.fireStationSuburb,
          fire_station_street_name: stationData.fireStationStreetName,
          fire_station_building_number: stationData.fireStationBuildingNumber,
          fire_station_telephone: stationData.fireStationTelephone,
          fire_station_contact_name: stationData.fireStationContactName,
          fire_station_contact_rank: stationData.fireStationContactRank,
          fire_station_contact_email: stationData.fireStationContactEmail,
          fire_station_contact_telephone: stationData.fireStationContactTelephone,
          number_of_station_staff: parseInt(stationData.numberOfStationStaff || '0'),
          number_of_station_vehicles: parseInt(stationData.numberOfStationVehicles || '0'),
          station_image_url: null
        };
        const { data: updated, error } = await supabase
          .from('02_admin_register_fd3_stations')
          .update(payload)
          .eq('id', editingStationId)
          .select()
          .single();
        if (error) throw new Error(error.message || 'Failed to update fire station');
        if (updated) {
          let successMessage = 'Fire station updated successfully!';
          let menuItemMessage = '';
          
          // Create menu item if user is admin and updating station details
          try {
            // Get the updated station ID from response or use existing
            const stationId = editingStationId || (updated as any)?.id;
            if (stationId && stationData.fireStationName) {
              const menuItemResult = await createMenuItem(
                stationId, 
                stationData.fireStationName, 
                parseInt(stationData.departmentId)
              );
              if (menuItemResult.success) {
                menuItemMessage = ` ${menuItemResult.message}`;
              }
            }
          } catch (menuError: any) {
            console.warn('Menu item creation failed:', menuError.message);
            // Don't fail the entire update if menu creation fails, just warn
            menuItemMessage = ' (Note: Menu item creation failed, but station was updated successfully)';
          }
          
          setSuccess(successMessage + menuItemMessage);
          setIsEditing(false);
          setEditingStationId(null);
          setOriginalDepartmentId(null);
        } else {
          throw new Error('Update failed');
        }
      } else {
        const payload: any = {
          department_id: parseInt(stationData.departmentId),
          fire_station_name: stationData.fireStationName,
          fire_station_city: stationData.fireStationCity,
          fire_station_suburb: stationData.fireStationSuburb,
          fire_station_street_name: stationData.fireStationStreetName,
          fire_station_building_number: stationData.fireStationBuildingNumber,
          fire_station_telephone: stationData.fireStationTelephone,
          fire_station_contact_name: stationData.fireStationContactName,
          fire_station_contact_rank: stationData.fireStationContactRank,
          fire_station_contact_email: stationData.fireStationContactEmail,
          fire_station_contact_telephone: stationData.fireStationContactTelephone,
          number_of_station_staff: parseInt(stationData.numberOfStationStaff || '0'),
          number_of_station_vehicles: parseInt(stationData.numberOfStationVehicles || '0'),
          station_image_url: null
        };
        const { data: inserted, error } = await supabase
          .from('02_admin_register_fd3_stations')
          .insert([payload])
          .select()
          .single();
        if (error) throw new Error(error.message || 'Failed to register fire station');
        if (inserted) {
          setSuccess('Fire station registered successfully!');
        } else {
          throw new Error('Registration failed');
        }
      }

      // Reset file input only, keep department selection
      setStationData(prev => ({
        ...prev,
        fireStationName: '',
        fireStationCity: '',
        fireStationSuburb: '',
        fireStationStreetName: '',
        fireStationBuildingNumber: '',
        fireStationTelephone: '',
        fireStationContactName: '',
        fireStationContactRank: '',
        fireStationContactEmail: '',
        fireStationContactTelephone: '',
        numberOfStationStaff: '0',
        numberOfStationVehicles: '0',
        stationPicture: null
      }));
      
      // Reset file input
      const fileInput = document.getElementById('stationPicture') as HTMLInputElement;
      if (fileInput) fileInput.value = '';
      
      // Refresh stations list and department info
      await loadStations();
    } catch (error: any) {
      setError(error.message || 'An error occurred during registration');
    } finally {
      setLoading(false);
    }
  };

  // Helper function to convert image URL to base64
  

  // Async function to convert logo URL to base64 for PDF
  

  // Function to create menu item for fire station
  const createMenuItem = async (fireStationId: number, stationName: string, departmentId: number) => {
    try {
      // Check if user is admin
      const isAdminUser = await isAdmin();
      if (!isAdminUser) {
        throw new Error('Access denied. Administrator privileges required to create menu items.');
      }

      // Get current user
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        throw new Error('User not authenticated');
      }

      // Get current user's staff record
      const { data: staffData, error: staffError } = await supabase
        .from('staff_basic_info')
        .select('staff_id')
        .eq('user_id', user.id)
        .single();

      if (staffError || !staffData) {
        throw new Error('Staff record not found for current user');
      }

      // Check if menu item already exists for this fire station
      const { data: existingMenuItem } = await supabase
        .from('user_fire_station_menu_items')
        .select('id')
        .eq('fire_station_id', fireStationId)
        .eq('menu_item_name', stationName)
        .eq('is_active', true)
        .single();

      if (existingMenuItem) {
        // Menu item already exists, return success without creating duplicate
        return { success: true, message: 'Menu item already exists for this fire station' };
      }

      // Create menu item
      const { data: menuItemData, error: menuError } = await supabase
        .from('user_fire_station_menu_items')
        .insert({
          fire_station_id: fireStationId,
          menu_item_name: stationName,
          created_by_user_id: user.id,
          created_by_staff_id: staffData.staff_id,
          department_id: departmentId,
          is_active: true,
          display_order: 0
        })
        .select()
        .single();

      if (menuError) {
        throw new Error(`Failed to create menu item: ${menuError.message}`);
      }

      return { 
        success: true, 
        message: `Menu item "${stationName}" created successfully!`,
        menuItemId: menuItemData.id
      };
    } catch (error: any) {
      console.error('Error creating menu item:', error);
      throw error;
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value, files } = e.target as HTMLInputElement;
    
    // Clear field error when user starts typing
    if (fieldErrors[name]) {
      setFieldErrors(prev => ({ ...prev, [name]: false }));
    }
    
    setStationData(prev => ({
      ...prev,
      [name]: files && files[0] ? files[0] : value
    }));
  };

  const handleRefresh = () => {
    setStationData({
      departmentId: '',
      fireStationName: '',
      fireStationCity: '',
      fireStationSuburb: '',
      fireStationStreetName: '',
      fireStationBuildingNumber: '',
      fireStationTelephone: '',
      fireStationContactName: '',
      fireStationContactRank: '',
      fireStationContactEmail: '',
      fireStationContactTelephone: '',
      numberOfStationStaff: '0',
      numberOfStationVehicles: '0',
      stationPicture: null
    });
    setError('');
    setSuccess('');
    setFieldErrors({});
    setDepartmentAllocationInfo(null);
    setIsEditing(false);
    setEditingStationId(null);
    setOriginalDepartmentId(null);

    // Reset file input
    const fileInput = document.getElementById('stationPicture') as HTMLInputElement;
    if (fileInput) fileInput.value = '';
  };

  

  const deleteStation = async (stationId: number, _stationName: string) => {

    setDeletingIds(prev => new Set(prev).add(stationId));
    try {
      const { error } = await supabase
        .from('02_admin_register_fd3_stations')
        .delete()
        .eq('id', stationId);
      if (error) throw new Error(error.message || 'Failed to delete fire station');
      {
        setSuccess('Fire station deleted successfully!');
        await loadStations();
      }
    } catch (error: any) {
      setError(error.message || 'Failed to delete fire station');
    } finally {
      setDeletingIds(prev => {
        const newSet = new Set(prev);
        newSet.delete(stationId);
        return newSet;
      });
    }
  };

  const cancelEdit = () => {
    setIsEditing(false);
    setEditingStationId(null);
    handleRefresh();
  };

  

  return (
    <MainContent aria-label="Main content">
      {/* Header Section */}
      <Section aria-labelledby="stations-title">
        <div style={{ marginTop: '10px' }}>
          <FlexRow>
            <Column style={{ flex: '1', minWidth: '0' }}>
              <Title id="stations-title">
                Register Your Fire Stations Here
              </Title>
              <Divider aria-hidden="true" />
              <Paragraph>
                The Station Registration system provides comprehensive registration
                and management of Emergency Service Fire Stations, facilities, and
                operational locations within the King Fahd International Airport
                Emergency Services network.
              </Paragraph>
            </Column>
            <ImageColumn>
              <HeaderImage src="/images/FireStation2.jpg" alt="Station Registration" />
            </ImageColumn>
          </FlexRow>
        </div>
      </Section>

      {/* Fire Station Registration Form */}
      <Section aria-labelledby="station-registration-form">
        <FormSection>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <SubTitle id="station-registration-form">
              {isEditing ? 'Edit Fire Station' : 'Fire Station Registration Form'}
            </SubTitle>
            <div>
              {isEditing && (
                <CancelButton onClick={cancelEdit} type="button" disabled={loading}>
                  Cancel Edit
                </CancelButton>
              )}
              <RefreshButton onClick={handleRefresh} type="button" disabled={loading}>
                Refresh Form
              </RefreshButton>
            </div>
          </div>
          
          {error && <ErrorMessage>{error}</ErrorMessage>}
          {success && <SuccessMessage>{success}</SuccessMessage>}
          
          {departmentAllocationInfo && quotaReady && departmentAllocationInfo.departmentId.toString() === stationData.departmentId && (
            <InfoMessage>
              Department: <strong>{departmentAllocationInfo.departmentName}</strong><br/>
              Stations - Limit: <strong>{departmentAllocationInfo.stationLimit}</strong> | 
              Current: <strong>{stationCount.count}</strong> |
              Remaining: <strong>{Math.max(0, departmentAllocationInfo.stationLimit - stationCount.count)}</strong><br/>
              Staff - Limit: <strong>{departmentAllocationInfo.staffLimit}</strong> | 
              Allocated: <strong>{departmentAllocationInfo.currentStaffAllocated}</strong> | 
              Available: <strong>{departmentAllocationInfo.availableStaff}</strong><br/>
              Vehicles - Limit: <strong>{departmentAllocationInfo.vehicleLimit}</strong> | 
              Allocated: <strong>{departmentAllocationInfo.currentVehiclesAllocated}</strong> | 
              Available: <strong>{departmentAllocationInfo.availableVehicles}</strong>
            </InfoMessage>
          )}
          {quotaReached && <ErrorMessage role="status">This department has reached its fire station limit. Update the quota in the Fire Department Register to add another station, or select a different department.</ErrorMessage>}
          {quotaError && <ErrorMessage role="alert">{quotaError}</ErrorMessage>}
          {stationData.departmentId && stationsReady && !quotaReady && !quotaError && <InfoMessage role="status">Checking department station quota...</InfoMessage>}

          <FormContainer onSubmit={handleSubmit}>
            {/* Department Selection */}
            <FieldRow>
              <FieldColumn>
                <Label htmlFor="departmentId">Select Department *</Label>
                <Select
                  id="departmentId"
                  name="departmentId"
                  value={stationData.departmentId}
                  onChange={handleInputChange}
                  required
                  $hasError={fieldErrors.departmentId}
                  disabled={departmentsLoading || loading}
                >
                  <option value="">{departmentsLoading ? 'Loading departments...' : 'Select a department'}</option>
                  {departments.map(dept => (
                    <option key={dept.id} value={dept.id}>
                      {dept.dept_name} {dept.is_default ? '(Default)' : ''} (Limit: {dept.number_of_fire_stations} stations)
                    </option>
                  ))}
                </Select>
              </FieldColumn>
            </FieldRow>

            <StationFields disabled={stationFieldsDisabled || loading}>
            {/* Station Basic Information */}
            <ThreeColumnRow>
              <FieldColumn>
                <Label htmlFor="fireStationName">Fire Station Name *</Label>
                <Input
                  type="text"
                  id="fireStationName"
                  name="fireStationName"
                  value={stationData.fireStationName}
                  onChange={handleInputChange}
                  required
                  placeholder="Enter fire station name"
                  $hasError={fieldErrors.fireStationName}
                />
              </FieldColumn>
              <FieldColumn>
                <Label htmlFor="fireStationCity">Fire Station City</Label>
                <Input
                  type="text"
                  id="fireStationCity"
                  name="fireStationCity"
                  value={stationData.fireStationCity}
                  onChange={handleInputChange}
                  placeholder="Enter city"
                  $hasError={fieldErrors.fireStationCity}
                />
              </FieldColumn>
              <FieldColumn>
                <Label htmlFor="fireStationSuburb">Fire Station Suburb</Label>
                <Input
                  type="text"
                  id="fireStationSuburb"
                  name="fireStationSuburb"
                  value={stationData.fireStationSuburb}
                  onChange={handleInputChange}
                  placeholder="Enter suburb"
                  $hasError={fieldErrors.fireStationSuburb}
                />
              </FieldColumn>
            </ThreeColumnRow>
            
            <ThreeColumnRow>
              <FieldColumn>
                <Label htmlFor="fireStationStreetName">Fire Station Street Name</Label>
                <Input
                  type="text"
                  id="fireStationStreetName"
                  name="fireStationStreetName"
                  value={stationData.fireStationStreetName}
                  onChange={handleInputChange}
                  placeholder="Enter street name"
                  $hasError={fieldErrors.fireStationStreetName}
                />
              </FieldColumn>
              <FieldColumn>
                <Label htmlFor="fireStationBuildingNumber">Fire Station Street/Building #</Label>
                <Input
                  type="text"
                  id="fireStationBuildingNumber"
                  name="fireStationBuildingNumber"
                  value={stationData.fireStationBuildingNumber}
                  onChange={handleInputChange}
                  placeholder="Enter building number"
                  $hasError={fieldErrors.fireStationBuildingNumber}
                />
              </FieldColumn>
              <FieldColumn>
                <Label htmlFor="fireStationTelephone">Fire Station Telephone #</Label>
                <Input
                  type="tel"
                  id="fireStationTelephone"
                  name="fireStationTelephone"
                  value={stationData.fireStationTelephone}
                  onChange={handleInputChange}
                  placeholder="Enter telephone number"
                  $hasError={fieldErrors.fireStationTelephone}
                />
              </FieldColumn>
            </ThreeColumnRow>

            {/* Contact Information */}
            <ThreeColumnRow>
              <FieldColumn>
                <Label htmlFor="fireStationContactName">Fire Station Contact Name</Label>
                <Input
                  type="text"
                  id="fireStationContactName"
                  name="fireStationContactName"
                  value={stationData.fireStationContactName}
                  onChange={handleInputChange}
                  placeholder="Enter contact name"
                  $hasError={fieldErrors.fireStationContactName}
                />
              </FieldColumn>
              <FieldColumn>
                <Label htmlFor="fireStationContactRank">Fire Station Contact Rank</Label>
                <Input
                  type="text"
                  id="fireStationContactRank"
                  name="fireStationContactRank"
                  value={stationData.fireStationContactRank}
                  onChange={handleInputChange}
                  placeholder="Enter contact rank"
                  $hasError={fieldErrors.fireStationContactRank}
                />
              </FieldColumn>
              <FieldColumn>
                <Label htmlFor="fireStationContactEmail">Fire Station Contact Email</Label>
                <Input
                  type="email"
                  id="fireStationContactEmail"
                  name="fireStationContactEmail"
                  value={stationData.fireStationContactEmail}
                  onChange={handleInputChange}
                  placeholder="Enter email address"
                  $hasError={fieldErrors.fireStationContactEmail}
                />
              </FieldColumn>
            </ThreeColumnRow>

            <ThreeColumnRow>
              <FieldColumn>
                <Label htmlFor="fireStationContactTelephone">Fire Station Contact Telephone #</Label>
                <Input
                  type="tel"
                  id="fireStationContactTelephone"
                  name="fireStationContactTelephone"
                  value={stationData.fireStationContactTelephone}
                  onChange={handleInputChange}
                  placeholder="Enter contact telephone number"
                  $hasError={fieldErrors.fireStationContactTelephone}
                />
              </FieldColumn>
              <FieldColumn>
                <Label htmlFor="numberOfStationStaff">Number of Station Staff</Label>
                <Input
                  type="number"
                  id="numberOfStationStaff"
                  name="numberOfStationStaff"
                  value={stationData.numberOfStationStaff}
                  onChange={handleInputChange}
                  placeholder="Enter number of staff"
                  min="0"
                  max={departmentAllocationInfo?.availableStaff || 999}
                  $hasError={fieldErrors.numberOfStationStaff}
                />
                {departmentAllocationInfo && (
                  <small style={{ color: '#666', fontSize: '12px' }}>
                    Available: {departmentAllocationInfo.availableStaff} staff
                  </small>
                )}
              </FieldColumn>
              <FieldColumn>
                <Label htmlFor="numberOfStationVehicles">Number of Station Vehicles</Label>
                <Input
                  type="number"
                  id="numberOfStationVehicles"
                  name="numberOfStationVehicles"
                  value={stationData.numberOfStationVehicles}
                  onChange={handleInputChange}
                  placeholder="Enter number of vehicles"
                  min="0"
                  max={departmentAllocationInfo?.availableVehicles || 999}
                  $hasError={fieldErrors.numberOfStationVehicles}
                />
                {departmentAllocationInfo && (
                  <small style={{ color: '#666', fontSize: '12px' }}>
                    Available: {departmentAllocationInfo.availableVehicles} vehicles
                  </small>
                )}
              </FieldColumn>
            </ThreeColumnRow>
            
            <FieldRow>
              <FieldColumn>
                <Label htmlFor="stationPicture">Station Picture Upload</Label>
                <FileInput
                  type="file"
                  id="stationPicture"
                  name="stationPicture"
                  onChange={handleInputChange}
                  accept="image/*"
                />
              </FieldColumn>
            </FieldRow>
            </StationFields>

            <div style={{ marginTop: '20px' }}>
              <SubmitButton 
                type="submit" 
                disabled={loading || stationFieldsDisabled}
              >
                {loading ? (isEditing ? 'Updating...' : 'Registering...') : (isEditing ? 'Update Fire Station' : 'Register Fire Station')}
              </SubmitButton>
            </div>
          </FormContainer>
        </FormSection>
      </Section>

      


      {showDeleteModal && stationToDelete && (
        <div style={{ position: 'fixed', top: 0, left: 0, width: '100%', height: '100%', background: 'rgba(0,0,0,0.6)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 3000 }} onClick={(e) => { if (e.target === e.currentTarget) setShowDeleteModal(false); }}>
          <div style={{ background: '#fff', borderRadius: '10px', width: '92%', maxWidth: '560px', boxShadow: '0 8px 24px rgba(0,0,0,0.15)', padding: '22px' }}>
            <div style={{ color: '#1177BB', fontSize: '1.4rem', fontWeight: 700, marginBottom: '10px' }}>Delete Fire Station</div>
            <div style={{ fontSize: '14px', color: '#333' }}>
              Are you sure you want to delete "{stationToDelete.fire_station_name}"?
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '16px' }}>
              <DeleteButton onClick={() => { setShowDeleteModal(false); deleteStation(stationToDelete.id, stationToDelete.fire_station_name); }}>Delete</DeleteButton>
              <CancelButton onClick={() => setShowDeleteModal(false)}>Cancel</CancelButton>
            </div>
          </div>
        </div>
      )}
    </MainContent>
  );
};
  // Remove previously stored PDFs to free sessionStorage space
  
