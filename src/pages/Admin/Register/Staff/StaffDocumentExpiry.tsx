import React, { useState, useEffect, useRef } from 'react';
import styled from 'styled-components';
import { usePageImage } from '../../../../hooks/usePageImage';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../../../../lib/supabase';
import { useAuth } from '../../../../contexts/AuthContext';
import { getPDFLogo } from '../../../../utils/companyLogo';
import { formatStaffHeadingInfo } from './loadStaffHeadingInfo';
import { createDocumentRecordsPdf } from './documentRecordsPdf';
import { getDocumentAttachmentPath, getDocumentExpiryDate, getDocumentExpiryStatus, getDocumentFieldType, getDocumentImageColumns, getDocumentImagePath, getDocumentKeyDetails, getDocumentSubtypeOptions, isPdfDocumentAttachment, isValidDocumentAttachment, updateSubtypeSelection } from './documentTypeDetails';
import type { DocumentSubtypeOption, DocumentTypeOption } from './documentTypeDetails';

const MainContent = styled.main`
  margin: 10px;
  font-family: 'Segoe UI Variable Display', 'Poppins', Arial, sans-serif;
  font-size: 112.5%;
`;

const Section = styled.section`
  margin-bottom: 2rem;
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

const FlexRow = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  gap: 20px;
  @media (max-width: 768px) { flex-direction: column; }
`;

const Column = styled.div<{ $width?: string }>`
  width: ${props => props.$width || '48%'};
  vertical-align: top;
  text-align: left;
  @media (max-width: 768px) { width: 100% !important; }
`;

const ImageColumn = styled.div`
  width: 200px;
  display: flex;
  justify-content: center;
  align-items: flex-start;
  @media (max-width: 768px) {
    width: 100% !important;
    justify-content: center;
    margin-top: 20px;
  }
`;

const HeaderImage = styled.img`
  width: 200px;
  height: auto;
  max-width: 200px;
  border-radius: 8px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
`;

const ImagePlaceholder = styled.div`
  width: 200px;
  height: 160px;
  background: #f5f5f5;
  border-radius: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #666;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
`;

const FormSection = styled.div`
  margin-bottom: 3rem;
  padding: 20px;
  border: 1px solid #e0e0e0;
  border-radius: 8px;
  background-color: #fafafa;
`;

const FormContainer = styled.form`
  display: flex;
  flex-direction: column;
  gap: 15px;
  margin-top: 15px;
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

const InlineSelect = styled.div`
  display: flex;
  align-items: center;
  gap: 12px;

  select { flex: 1; min-width: 0; }
  button { align-self: center; flex-shrink: 0; }
`;

const DocumentFieldsLayout = styled.div<{ $showPhoto: boolean }>`
  display: grid;
  grid-template-columns: ${props => props.$showPhoto ? 'minmax(0, 1fr) minmax(200px, 280px)' : 'minmax(0, 1fr)'};
  gap: 24px;
  align-items: start;

  @media (max-width: 768px) { grid-template-columns: 1fr; }
`;

const DocumentFields = styled.div`
  ${FieldRow} {
    flex-direction: column;
    gap: 15px;
  }
  ${FieldColumn}:empty { display: none; }
`;

const PermitFields = styled.div`
  display: flex;
  flex-direction: column;
  gap: 15px;
`;

const PermitPhoto = styled.div`
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-width: 0;
  font-size: 13px;
  color: #555;
`;

const PermitPhotoPreview = styled.div`
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 180px;
  overflow: hidden;
  border: 1px dashed #9ab5c7;
  border-radius: 8px;
  background: #f1f7fa;
  text-align: center;
  color: #55707f;

  img { display: block; max-width: 100%; max-height: 260px; object-fit: contain; }
  iframe { display: block; width: 100%; height: 300px; border: 0; }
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
  
  &:hover {
    background-color: #0f5c99;
  }
  
  &:disabled {
    background-color: #cccccc;
    cursor: not-allowed;
  }
`;

const SaveAndNextButton = styled.button`
  background-color: #28a745;
  color: white;
  padding: 12px 24px;
  border: none;
  border-radius: 6px;
  font-size: 16px;
  font-weight: 600;
  cursor: pointer;
  transition: background-color 0.3s ease;
  margin-left: 15px;
  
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





const WarningBox = styled.div`
  background-color: #fff8e1;
  border-left: 4px solid #f5a623;
  padding: 12px;
  margin-bottom: 20px;
  border-radius: 4px;
  font-size: 14px;
  color: #856404;
`;

const FormHeading = styled.h2`
  font-size: 1.3rem;
  color: #1177BB;
  font-weight: 600;
  margin-bottom: 20px;
  padding-bottom: 10px;
  border-bottom: 2px solid #FF9900;
`;

const Select = styled.select<{ $hasError?: boolean }>`
  padding: 10px 12px;
  border: 2px solid ${props => props.$hasError ? '#e74c3c' : '#e0e0e0'};
  border-radius: 6px;
  font-size: 14px;
  font-family: inherit;
  transition: border-color 0.3s ease;
  background-color: white;
  cursor: pointer;
  
  &:focus {
    outline: none;
    border-color: ${props => props.$hasError ? '#e74c3c' : '#1177BB'};
    box-shadow: 0 0 0 3px ${props => props.$hasError ? 'rgba(231, 76, 60, 0.1)' : 'rgba(17, 119, 187, 0.1)'};
  }
  
  &:disabled {
    background-color: #f5f5f5;
    cursor: not-allowed;
  }
`;

const OptionsLink = styled.button`
  align-self: flex-start;
  padding: 0;
  border: 0;
  background: none;
  color: #1177BB;
  text-decoration: underline;
  cursor: pointer;
  font: inherit;
  font-size: 14px;
`;

const OptionsDialog = styled.dialog`
  width: min(700px, calc(100% - 32px));
  max-height: 90vh;
  overflow-y: auto;
  padding: 24px;
  border: 1px solid #e0e0e0;
  border-radius: 12px;
  background: white;
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.25);

  &::backdrop {
    background: rgba(0, 0, 0, 0.8);
  }
`;

const OptionsHeader = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 16px;
  margin-bottom: 18px;
  border-bottom: 2px solid #e0e0e0;
`;

const CloseOptionsButton = styled.button`
  border: 0;
  background: none;
  color: #666;
  cursor: pointer;
  font-size: 24px;
  padding: 5px;

  &:disabled {
    cursor: not-allowed;
    opacity: 0.5;
  }
`;

const OptionsTableContainer = styled.div`
  margin-top: 24px;
  overflow: hidden;
  border: 1px solid #dce5eb;
  border-radius: 8px;
