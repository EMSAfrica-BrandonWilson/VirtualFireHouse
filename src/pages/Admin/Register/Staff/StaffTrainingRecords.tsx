import React, { useState, useEffect } from 'react';
import styled from 'styled-components';
import { usePageImage } from '../../../../hooks/usePageImage';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../../../../lib/supabase';
import { useAuth } from '../../../../contexts/AuthContext';
import { getPDFLogo } from '../../../../utils/companyLogo';
import { loadStaffHeadingInfo } from './loadStaffHeadingInfo';
import { getDocumentAttachmentPath, isPdfDocumentAttachment, isValidDocumentAttachment } from './documentTypeDetails';
import { createTrainingRecordsPdf } from './trainingRecordsPdf';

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

const FormLayout = styled.div`
  display: grid;
  grid-template-columns: minmax(0, 0.9fr) minmax(0, 1.1fr);
  gap: 24px;
  align-items: stretch;

  @media (max-width: 768px) {
    grid-template-columns: minmax(0, 1fr);
  }
`;

const Fields = styled.div`
  display: flex;
  flex-direction: column;
  gap: 15px;
`;

const AttachmentPanel = styled.div`
  display: flex;
  flex-direction: column;
  gap: 10px;
  min-width: 0;
  color: #555;
  font-size: 13px;
`;

const AttachmentPreview = styled.div`
  display: flex;
  flex: 1;
  min-height: 600px;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  border: 1px dashed #9ab5c7;
  border-radius: 8px;
  background: #f1f7fa;
  color: #55707f;
  text-align: center;

  img { display: block; max-width: 100%; max-height: 75vh; object-fit: contain; }
  iframe { align-self: stretch; width: 100%; min-height: 600px; border: 0; }

  @media (max-width: 768px) {
    min-height: 450px;
    iframe { min-height: 450px; }
  }
`;

const DiscardAttachmentButton = styled.button`
  align-self: flex-start;
  padding: 0;
  border: 0;
  background: none;
  color: #1177bb;
  font: inherit;
  font-weight: 600;
  cursor: pointer;
  text-decoration: underline;

  &:disabled { color: #888; cursor: not-allowed; }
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
  margin-right: 10px;
  
  &:hover {
    background-color: #0f5c99;
  }
  
  &:disabled {
    background-color: #cccccc;
    cursor: not-allowed;
  }
`;

const AddButton = styled.button`
  background-color: #28a745;
  color: white;
  padding: 12px 24px;
  border: none;
  border-radius: 6px;
  font-size: 16px;
  font-weight: 600;
  cursor: pointer;
  transition: background-color 0.3s ease;
  margin-bottom: 20px;
  
  &:hover {
    background-color: #218838;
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
  
  &:hover {
    background-color: #5a6268;
  }
`;

const Table = styled.table`
  width: 100%;
  border-collapse: collapse;
  margin-top: 20px;
  background-color: white;
  border-radius: 8px;
  overflow: hidden;
  box-shadow: 0 2px 4px rgba(0,0,0,0.1);
`;

const Th = styled.th`
  background-color: #1177BB;
  color: white;
  padding: 12px;
  text-align: left;
  font-weight: 600;
  font-size: 14px;
`;

const Td = styled.td`
  padding: 12px;
  border-bottom: 1px solid #e0e0e0;
  font-size: 14px;
`;

const ActionButton = styled.button<{ $variant?: 'edit' | 'delete' }>`
  background-color: ${props => props.$variant === 'delete' ? '#dc3545' : '#ffc107'};
  color: ${props => props.$variant === 'delete' ? 'white' : '#000'};
  padding: 6px 12px;
  border: none;
  border-radius: 4px;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  transition: background-color 0.3s ease;
  margin-right: 5px;
  
  &:hover {
    background-color: ${props => props.$variant === 'delete' ? '#c82333' : '#e0a800'};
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

const FormHeading = styled.h2`
  font-size: 1.3rem;
  color: #1177BB;
  font-weight: 600;
  margin-bottom: 20px;
  padding-bottom: 10px;
  border-bottom: 2px solid #FF9900;
`;

const WarningBox = styled.div`
  background-color: #fff3cd;
  border-left: 4px solid #ffc107;
  padding: 15px;
  margin-bottom: 20px;
  border-radius: 4px;
  font-size: 14px;
  color: #856404;
`;

const EmptyState = styled.div`
  text-align: center;
  padding: 40px;
  color: #6c757d;
  font-size: 16px;