`;

const OptionsTable = styled.table`
  width: 100%;
  border-collapse: collapse;
  table-layout: fixed;
  font-size: 14px;

  th, td {
    padding: 12px 16px;
    text-align: left;
  }

  th {
    background: #1177BB;
    color: white;
    font-weight: 600;
  }

  th:last-child, td:last-child:not(:only-child) {
    width: 110px;
    text-align: center;
  }

  td {
    border-top: 1px solid #e8edf1;
    color: #333;
    overflow-wrap: anywhere;
  }

  tbody tr:hover {
    background: #f5f9fc;
  }

  @media (max-width: 480px) {
    th, td { padding: 10px 12px; }
    th:last-child, td:last-child:not(:only-child) { width: 85px; }
  }
`;

const OptionEditButton = styled.button`
  min-width: 64px;
  padding: 7px 12px;
  border: 1px solid #1177BB;
  border-radius: 5px;
  background: white;
  color: #1177BB;
  font: inherit;
  font-weight: 600;
  cursor: pointer;

  &:hover:not(:disabled) {
    background: #eaf4fb;
  }

  &:focus-visible {
    outline: 3px solid rgba(17, 119, 187, 0.35);
    outline-offset: 2px;
  }

  &:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }
`;

const DocumentsListSection = styled.div`
  margin-bottom: 2rem;
  padding: 20px;
  border: 1px solid #e0e0e0;
  border-radius: 8px;
  background-color: #fafafa;
`;

const DocumentsTable = styled.table`
  width: 100%;
  border-collapse: collapse;
  margin-top: 15px;
  background-color: white;
  border-radius: 6px;
  overflow: hidden;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
`;

const TableHeader = styled.th`
  background-color: #1177BB;
  color: white;
  padding: 12px;
  text-align: left;
  font-weight: 600;
  font-size: 14px;
  border-bottom: 2px solid #0f5c99;
`;

const TableRow = styled.tr`
  border-bottom: 1px solid #e0e0e0;
  
  &:hover {
    background-color: #f5f5f5;
  }
  
  &:last-child {
    border-bottom: none;
  }
`;

const TableCell = styled.td`
  padding: 12px;
  font-size: 14px;
  color: #333;
`;

const StatusBadge = styled.span<{ $color: string }>`
  display: inline-block;
  padding: 4px 12px;
  border-radius: 12px;
  font-size: 12px;
  font-weight: 600;
  color: white;
  background-color: ${props => props.$color};
`;

const ActionButton = styled.button`
  padding: 6px 12px;
  margin-right: 8px;
  border: none;
  border-radius: 4px;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.3s ease;
  
  &:hover {
    transform: translateY(-1px);
    box-shadow: 0 2px 4px rgba(0, 0, 0, 0.2);
  }
  
  &:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }
`;

const EditButton = styled(ActionButton)`
  background-color: #1177BB;
  color: white;
  
  &:hover {
    background-color: #0f5c99;
  }
`;

const DeleteButton = styled(ActionButton)`
  background-color: #e74c3c;
  color: white;
  
  &:hover {
    background-color: #c0392b;
  }
`;

const AddButton = styled.button`
  background-color: #27ae60;
  color: white;
  padding: 10px 20px;
  border: none;
  border-radius: 6px;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  transition: background-color 0.3s ease;
  margin-bottom: 15px;
  
  &:hover {
    background-color: #229954;
  }
`;

const CancelButton = styled.button`
  background-color: #95a5a6;
  color: white;
  padding: 12px 24px;
  border: none;
  border-radius: 6px;
  font-size: 16px;
  font-weight: 600;
  cursor: pointer;
  transition: background-color 0.3s ease;
  margin-left: 10px;
  
  &:hover {
    background-color: #7f8c8d;
  }
`;

const EmptyMessage = styled.div`
  text-align: center;
  padding: 30px;
  color: #7f8c8d;
  font-size: 14px;
  background-color: white;
  border-radius: 6px;
  margin-top: 15px;