`;

interface TrainingRecord {
  training_id: number;
  staff_id: number;
  course_name: string;
  training_provider: string;
  start_date: string;
  end_date: string;
  certification_obtained: string;
  certificate_number: string;
  document_attachment_path?: string | null;
}

interface TrainingFormData {
  course_name: string;
  training_provider: string;
  start_date: string;
  end_date: string;
  certification_obtained: string;
  certificate_number: string;
}

export const StaffTrainingRecords: React.FC = () => {
  const navigate = useNavigate();
  const { userProfile } = useAuth();
  const { imageUrl, loading: imageLoading } = usePageImage('staff', '/images/Staff.png');
  const [formData, setFormData] = useState<TrainingFormData>({
    course_name: '',
    training_provider: '',
    start_date: '',
    end_date: '',
    certification_obtained: '',
    certificate_number: ''
  });

  const [records, setRecords] = useState<TrainingRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [recordsLoadFailed, setRecordsLoadFailed] = useState(false);
  const [printingPdf, setPrintingPdf] = useState(false);
  const [pdfError, setPdfError] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [staffId, setStaffId] = useState<number | null>(null);
  const [editingRecordId, setEditingRecordId] = useState<number | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [basicInfoCompleted, setBasicInfoCompleted] = useState(false);
  const [staffInfo, setStaffInfo] = useState<{ name: string; employeeNumber: string } | null>(null);
  const [staffInfoError, setStaffInfoError] = useState('');
  const [attachmentPath, setAttachmentPath] = useState<string | null>(null);
  const [attachmentFile, setAttachmentFile] = useState<File | null>(null);
  const [attachmentPreview, setAttachmentPreview] = useState('');
  const [attachmentError, setAttachmentError] = useState('');
  const [invalidAttachment, setInvalidAttachment] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setAttachmentPreview('');
    if (attachmentFile) {
      const objectUrl = URL.createObjectURL(attachmentFile);
      setAttachmentPreview(objectUrl);
      return () => URL.revokeObjectURL(objectUrl);
    }
    if (attachmentPath) {
      const loadAttachment = async () => {
        const { data, error: signedUrlError } = await supabase.storage.from('staff-permit-images').createSignedUrl(attachmentPath, 3600);
        if (cancelled) return;
        if (signedUrlError) {
          console.error('Error loading training attachment:', signedUrlError);
          setAttachmentError('Unable to load the saved attachment. Please check your connection and permissions.');
          return;
        }
        setAttachmentPreview(data.signedUrl);
      };
      void loadAttachment().catch(previewError => {
        if (!cancelled) {
          console.error('Error loading training attachment:', previewError);
          setAttachmentError('Unable to load the saved attachment. Please check your connection and permissions.');
        }
      });
    }
    return () => { cancelled = true; };
  }, [attachmentFile, attachmentPath]);

  useEffect(() => {
    const storedStaffId = sessionStorage.getItem('current_staff_id');
    const basicCompleted = sessionStorage.getItem('basic_info_completed') === 'true';
    
    setBasicInfoCompleted(basicCompleted);

    if (!storedStaffId) {
      if (basicCompleted) setStaffInfoError('No staff member is selected. Please select a staff member and try again.');
      return;
    }

    const id = parseInt(storedStaffId);
    setStaffId(id);
    loadStaffInfo(id);
    loadRecords(id);
  }, []);

  const loadStaffInfo = async (staffId: number) => {
    try {
      setStaffInfo(await loadStaffHeadingInfo(staffId));
    } catch (error) {
      console.error('Error loading staff info:', error);
      setStaffInfoError('Unable to load staff information. Please check the selected staff member and try again.');
    }
  };

  const loadRecords = async (staffId: number) => {
    setLoading(true);
    setRecordsLoadFailed(true);
    try {
      const { data, error } = await supabase.functions.invoke('staff-multi-form-crud', {
        method: 'POST',
        body: {
          action: 'list',
          table: '02_admin_staff_4_certification',
          staff_id: staffId
        }
      });

      if (error) {
        console.error('Error loading training records:', error);
        setError('Failed to load training records');
        return;
      }

      setRecords(data?.data || []);
      setRecordsLoadFailed(false);
    } catch (error: any) {
      console.error('Error loading training records:', error);
      setError('Failed to load training records');
    } finally {
      setLoading(false);
    }
  };

  const handlePrintPdf = async () => {
    if (!staffInfo || loading || recordsLoadFailed || !records.length || printingPdf) return;
    setPrintingPdf(true);
    setPdfError('');
    try {
      const logo = await getPDFLogo();
      const doc = createTrainingRecordsPdf(records, staffInfo, logo, { profile: userProfile });
      const pdfKey = `pdf_Staff_Training_Records_${Date.now()}`;
      sessionStorage.setItem(pdfKey, doc.output('datauristring'));
      sessionStorage.setItem('pdf_source_section', '/admin/register/staff/training-records');
      sessionStorage.setItem('pdf_source_path', '/admin/register/staff/training-records');
      navigate(`/pdf-viewer/${pdfKey}`);
    } catch (pdfGenerationError) {
      console.error('Error generating staff training records PDF:', pdfGenerationError);
      setPdfError('Unable to generate the training records PDF. Please try again.');
    } finally {
      setPrintingPdf(false);
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const resetAttachment = (path: string | null = null) => {
    setAttachmentPath(path);
    setAttachmentFile(null);
    setAttachmentError('');
    setInvalidAttachment(false);
  };

  const handleAttachmentChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!isValidDocumentAttachment(file)) {
      setAttachmentFile(null);
      setInvalidAttachment(true);
      setAttachmentError('Choose a JPEG, PNG, WebP or PDF file up to 5 MB.');
      return;
    }
    setAttachmentFile(file);
    setInvalidAttachment(false);
    setAttachmentError('');
  };

  const removeAttachment = async (path: string): Promise<boolean> => {
    try {
      const { error: removeError } = await supabase.storage.from('staff-permit-images').remove([path]);
      if (removeError) throw removeError;
      return true;
    } catch (removeError) {
      console.error('Error removing training attachment:', removeError);
      return false;
    }
  };

  const handleAddNew = () => {
    resetAttachment();
    setFormData({
      course_name: '',
      training_provider: '',
      start_date: '',
      end_date: '',
      certification_obtained: '',
      certificate_number: ''
    });
    setEditingRecordId(null);
    setShowForm(true);
    setError('');
    setSuccess('');
  };

  const handleEdit = (record: TrainingRecord) => {
    resetAttachment(record.document_attachment_path || null);
    setFormData({
      course_name: record.course_name || '',
      training_provider: record.training_provider || '',
      start_date: record.start_date || '',
      end_date: record.end_date || '',
      certification_obtained: record.certification_obtained || '',
      certificate_number: record.certificate_number || ''
    });
    setEditingRecordId(record.training_id);
    setShowForm(true);
    setError('');
    setSuccess('');
  };

  const handleCancel = () => {
    resetAttachment();
    setFormData({
      course_name: '',
      training_provider: '',
      start_date: '',
      end_date: '',
      certification_obtained: '',
      certificate_number: ''
    });
    setEditingRecordId(null);
    setShowForm(false);
    setError('');
    setSuccess('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!staffId) {
      setError('Staff ID not found. Please complete Basic Registration Info first.');
      return;
    }

    if (!basicInfoCompleted) {
      setError('Please complete Basic Information form first.');
      return;
    }

    if (!formData.course_name.trim()) {
      setError('Course Name is required.');
      return;
    }

    if (invalidAttachment) {
      setAttachmentError('Choose a valid attachment or discard the selected file.');
      return;
    }

    setLoading(true);
    setError('');
    setSuccess('');
    let uploadedPath: string | null = null;

    try {
      if (attachmentFile) {
        const path = getDocumentAttachmentPath(staffId, crypto.randomUUID(), attachmentFile.type);
        const { error: uploadError } = await supabase.storage.from('staff-permit-images').upload(path, attachmentFile, { contentType: attachmentFile.type });
        if (uploadError) throw new Error(`Attachment upload failed: ${uploadError.message}`);
        uploadedPath = path;
      }

      const recordData = {
        course_name: formData.course_name,
        training_provider: formData.training_provider || null,
        start_date: formData.start_date || null,
        end_date: formData.end_date || null,
        certification_obtained: formData.certification_obtained || null,
        certificate_number: formData.certificate_number || null,
        document_attachment_path: uploadedPath || attachmentPath
      };
      const query = supabase.from('02_admin_staff_4_certification');
      const result = editingRecordId !== null
        ? await query.update(recordData).eq('training_id', editingRecordId).eq('staff_id', staffId).select('training_id')
        : await query.insert({ staff_id: staffId, ...recordData }).select('training_id');
      if (result.error) throw result.error;
      if (!result.data?.length) throw new Error('The training record could not be saved or found for this staff member.');

      const cleanupFailed = !!(attachmentPath && uploadedPath && !(await removeAttachment(attachmentPath)));
      const successMessage = editingRecordId !== null ? 'Training record updated successfully!' : 'Training record added successfully!';
      handleCancel();
      setSuccess(successMessage);
      if (cleanupFailed) setError('Training record saved, but the previous attachment could not be removed from storage.');
      await loadRecords(staffId);
    } catch (saveError: unknown) {
      console.error('Error saving training record:', saveError);
      let message = typeof saveError === 'object' && saveError !== null && 'message' in saveError && typeof saveError.message === 'string'
        ? saveError.message : 'An error occurred while saving the training record';
      if (uploadedPath) message += ' The attachment was uploaded, but the record save could not be confirmed. Refresh the records before retrying; storage cleanup may be required.';
      setError(message);
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (trainingId: number) => {
    if (!window.confirm('Are you sure you want to delete this training record?')) {
      return;
    }

    setLoading(true);
    setError('');
    setSuccess('');

    try {
      if (!staffId) throw new Error('No staff member is selected.');
      const record = records.find(item => item.training_id === trainingId);
      if (!record) throw new Error('The selected training record could not be found.');
      const { data, error: deleteError } = await supabase.from('02_admin_staff_4_certification')
        .delete().eq('training_id', trainingId).eq('staff_id', staffId).select('training_id');
      if (deleteError) throw deleteError;
      if (!data?.length) throw new Error('The selected training record could not be found for this staff member.');

      if (record.document_attachment_path && !(await removeAttachment(record.document_attachment_path))) {
        setError('Training record deleted, but its attachment could not be removed from storage.');
      }
      setSuccess('Training record deleted successfully!');
      await loadRecords(staffId);
    } catch (deleteError: unknown) {
      console.error('Error deleting training record:', deleteError);
      setError(typeof deleteError === 'object' && deleteError !== null && 'message' in deleteError && typeof deleteError.message === 'string'
        ? deleteError.message : 'An error occurred while deleting the training record');
    } finally {
      setLoading(false);
    }
  };

  return (
    <MainContent aria-label="Main content">
      <Section aria-labelledby="staff-training-title">
        <div style={{ marginTop: '10px' }}>
          <FlexRow>
            <Column style={{ flex: '1', minWidth: '0' }}>
              <Title id="staff-training-title">Staff Training Records</Title>
              <Divider aria-hidden="true" />
              <Paragraph>
                Manage and track training courses, certifications, and professional development activities.
              </Paragraph>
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

      <FormSection>
        {staffInfo && (
          <FormHeading>
            {editingRecordId ? 'Edit Training Record' : 'Add New Training Record'} For: {staffInfo.name} {staffInfo.employeeNumber}
          </FormHeading>
        )}
        {staffInfoError && <ErrorMessage>{staffInfoError}</ErrorMessage>}

        {!basicInfoCompleted && (
          <WarningBox>
            <strong>⚠️ Notice:</strong> Please complete the Basic Information form first before entering data on this page.
          </WarningBox>
        )}
        
        {error && <ErrorMessage>{error}</ErrorMessage>}
        {pdfError && <ErrorMessage role="alert">{pdfError}</ErrorMessage>}
        {success && <SuccessMessage>{success}</SuccessMessage>}

        {!showForm && (
          <div style={{ display: 'flex', alignItems: 'baseline', flexWrap: 'wrap', gap: '10px' }}>
            <AddButton onClick={handleAddNew} disabled={!basicInfoCompleted || loading || printingPdf}>
              Add New Training Record
            </AddButton>
            <SubmitButton type="button" onClick={handlePrintPdf} disabled={!staffInfo || loading || recordsLoadFailed || !records.length || printingPdf}>
              {printingPdf ? 'Generating PDF...' : 'Print to PDF'}
            </SubmitButton>
          </div>
        )}

        {showForm && (
          <FormContainer onSubmit={handleSubmit}>
            <h3 style={{ color: '#1177BB', marginBottom: '15px' }}>
              {editingRecordId ? 'Edit Training Record' : 'Add New Training Record'}
            </h3>
            
            <FormLayout>
              <Fields>
              <FieldColumn>
                <Label htmlFor="course_name">Course Name *</Label>
                <Input
                  type="text"
                  id="course_name"
                  name="course_name"
                  value={formData.course_name}
                  onChange={handleInputChange}
                  placeholder="Enter course or training name"
                  required
                  disabled={loading}
                />
              </FieldColumn>
              <FieldColumn>
                <Label htmlFor="training_provider">Training Provider</Label>
                <Input
                  type="text"
                  id="training_provider"
                  name="training_provider"
                  value={formData.training_provider}
                  onChange={handleInputChange}
                  placeholder="Enter training provider"
                  disabled={loading}
                />
              </FieldColumn>
              <FieldColumn>
                <Label htmlFor="start_date">Start Date</Label>
                <Input
                  type="date"
                  id="start_date"
                  name="start_date"
                  value={formData.start_date}
                  onChange={handleInputChange}
                  disabled={loading}
                />
              </FieldColumn>
              <FieldColumn>
                <Label htmlFor="end_date">End Date</Label>
                <Input
                  type="date"
                  id="end_date"
                  name="end_date"
                  value={formData.end_date}
                  onChange={handleInputChange}
                  disabled={loading}
                />
              </FieldColumn>
              <FieldColumn>
                <Label htmlFor="certification_obtained">Certification Obtained</Label>
                <Input
                  type="text"
                  id="certification_obtained"
                  name="certification_obtained"
                  value={formData.certification_obtained}
                  onChange={handleInputChange}
                  placeholder="Enter certification name"
                  disabled={loading}
                />
              </FieldColumn>
              <FieldColumn>
                <Label htmlFor="certificate_number">Certificate Number</Label>
                <Input
                  type="text"
                  id="certificate_number"
                  name="certificate_number"
                  value={formData.certificate_number}
                  onChange={handleInputChange}
                  placeholder="Enter certificate number"
                  disabled={loading}
                />
              </FieldColumn>
              </Fields>
              <AttachmentPanel>
                <Label htmlFor="trainingAttachment">Document Attachment</Label>
                <Input type="file" id="trainingAttachment" accept="image/jpeg,image/png,image/webp,application/pdf,.pdf" onChange={handleAttachmentChange} disabled={loading} />
                <span>{attachmentPath || attachmentFile ? 'Choose a new file to replace the current one. ' : ''}JPEG, PNG, WebP or PDF; maximum 5 MB. Saved with the form.</span>
                {(attachmentFile || invalidAttachment) && <DiscardAttachmentButton type="button" disabled={loading} onClick={() => { setAttachmentFile(null); setInvalidAttachment(false); setAttachmentError(''); }}>Discard selected file</DiscardAttachmentButton>}
                {attachmentError && <ErrorMessage role="alert">{attachmentError}</ErrorMessage>}
                {attachmentPreview && isPdfDocumentAttachment(attachmentFile, attachmentPath) && <a href={attachmentPreview} target="_blank" rel="noopener noreferrer">Open PDF in a new tab</a>}
                <AttachmentPreview>
                  {attachmentPreview ? (
                    isPdfDocumentAttachment(attachmentFile, attachmentPath) ? (
                      <iframe src={attachmentPreview} title="Training document PDF preview" />
                    ) : (
                      <img src={attachmentPreview} alt="Training document attachment" onError={() => setAttachmentError('Unable to display the document image. Please select a valid image.')} />
                    )
                  ) : 'No document attachment selected'}
                </AttachmentPreview>
              </AttachmentPanel>
            </FormLayout>

            <div style={{ marginTop: '20px' }}>
              <SubmitButton type="submit" disabled={loading || invalidAttachment}>
                {loading ? 'Saving...' : editingRecordId ? 'Update Record' : 'Add Record'}
              </SubmitButton>
              <CancelButton type="button" onClick={handleCancel} disabled={loading}>
                Cancel
              </CancelButton>
            </div>
          </FormContainer>
        )}

        {!showForm && records.length > 0 && (
          <Table>
            <thead>
              <tr>
                <Th>Course Name</Th>
                <Th>Provider</Th>
                <Th>Start Date</Th>
                <Th>End Date</Th>
                <Th>Certification</Th>
                <Th>Actions</Th>
              </tr>
            </thead>
            <tbody>
              {records.map((record) => (
                <tr key={record.training_id}>
                  <Td>{record.course_name || 'N/A'}</Td>
                  <Td>{record.training_provider || 'N/A'}</Td>
                  <Td>{record.start_date || 'N/A'}</Td>
                  <Td>{record.end_date || 'N/A'}</Td>
                  <Td>{record.certification_obtained || 'N/A'}</Td>
                  <Td>
                    <ActionButton 
                      $variant="edit" 
                      onClick={() => handleEdit(record)}
                      disabled={loading || printingPdf}
                    >
                      Edit
                    </ActionButton>
                    <ActionButton 
                      $variant="delete" 
                      onClick={() => handleDelete(record.training_id)}
                      disabled={loading || printingPdf}
                    >
                      Delete
                    </ActionButton>
                  </Td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}

        {!showForm && records.length === 0 && !loading && (
          <EmptyState>
            No training records added yet. Click "Add New Training Record" to get started.
          </EmptyState>
        )}
      </FormSection>
    </MainContent>
  );
};