`;


type OptionCategory = 'document' | 'visa' | 'license';
interface NamedOption { id: number; name: string; }

interface DocumentFormData {
  documentType: string;
  documentNumber: string;
  otherExpiryDate: string;
  passportNumber: string;
  passportExpiryDate: string;
  visaType: string;
  visaExpiryDate: string;
  nationalIdExpiryDate: string;
  drivingLicenseType: string;
  drivingLicenseExpiryDate: string;
  securityAccessPermitExpiryDate: string;
  aerodromeDrivingPermitExpiryDate: string;
  aerodromePermitNumber: string;
  medicalFitnessExpiryDate: string;
}

interface DocumentRecord {
  document_id: number;
  staff_id: number;
  document_type: string;
  document_number?: string | null;
  document_image_path?: string | null;
  other_expiry_date?: string;
  passport_number?: string;
  passport_expiry_date?: string;
  visa_type?: string;
  visa_expiry_date?: string;
  national_id_expiry_date?: string;
  driving_license_type?: string;
  driving_license_expiry_date?: string;
  security_access_permit_expiry_date?: string;
  aerodrome_driving_permit_expiry_date?: string;
  aerodrome_permit_number?: string;
  aerodrome_permit_image_path?: string | null;
  medical_fitness_expiry_date?: string;
  created_at: string;
  updated_at: string;
}

const getFunctionErrorMessage = async (error: unknown, fallback: string): Promise<string> => {
  if (typeof error === 'object' && error !== null && 'context' in error && error.context instanceof Response) {
    try {
      const payload = await error.context.clone().json() as {
        error?: { message?: unknown };
        message?: unknown;
      };
      if (typeof payload.error?.message === 'string') return payload.error.message;
      if (typeof payload.message === 'string') return payload.message;
    } catch (parseError) {
      console.error('Failed to parse document Edge Function error response:', parseError);
    }
  }

  return error instanceof Error ? error.message : fallback;
};

export const StaffDocumentExpiry: React.FC = () => {
  const navigate = useNavigate();
  const { userProfile } = useAuth();
  const { imageUrl, loading: imageLoading } = usePageImage('staff', '/images/Staff.png');
  const [formData, setFormData] = useState<DocumentFormData>({
    documentType: '',
    documentNumber: '',
    otherExpiryDate: '',
    passportNumber: '',
    passportExpiryDate: '',
    visaType: '',
    visaExpiryDate: '',
    nationalIdExpiryDate: '',
    drivingLicenseType: '',
    drivingLicenseExpiryDate: '',
    securityAccessPermitExpiryDate: '',
    aerodromeDrivingPermitExpiryDate: '',
    aerodromePermitNumber: '',
    medicalFitnessExpiryDate: ''
  });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [staffId, setStaffId] = useState<number | null>(null);
  const [_employeeNumber, setEmployeeNumber] = useState<string>('');
  const [isEditing, setIsEditing] = useState(false);
  const [editingDocumentId, setEditingDocumentId] = useState<number | null>(null);
  const [basicInfoCompleted, setBasicInfoCompleted] = useState(false);
  const [staffInfo, setStaffInfo] = useState<{ name: string; employeeNumber: string } | null>(null);
  const [staffInfoError, setStaffInfoError] = useState('');
  const [_staffInfoLoading, setStaffInfoLoading] = useState(true);
  const [documentRecords, setDocumentRecords] = useState<DocumentRecord[]>([]);
  const [loadingRecords, setLoadingRecords] = useState(false);
  const [recordsLoadFailed, setRecordsLoadFailed] = useState(false);
  const [printingPdf, setPrintingPdf] = useState(false);
  const [pdfError, setPdfError] = useState('');
  const [permitImagePath, setPermitImagePath] = useState<string | null>(null);
  const [permitImageFile, setPermitImageFile] = useState<File | null>(null);
  const [permitImagePreview, setPermitImagePreview] = useState('');
  const [permitImageError, setPermitImageError] = useState('');
  const [invalidPermitImage, setInvalidPermitImage] = useState(false);
  const [documentTypes, setDocumentTypes] = useState<DocumentTypeOption[]>([]);
  const [typesLoading, setTypesLoading] = useState(true);
  const [typesError, setTypesError] = useState('');
  const [subtypeOptions, setSubtypeOptions] = useState<DocumentSubtypeOption[]>([]);
  const [subtypesLoading, setSubtypesLoading] = useState(true);
  const [subtypesError, setSubtypesError] = useState('');
  const [optionsOpen, setOptionsOpen] = useState(false);
  const [optionCategory, setOptionCategory] = useState<OptionCategory>('document');
  const optionsDialogRef = useRef<HTMLDialogElement>(null);
  const [optionError, setOptionError] = useState('');
  const [optionName, setOptionName] = useState('');
  const [editingOption, setEditingOption] = useState<NamedOption | null>(null);
  const [optionSaving, setOptionSaving] = useState(false);
  const [optionMessage, setOptionMessage] = useState('');
  const selectedFieldType = getDocumentFieldType(documentTypes, formData.documentType);
  const optionLabel = optionCategory === 'document' ? 'Document Type' : optionCategory === 'visa' ? 'Visa Type' : 'License Type';
  const displayedOptions: NamedOption[] = optionCategory === 'document' ? documentTypes : getDocumentSubtypeOptions(subtypeOptions, optionCategory);
  const optionsLoading = optionCategory === 'document' ? typesLoading : subtypesLoading;
  const optionsLoadError = optionCategory === 'document' ? typesError : subtypesError;

  const loadDocumentTypes = async () => {
    setTypesLoading(true);
    setTypesError('');
    try {
      const { data, error: loadError } = await supabase
        .from('staff_document_types')
        .select('id, name, field_type')
        .order('name');
      if (loadError) throw loadError;
      setDocumentTypes(data);
    } catch (loadError) {
      console.error('Error loading document types:', loadError);
      setTypesError('Unable to load document types. Please try again.');
    } finally {
      setTypesLoading(false);
    }
  };

  const loadSubtypes = async () => {
    setSubtypesLoading(true);
    setSubtypesError('');
    try {
      const { data, error: loadError } = await supabase.from('staff_document_subtypes').select('id, category, name').order('name');
      if (loadError) throw loadError;
      setSubtypeOptions(data);
    } catch (loadError) {
      console.error('Error loading visa and license types:', loadError);
      setSubtypesError('Unable to load visa and license types. Please try again.');
    } finally {
      setSubtypesLoading(false);
    }
  };

  const openOptions = (category: OptionCategory) => {
    setOptionCategory(category);
    setEditingOption(null);
    setOptionName('');
    setOptionError('');
    setOptionMessage('');
    setOptionsOpen(true);
  };

  useEffect(() => {
    void loadDocumentTypes();
    void loadSubtypes();
  }, []);

  useEffect(() => {
    let cancelled = false;
    setPermitImagePreview('');
    if (permitImageFile) {
      const objectUrl = URL.createObjectURL(permitImageFile);
      setPermitImagePreview(objectUrl);
      return () => URL.revokeObjectURL(objectUrl);
    }
    if (permitImagePath) {
      const loadImage = async () => {
        try {
          const { data, error } = await supabase.storage.from('staff-permit-images').createSignedUrl(permitImagePath, 3600);
          if (error) throw error;
          if (!cancelled) setPermitImagePreview(data.signedUrl);
        } catch (imageError) {
          if (!cancelled) {
            console.error('Error loading document attachment:', imageError);
            setPermitImageError('Unable to load the saved document attachment. Please check your connection and permissions.');
          }
        }
      };
      void loadImage();
    }
    return () => { cancelled = true; };
  }, [permitImageFile, permitImagePath]);

  useEffect(() => {
    const dialog = optionsDialogRef.current;
    if (!dialog) return;
    if (optionsOpen && !dialog.open) dialog.showModal();
    if (!optionsOpen && dialog.open) dialog.close();
  }, [optionsOpen]);

  const handleSaveOption = async (e: React.FormEvent) => {
    e.preventDefault();
    const name = optionName.trim();
    if (!name) {
      setOptionError(`Enter a ${optionLabel.toLowerCase()} name.`);
      return;
    }
    setOptionSaving(true);
    setOptionError('');
    setOptionMessage('');
    try {
      if (optionCategory === 'document') {
        const query = supabase.from('staff_document_types');
        const result = editingOption
          ? await query.update({ name }).eq('id', editingOption.id).eq('name', editingOption.name).select('id, name, field_type').maybeSingle()
          : await query.insert({ name }).select('id, name, field_type').single();
        if (result.error) throw result.error;
        if (!result.data) throw new Error('The document type has changed. Reload the options and try again.');
        const saved = result.data;
        setDocumentTypes(previous => [...previous.filter(type => type.id !== saved.id), saved].sort((a, b) => a.name.localeCompare(b.name)));
        if (editingOption) {
          setFormData(previous => previous.documentType === editingOption.name ? { ...previous, documentType: saved.name } : previous);
          setDocumentRecords(previous => previous.map(record => record.document_type === editingOption.name ? { ...record, document_type: saved.name } : record));
        } else {
          setFormData(previous => previous.documentType ? previous : { ...previous, documentType: saved.name });
        }
      } else {
        const query = supabase.from('staff_document_subtypes');
        const result = editingOption
          ? await query.update({ name }).eq('id', editingOption.id).eq('category', optionCategory).eq('name', editingOption.name).select('id, category, name').maybeSingle()
          : await query.insert({ name, category: optionCategory }).select('id, category, name').single();
        if (result.error) throw result.error;
        if (!result.data) throw new Error('The option has changed. Reload the options and try again.');
        const saved: DocumentSubtypeOption = result.data;
        const field = optionCategory === 'visa' ? 'visaType' : 'drivingLicenseType';
        const recordField = optionCategory === 'visa' ? 'visa_type' : 'driving_license_type';
        setSubtypeOptions(previous => [...previous.filter(item => item.id !== saved.id), saved].sort((a, b) => a.name.localeCompare(b.name)));
        setFormData(previous => ({ ...previous, [field]: updateSubtypeSelection(previous[field], editingOption?.name ?? null, saved.name) }));
        if (editingOption) {
          setDocumentRecords(previous => previous.map(record => record[recordField] === editingOption.name ? { ...record, [recordField]: saved.name } : record));
        }
      }
      setOptionName('');
      setEditingOption(null);
      setOptionMessage(`${optionLabel} ${editingOption ? 'updated' : 'added'} successfully.`);
    } catch (saveError) {
      console.error(`Error saving ${optionLabel.toLowerCase()}:`, saveError);
      const message = typeof saveError === 'object' && saveError !== null && 'message' in saveError && typeof saveError.message === 'string'
        ? saveError.message : 'Check for duplicate names and try again.';
      setOptionError(`Unable to save ${optionLabel.toLowerCase()}: ${message}`);
    } finally {
      setOptionSaving(false);
    }
  };

  useEffect(() => {
    const storedStaffId = sessionStorage.getItem('current_staff_id');
    const storedEmployeeNumber = sessionStorage.getItem('current_employee_number');
    const basicCompleted = sessionStorage.getItem('basic_info_completed') === 'true';
    
    setBasicInfoCompleted(basicCompleted);
    
    if (!storedStaffId) {
      if (basicCompleted) setStaffInfoError('No staff member is selected. Please select a staff member and try again.');
      setStaffInfoLoading(false);
      return;
    }

    setStaffId(parseInt(storedStaffId));
    setEmployeeNumber(storedEmployeeNumber || '');
    loadStaffInfo(parseInt(storedStaffId));
    loadAllDocuments(parseInt(storedStaffId));
  }, [navigate]);

  const loadStaffInfo = async (staffId: number) => {
    setStaffInfoLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke('staff-multi-form-crud', {
        method: 'POST',
        body: {
          action: 'read',
          table: '02_admin_staff_1_registration',
          staff_id: staffId
        }
      });

      if (error) throw error;
      if (!data?.data) throw new Error('Staff registration not found');

      setStaffInfo(formatStaffHeadingInfo(data.data));
    } catch (error) {
      console.error('Error loading staff info:', error);
      setStaffInfoError('Unable to load staff information. Please check the selected staff member and try again.');
    } finally {
      setStaffInfoLoading(false);
    }
  };

  const loadAllDocuments = async (staffId: number) => {
    setLoadingRecords(true);
    setRecordsLoadFailed(true);
    try {
      const { data, error } = await supabase.functions.invoke('staff-multi-form-crud', {
        method: 'POST',
        body: {
          action: 'list',
          table: '02_admin_staff_3_permits',
          staff_id: staffId
        }
      });

      if (error) {
        console.error('Error loading documents:', error);
        setError('Failed to load document records');
        return;
      }

      if (data?.data) {
        // Create a deep copy to ensure each record has its own reference
        const uniqueRecords = data.data.map((record: DocumentRecord) => ({
          ...record,
          // Ensure all properties have their own references
          document_id: record.document_id,
          staff_id: record.staff_id,
          document_type: record.document_type || '',
          passport_number: record.passport_number || null,
          passport_expiry_date: record.passport_expiry_date || null,
          visa_type: record.visa_type || null,
          visa_expiry_date: record.visa_expiry_date || null,
          national_id_expiry_date: record.national_id_expiry_date || null,
          driving_license_type: record.driving_license_type || null,
          driving_license_expiry_date: record.driving_license_expiry_date || null,
          security_access_permit_expiry_date: record.security_access_permit_expiry_date || null,
          aerodrome_driving_permit_expiry_date: record.aerodrome_driving_permit_expiry_date || null,
          medical_fitness_expiry_date: record.medical_fitness_expiry_date || null,
          created_at: record.created_at || new Date().toISOString(),
          updated_at: record.updated_at || new Date().toISOString()
        }));
        setDocumentRecords(uniqueRecords);
      } else {
        setDocumentRecords([]);
      }
      setRecordsLoadFailed(false);
    } catch (error: any) {
      console.error('Error loading documents:', error);
      setError('Failed to load document records');
    } finally {
      setLoadingRecords(false);
    }
  };

  const handleEditDocument = (record: DocumentRecord) => {
    console.log('Editing document record:', record);
    console.log('Current document records before edit:', documentRecords);
    
    // Create a completely isolated copy of the form data
    setFormData({
      documentType: record.document_type || '',
      documentNumber: record.document_number || '',
      otherExpiryDate: record.other_expiry_date || '',
      passportNumber: record.passport_number || '',
      passportExpiryDate: record.passport_expiry_date || '',
      visaType: record.visa_type || '',
      visaExpiryDate: record.visa_expiry_date || '',
      nationalIdExpiryDate: record.national_id_expiry_date || '',
      drivingLicenseType: record.driving_license_type || '',
      drivingLicenseExpiryDate: record.driving_license_expiry_date || '',
      securityAccessPermitExpiryDate: record.security_access_permit_expiry_date || '',
      aerodromeDrivingPermitExpiryDate: record.aerodrome_driving_permit_expiry_date || '',
      aerodromePermitNumber: record.aerodrome_permit_number || '',
      medicalFitnessExpiryDate: record.medical_fitness_expiry_date || ''
    });
    setPermitImagePath(getDocumentImagePath(record));
    setPermitImageFile(null);
    setPermitImageError('');
    setInvalidPermitImage(false);
    setIsEditing(true);
    setEditingDocumentId(record.document_id);
    window.scrollTo({ top: document.getElementById('document-form')?.offsetTop || 0, behavior: 'smooth' });
  };

  const handleCancelEdit = () => {
    // Create a completely new form data object to ensure no shared references
    setFormData({
      documentType: '',
      documentNumber: '',
      otherExpiryDate: '',
      passportNumber: '',
      passportExpiryDate: '',
      visaType: '',
      visaExpiryDate: '',
      nationalIdExpiryDate: '',
      drivingLicenseType: '',
      drivingLicenseExpiryDate: '',
      securityAccessPermitExpiryDate: '',
      aerodromeDrivingPermitExpiryDate: '',
      aerodromePermitNumber: '',
      medicalFitnessExpiryDate: ''
    });
    setPermitImagePath(null);
    setPermitImageFile(null);
    setPermitImageError('');
    setInvalidPermitImage(false);
    setIsEditing(false);
    setEditingDocumentId(null);
  };

  const removePermitImage = async (path: string): Promise<boolean> => {
    try {
      const { error } = await supabase.storage.from('staff-permit-images').remove([path]);
      if (error) throw error;
      return true;
    } catch (removeError) {
      console.error('Error removing document attachment:', removeError);
      return false;
    }
  };

  const handleDeleteDocument = async (documentId: number, documentType: string) => {
    const record = documentRecords.find(item => item.document_id === documentId);
    const imagePath = record ? getDocumentImagePath(record) : null;
    if (!window.confirm(`Are you sure you want to delete this ${documentType}?`)) {
      return;
    }

    setLoading(true);
    setError('');
    setSuccess('');

    try {
      if (!staffId) {
        throw new Error('Staff ID not found. Please select a staff member first.');
      }

      const { data, error } = await supabase
        .from('02_admin_staff_3_permits')
        .delete()
        .eq('document_id', documentId)
        .eq('staff_id', staffId)
        .select('document_id');

      if (error) throw new Error(error.message || 'Failed to delete document');
      if (!data?.length) throw new Error('The selected document could not be found for this staff member.');

      if (imagePath && !(await removePermitImage(imagePath))) {
        setError('Document deleted, but its attachment could not be removed from storage.');
      }
      setSuccess(`${documentType} deleted successfully!`);
      // Reload the data to ensure we get fresh records with unique references
      if (staffId) {
        loadAllDocuments(staffId);
      }
      
      // If we were editing this document, reset the form
      if (editingDocumentId === documentId) {
        handleCancelEdit();
      }
    } catch (error: any) {
      setError(error.message || 'An error occurred while deleting document');
    } finally {
      setLoading(false);
    }
  };

  const handlePrintPdf = async () => {
    if (!staffInfo || loadingRecords || recordsLoadFailed || typesLoading || typesError || !documentRecords.length || printingPdf) return;
    setPrintingPdf(true);
    setPdfError('');
    try {
      const logo = await getPDFLogo();
      const doc = createDocumentRecordsPdf(documentRecords, documentTypes, staffInfo, logo, { profile: userProfile });
      const pdfKey = `pdf_Staff_Document_Records_${Date.now()}`;
      sessionStorage.setItem(pdfKey, doc.output('datauristring'));
      sessionStorage.setItem('pdf_source_section', '/admin/register/staff/document-expiry');
      sessionStorage.setItem('pdf_source_path', '/admin/register/staff/document-expiry');
      navigate(`/pdf-viewer/${pdfKey}`);
    } catch (pdfGenerationError) {
      console.error('Error generating staff document records PDF:', pdfGenerationError);
      setPdfError('Unable to generate the document records PDF. Please try again.');
    } finally {
      setPrintingPdf(false);
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handlePermitImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!isValidDocumentAttachment(file)) {
      setPermitImageFile(null);
      setInvalidPermitImage(true);
      setPermitImageError('Choose a JPEG, PNG, WebP or PDF file up to 5 MB.');
      return;
    }
    setPermitImageError('');
    setInvalidPermitImage(false);
    setPermitImageFile(file);
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const submitter = (e.nativeEvent as SubmitEvent).submitter;
    const saveAndNext = submitter instanceof HTMLButtonElement && submitter.value === 'next';

    if (!staffId) {
      setError('Staff ID not found. Please complete Basic Registration Info first.');
      return;
    }

    setLoading(true);
    setError('');
    setSuccess('');

    let uploadedPath: string | null = null;
    try {
      const isPermit = selectedFieldType === "Aerodrome Driver's Permit";
      if (permitImageFile) {
        const path = getDocumentAttachmentPath(staffId, crypto.randomUUID(), permitImageFile.type);
        const { error: uploadError } = await supabase.storage.from('staff-permit-images').upload(path, permitImageFile, { contentType: permitImageFile.type });
        if (uploadError) throw new Error(`Document attachment upload failed: ${uploadError.message}`);
        uploadedPath = path;
      }
      const documentData = {
        document_type: formData.documentType || null,
        document_number: !isPermit && selectedFieldType !== 'Passport' ? formData.documentNumber.trim() || null : null,
        ...getDocumentImageColumns(selectedFieldType, uploadedPath || permitImagePath),
        aerodrome_permit_number: isPermit ? formData.aerodromePermitNumber.trim() || null : null,
        other_expiry_date: selectedFieldType === 'custom' ? formData.otherExpiryDate || null : null,
        passport_number: formData.passportNumber || null,
        passport_expiry_date: formData.passportExpiryDate || null,
        visa_type: formData.visaType || null,
        visa_expiry_date: formData.visaExpiryDate || null,
        national_id_expiry_date: formData.nationalIdExpiryDate || null,
        driving_license_type: formData.drivingLicenseType || null,
        driving_license_expiry_date: formData.drivingLicenseExpiryDate || null,
        security_access_permit_expiry_date: formData.securityAccessPermitExpiryDate || null,
        aerodrome_driving_permit_expiry_date: formData.aerodromeDrivingPermitExpiryDate || null,
        medical_fitness_expiry_date: formData.medicalFitnessExpiryDate || null
      };

      let savedDocumentId = editingDocumentId;
      if (isEditing) {
        if (!editingDocumentId) {
          throw new Error('Document ID not found. Please select the document again.');
        }

        const { data, error } = await supabase
          .from('02_admin_staff_3_permits')
          .update(documentData)
          .eq('document_id', editingDocumentId)
          .eq('staff_id', staffId)
          .select('document_id');

        if (error) throw new Error(error.message || 'Failed to update document information');
        if (!data?.length) throw new Error('The selected document could not be found for this staff member.');
      } else {
        const { data, error } = await supabase.functions.invoke('staff-multi-form-crud', {
          method: 'POST',
          body: {
            action: 'create',
            table: '02_admin_staff_3_permits',
            data: { staff_id: staffId, ...documentData }
          }
        });

        if (error) {
          throw new Error(await getFunctionErrorMessage(error, 'Failed to save document information'));
        }
        savedDocumentId = typeof data?.data?.document_id === 'number' ? data.data.document_id : null;
      }

      let cleanupFailed = false;
      if (permitImagePath && uploadedPath && !(await removePermitImage(permitImagePath))) {
        cleanupFailed = true;
        setError('Document saved, but the previous document attachment could not be removed from storage.');
      }
      setSuccess(isEditing ? 'Document information updated successfully!' : 'Document information saved successfully!');

      // Reload the document list
      if (staffId) {
        loadAllDocuments(staffId);
      }
      
      if (savedDocumentId) {
        setEditingDocumentId(savedDocumentId);
        setIsEditing(true);
        setPermitImagePath(uploadedPath || permitImagePath);
        setPermitImageFile(null);
      } else {
        handleCancelEdit();
        if (!savedDocumentId) {
          cleanupFailed = true;
          setError('Document saved, but its ID was not returned. Select it from the list to view the attachment.');
        }
      }
      if (saveAndNext && !cleanupFailed) {
        setTimeout(() => navigate('/admin/register/staff/training-records'), 1500);
      }
    } catch (error: any) {
      let message = error.message || 'An error occurred while saving document information';
      if (uploadedPath) {
        message += ' The attachment was uploaded, but the document save could not be confirmed. Refresh the records before retrying; the attachment may require storage cleanup.';
      }
      setError(message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <MainContent aria-label="Main content">
      <Section aria-labelledby="staff-document-title">
        <div style={{ marginTop: '10px' }}>
          <FlexRow>
            <Column style={{ flex: '1', minWidth: '0' }}>
              <Title id="staff-document-title">Add Document Expiry Information</Title>
              <Divider aria-hidden="true" />
              <Paragraph>
                Track and manage expiry dates for important staff documents including passports, visas, work permits, driving licenses, and medical certificates.
              </Paragraph>
              {!basicInfoCompleted && (
                <WarningBox>
                  Notice: Please complete the Basic Information form first before entering data on this page.
                </WarningBox>
              )}
            </Column>
            <ImageColumn>
              {imageLoading ? (
                <ImagePlaceholder>Loading image...</ImagePlaceholder>
              ) : imageUrl ? (
                <HeaderImage src={imageUrl} alt="Staff Registration" onError={(e: React.SyntheticEvent<HTMLImageElement>) => { e.currentTarget.src = '/images/Staff.png'; }} />
              ) : (
                <ImagePlaceholder>No image available</ImagePlaceholder>
              )}
            </ImageColumn>
          </FlexRow>
        </div>
      </Section>

      <FormSection id="document-form">
        {staffInfo && (
          <FormHeading>
            {isEditing ? `Edit Document: ${formData.documentType}` : 'Add New Document'} For: {staffInfo.name} {staffInfo.employeeNumber}
          </FormHeading>
        )}
        {staffInfoError && <ErrorMessage>{staffInfoError}</ErrorMessage>}

        {isEditing && (
          <AddButton onClick={handleCancelEdit} type="button">
            + Add New Document
          </AddButton>
        )}
        
        {error && <ErrorMessage>{error}</ErrorMessage>}
        {success && <SuccessMessage>{success}</SuccessMessage>}
        {typesError && <ErrorMessage role="alert">{typesError} <OptionsLink type="button" onClick={loadDocumentTypes}>Reload options</OptionsLink></ErrorMessage>}
        <OptionsDialog
          ref={optionsDialogRef}
          id="document-type-options"
          aria-labelledby="document-type-options-title"
          onClose={() => setOptionsOpen(false)}
          onCancel={e => { if (optionSaving) e.preventDefault(); }}
        >
          <OptionsHeader>
            <h3 id="document-type-options-title">Manage {optionLabel}s</h3>
            <CloseOptionsButton type="button" aria-label={`Close ${optionLabel.toLowerCase()} options`} disabled={optionSaving} onClick={() => setOptionsOpen(false)}>&times;</CloseOptionsButton>
          </OptionsHeader>
          {optionsLoadError && <ErrorMessage role="alert">{optionsLoadError} <OptionsLink type="button" onClick={optionCategory === 'document' ? loadDocumentTypes : loadSubtypes}>Reload options</OptionsLink></ErrorMessage>}
          {optionError && <ErrorMessage role="alert">{optionError}</ErrorMessage>}
          {optionMessage && <SuccessMessage role="status">{optionMessage}</SuccessMessage>}
          <form onSubmit={handleSaveOption}>
            <FieldRow>
              <FieldColumn>
                <Label htmlFor="document-type-name">{optionLabel} Name *</Label>
                <Input id="document-type-name" value={optionName} onChange={e => setOptionName(e.target.value)} maxLength={100} required disabled={optionSaving} />
              </FieldColumn>
            </FieldRow>
            <SubmitButton type="submit" disabled={optionSaving || optionsLoading || !!optionsLoadError}>{optionSaving ? 'Saving...' : editingOption ? 'Update Type' : 'Add Type'}</SubmitButton>
            {editingOption && <CancelButton type="button" disabled={optionSaving} onClick={() => { setEditingOption(null); setOptionName(''); setOptionError(''); }}>Cancel</CancelButton>}
          </form>
          <OptionsTableContainer>
            <OptionsTable aria-label={`${optionLabel} options`}>
              <thead>
                <tr>
                  <th scope="col">{optionLabel}</th>
                  <th scope="col">Action</th>
                </tr>
              </thead>
              <tbody>
                {displayedOptions.length > 0 ? displayedOptions.map(type => (
                  <tr key={type.id}>
                    <td>{type.name}</td>
                    <td>
                      <OptionEditButton type="button" disabled={optionSaving} aria-label={`Edit ${type.name}`} onClick={() => { setEditingOption(type); setOptionName(type.name); setOptionMessage(''); setOptionError(''); }}>Edit</OptionEditButton>
                    </td>
                  </tr>
                )) : (
                  <tr><td colSpan={2}>{optionsLoading ? `Loading ${optionLabel.toLowerCase()} options...` : optionsLoadError ? 'Options could not be loaded.' : `No ${optionLabel.toLowerCase()} options found.`}</td></tr>
                )}
              </tbody>
            </OptionsTable>
          </OptionsTableContainer>
        </OptionsDialog>

        <FormContainer onSubmit={handleSubmit}>
          <DocumentFieldsLayout $showPhoto={!!selectedFieldType}>
          <DocumentFields>
          {/* Document Type Dropdown */}
          <FieldRow>
            <FieldColumn>
              <Label htmlFor="documentType">Document Type *</Label>
              <InlineSelect>
                <Select
                  id="documentType"
                  name="documentType"
                  value={formData.documentType}
                  onChange={handleInputChange}
                  disabled={!basicInfoCompleted || loading || typesLoading || !!typesError}
                  required
                >
                  <option value="">-- Select Document Type --</option>
                  {formData.documentType && !selectedFieldType && <option value={formData.documentType} disabled>{formData.documentType} (unavailable)</option>}
                  {documentTypes.map(type => <option key={type.id} value={type.name}>{type.name}</option>)}
                </Select>
                <OptionsLink type="button" disabled={loading} aria-haspopup="dialog" aria-expanded={optionsOpen && optionCategory === 'document'} aria-controls="document-type-options" onClick={() => openOptions('document')}>Options</OptionsLink>
              </InlineSelect>
            </FieldColumn>
            </FieldRow>

            {selectedFieldType && selectedFieldType !== 'Passport' && selectedFieldType !== "Aerodrome Driver's Permit" && (
              <FieldRow>
                <FieldColumn>
                  <Label htmlFor="documentNumber">Document Number</Label>
                  <Input type="text" id="documentNumber" name="documentNumber" value={formData.documentNumber} onChange={handleInputChange} placeholder="Enter document number" disabled={!basicInfoCompleted || loading} />
                </FieldColumn>
              </FieldRow>
            )}

            {/* Conditional Fields Based on Document Type */}
          {selectedFieldType === 'Passport' && (
            <>
              <FieldRow>
                <FieldColumn>
                  <Label htmlFor="passportNumber">Passport Number *</Label>
                  <Input
                    type="text"
                    id="passportNumber"
                    name="passportNumber"
                    value={formData.passportNumber}
                    onChange={handleInputChange}
                    placeholder="Enter passport number"
                    disabled={!basicInfoCompleted}
                    required
                  />
                </FieldColumn>
                <FieldColumn>
                  <Label htmlFor="passportExpiryDate">Expiry Date *</Label>
                  <Input
                    type="date"
                    id="passportExpiryDate"
                    name="passportExpiryDate"
                    value={formData.passportExpiryDate}
                    onChange={handleInputChange}
                    disabled={!basicInfoCompleted}
                    required
                  />
                </FieldColumn>
              </FieldRow>
            </>
          )}

          {selectedFieldType === 'Visa' && (
            <>
              <FieldRow>
                <FieldColumn>
                  <Label htmlFor="visaType">Visa Type *</Label>
                  <InlineSelect>
                    <Select id="visaType" name="visaType" value={formData.visaType} onChange={handleInputChange} disabled={!basicInfoCompleted || loading || subtypesLoading || !!subtypesError} required>
                      <option value="">-- Select Visa Type --</option>
                      {formData.visaType && !subtypeOptions.some(option => option.category === 'visa' && option.name === formData.visaType) && <option value={formData.visaType}>{formData.visaType} (existing)</option>}
                      {getDocumentSubtypeOptions(subtypeOptions, 'visa').map(option => <option key={option.id} value={option.name}>{option.name}</option>)}
                    </Select>
                    <OptionsLink type="button" disabled={loading} aria-label="Manage visa type options" aria-haspopup="dialog" aria-expanded={optionsOpen && optionCategory === 'visa'} aria-controls="document-type-options" onClick={() => openOptions('visa')}>Options</OptionsLink>
                  </InlineSelect>
                  {subtypesError && <ErrorMessage role="alert">{subtypesError} <OptionsLink type="button" onClick={loadSubtypes}>Reload options</OptionsLink></ErrorMessage>}
                </FieldColumn>
                <FieldColumn>
                  <Label htmlFor="visaExpiryDate">Expiry Date *</Label>
                  <Input
                    type="date"
                    id="visaExpiryDate"
                    name="visaExpiryDate"
                    value={formData.visaExpiryDate}
                    onChange={handleInputChange}
                    disabled={!basicInfoCompleted}
                    required
                  />
                </FieldColumn>
              </FieldRow>
            </>
          )}

          {selectedFieldType === 'National ID / Iqama' && (
            <>
              <FieldRow>
                <FieldColumn>
                  <Label htmlFor="nationalIdExpiryDate">Expiry Date *</Label>
                  <Input
                    type="date"
                    id="nationalIdExpiryDate"
                    name="nationalIdExpiryDate"
                    value={formData.nationalIdExpiryDate}
                    onChange={handleInputChange}
                    disabled={!basicInfoCompleted}
                    required
                  />
                </FieldColumn>
                <FieldColumn>
                </FieldColumn>
              </FieldRow>
            </>
          )}

          {selectedFieldType === "Driver's License" && (
            <>
              <FieldRow>
                <FieldColumn>
                  <Label htmlFor="drivingLicenseType">License Type *</Label>
                  <InlineSelect>
                    <Select id="drivingLicenseType" name="drivingLicenseType" value={formData.drivingLicenseType} onChange={handleInputChange} disabled={!basicInfoCompleted || loading || subtypesLoading || !!subtypesError} required>
                      <option value="">-- Select License Type --</option>
                      {formData.drivingLicenseType && !subtypeOptions.some(option => option.category === 'license' && option.name === formData.drivingLicenseType) && <option value={formData.drivingLicenseType}>{formData.drivingLicenseType} (existing)</option>}
                      {getDocumentSubtypeOptions(subtypeOptions, 'license').map(option => <option key={option.id} value={option.name}>{option.name}</option>)}
                    </Select>
                    <OptionsLink type="button" disabled={loading} aria-label="Manage license type options" aria-haspopup="dialog" aria-expanded={optionsOpen && optionCategory === 'license'} aria-controls="document-type-options" onClick={() => openOptions('license')}>Options</OptionsLink>
                  </InlineSelect>
                  {subtypesError && <ErrorMessage role="alert">{subtypesError} <OptionsLink type="button" onClick={loadSubtypes}>Reload options</OptionsLink></ErrorMessage>}
                </FieldColumn>
                <FieldColumn>
                  <Label htmlFor="drivingLicenseExpiryDate">Expiry Date *</Label>
                  <Input
                    type="date"
                    id="drivingLicenseExpiryDate"
                    name="drivingLicenseExpiryDate"
                    value={formData.drivingLicenseExpiryDate}
                    onChange={handleInputChange}
                    disabled={!basicInfoCompleted}
                    required
                  />
                </FieldColumn>
              </FieldRow>
            </>
          )}

          {selectedFieldType === 'Security Access Permit' && (
            <>
              <FieldRow>
                <FieldColumn>
                  <Label htmlFor="securityAccessPermitExpiryDate">Expiry Date *</Label>
                  <Input
                    type="date"
                    id="securityAccessPermitExpiryDate"
                    name="securityAccessPermitExpiryDate"
                    value={formData.securityAccessPermitExpiryDate}
                    onChange={handleInputChange}
                    disabled={!basicInfoCompleted}
                    required
                  />
                </FieldColumn>
                <FieldColumn>
                </FieldColumn>
              </FieldRow>
            </>
          )}

          {selectedFieldType === "Aerodrome Driver's Permit" && (
              <PermitFields>
                <FieldColumn>
                  <Label htmlFor="aerodromePermitNumber">Permit Number</Label>
                  <Input type="text" id="aerodromePermitNumber" name="aerodromePermitNumber" value={formData.aerodromePermitNumber} onChange={handleInputChange} placeholder="Enter permit number" disabled={!basicInfoCompleted || loading} />
                </FieldColumn>
                <FieldColumn>
                  <Label htmlFor="aerodromeDrivingPermitExpiryDate">Expiry Date *</Label>
                  <Input type="date" id="aerodromeDrivingPermitExpiryDate" name="aerodromeDrivingPermitExpiryDate" value={formData.aerodromeDrivingPermitExpiryDate} onChange={handleInputChange} disabled={!basicInfoCompleted || loading} required />
                </FieldColumn>
              </PermitFields>
          )}

          {selectedFieldType === 'Medical Fitness' && (
            <>
              <FieldRow>
                <FieldColumn>
                  <Label htmlFor="medicalFitnessExpiryDate">Expiry Date *</Label>
                  <Input
                    type="date"
                    id="medicalFitnessExpiryDate"
                    name="medicalFitnessExpiryDate"
                    value={formData.medicalFitnessExpiryDate}
                    onChange={handleInputChange}
                    disabled={!basicInfoCompleted}
                    required
                  />
                </FieldColumn>
                <FieldColumn>
                </FieldColumn>
              </FieldRow>
            </>
          )}

          {selectedFieldType === 'custom' && (
            <FieldRow>
              <FieldColumn>
                <Label htmlFor="otherExpiryDate">Expiry Date *</Label>
                <Input type="date" id="otherExpiryDate" name="otherExpiryDate" value={formData.otherExpiryDate} onChange={handleInputChange} disabled={!basicInfoCompleted} required />
              </FieldColumn>
              <FieldColumn />
            </FieldRow>
          )}

          </DocumentFields>
          {selectedFieldType && (
            <PermitPhoto>
              <Label htmlFor="permitImage">Document Attachment</Label>
              <PermitPhotoPreview>
                {permitImagePreview ? (
                  isPdfDocumentAttachment(permitImageFile, permitImagePath) ? (
                    <iframe src={permitImagePreview} title={`${formData.documentType} PDF preview`} />
                  ) : (
                    <img src={permitImagePreview} alt={`${formData.documentType} document`} onError={() => setPermitImageError('Unable to display the document image. Please select a valid image.')} />
                  )
                ) : 'No document attachment selected'}
              </PermitPhotoPreview>
              {permitImagePreview && isPdfDocumentAttachment(permitImageFile, permitImagePath) && <a href={permitImagePreview} target="_blank" rel="noopener noreferrer">Open PDF in a new tab</a>}
              <Input type="file" id="permitImage" accept="image/jpeg,image/png,image/webp,application/pdf,.pdf" onChange={handlePermitImageChange} disabled={!basicInfoCompleted || loading} />
              <span>{permitImagePath || permitImageFile ? 'Choose a new file to replace the current one. ' : ''}JPEG, PNG, WebP or PDF; maximum 5 MB. Saved with the form.</span>
              {(permitImageFile || invalidPermitImage) && <OptionsLink type="button" disabled={loading} onClick={() => { setPermitImageFile(null); setInvalidPermitImage(false); setPermitImageError(''); }}>Discard selected file</OptionsLink>}
              {permitImageError && <ErrorMessage role="alert">{permitImageError}</ErrorMessage>}
            </PermitPhoto>
          )}
          </DocumentFieldsLayout>
          <div style={{ marginTop: '20px' }}>
            <SubmitButton type="submit" disabled={!basicInfoCompleted || loading || typesLoading || !!typesError || !selectedFieldType || invalidPermitImage || ((selectedFieldType === 'Visa' || selectedFieldType === "Driver's License") && (subtypesLoading || !!subtypesError))}>
              {loading ? 'Saving...' : 'Save Information'}
            </SubmitButton>
            {isEditing && (
              <CancelButton onClick={handleCancelEdit} type="button" disabled={loading}>
                Cancel
              </CancelButton>
            )}
            <SaveAndNextButton type="submit" value="next" disabled={!basicInfoCompleted || loading || typesLoading || !!typesError || !selectedFieldType || invalidPermitImage || ((selectedFieldType === 'Visa' || selectedFieldType === "Driver's License") && (subtypesLoading || !!subtypesError))}>
              {loading ? 'Saving...' : 'Save and Next'}
            </SaveAndNextButton>
          </div>
        </FormContainer>
      </FormSection>

      {/* Document Records List */}
      {staffInfo && basicInfoCompleted && (
        <DocumentsListSection>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px', marginBottom: '16px' }}>
            <FormHeading>Existing Document Records For: {staffInfo.name} {staffInfo.employeeNumber}</FormHeading>
            <SubmitButton type="button" onClick={handlePrintPdf} disabled={loadingRecords || recordsLoadFailed || loading || typesLoading || !!typesError || !documentRecords.length || printingPdf}>
              {printingPdf ? 'Generating PDF...' : 'Print to PDF'}
            </SubmitButton>
          </div>
          {pdfError && <ErrorMessage role="alert">{pdfError}</ErrorMessage>}

          {loadingRecords ? (
            <div style={{ textAlign: 'center', padding: '20px' }}>Loading documents...</div>
          ) : documentRecords.length === 0 ? (
            <EmptyMessage>No documents found. Add your first document below.</EmptyMessage>
          ) : (
            <DocumentsTable>
              <thead>
                <tr>
                  <TableHeader>Document Type</TableHeader>
                  <TableHeader>Key Details</TableHeader>
                  <TableHeader>Expiry Date</TableHeader>
                  <TableHeader>Status</TableHeader>
                  <TableHeader>Actions</TableHeader>
                </tr>
              </thead>
              <tbody>
                {documentRecords.map((record, index) => {
                  console.log(`Rendering record ${index}:`, record);
                  const expiryDate = getDocumentExpiryDate(documentTypes, record);
                  const expiryStatus = getDocumentExpiryStatus(expiryDate || '');

                  return (
                    <TableRow key={`${record.document_id}-${index}`}>
                      <TableCell>{record.document_type}</TableCell>
                      <TableCell>{getDocumentKeyDetails(documentTypes, record)}</TableCell>
                      <TableCell>{expiryDate ? new Date(expiryDate).toLocaleDateString() : 'N/A'}</TableCell>
                      <TableCell>
                        <StatusBadge $color={expiryStatus.color}>
                          {expiryStatus.status}
                        </StatusBadge>
                      </TableCell>
                      <TableCell>
                        <EditButton 
                          onClick={() => handleEditDocument({...record})}
                          disabled={loading}
                        >
                          Edit
                        </EditButton>
                        <DeleteButton 
                          onClick={() => handleDeleteDocument(record.document_id, record.document_type)}
                          disabled={loading}
                        >
                          Delete
                        </DeleteButton>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </tbody>
            </DocumentsTable>
          )}
        </DocumentsListSection>
      )}
    </MainContent>
  );
};
