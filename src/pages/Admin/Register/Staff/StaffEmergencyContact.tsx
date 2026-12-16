import React, { useState, useEffect } from 'react';
import styled from 'styled-components';
import { usePageImage } from '../../../../hooks/usePageImage';
import { supabase } from '../../../../lib/supabase';
import { loadStaffHeadingInfo } from './loadStaffHeadingInfo';
import { RecordFields, RecordFormLayout, StaffAttachmentPanel, useStaffRecordTools } from './StaffRecordTools';
import { emergencyContactReport } from './staffAdditionalReports';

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
  flex-direction: column;
  gap: 15px;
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

interface EmergencyContact {
  contact_id: number;
  staff_id: number;
  contact_name: string;
  relationship: string;
  phone_number: string;
  email: string;
  document_attachment_path?: string | null;
}

interface EmergencyContactFormData {
  contact_name: string;
  relationship: string;
  phone_number: string;
  email: string;
}

export const StaffEmergencyContact: React.FC = () => {
  const tools = useStaffRecordTools('02_admin_staff_7_emergency_contacts', 'contact_id', '/admin/register/staff/emergency-contact', 'Staff Emergency Contacts');
  const { imageUrl, loading: imageLoading } = usePageImage('staff', '/images/Staff.png');
  const [formData, setFormData] = useState<EmergencyContactFormData>({
    contact_name: '',
    relationship: '',
    phone_number: '',
    email: ''
  });

  const [contacts, setContacts] = useState<EmergencyContact[]>([]);
  const [loading, setLoading] = useState(false);
  const [recordsLoadFailed, setRecordsLoadFailed] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [staffId, setStaffId] = useState<number | null>(null);
  const [editingContactId, setEditingContactId] = useState<number | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [basicInfoCompleted, setBasicInfoCompleted] = useState(false);
  const [staffInfo, setStaffInfo] = useState<{ name: string; employeeNumber: string } | null>(null);
  const [staffInfoError, setStaffInfoError] = useState('');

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
    loadContacts(id);
  }, []);

  const loadStaffInfo = async (staffId: number) => {
    try {
      setStaffInfo(await loadStaffHeadingInfo(staffId));
    } catch (error) {
      console.error('Error loading staff info:', error);
      setStaffInfoError('Unable to load staff information. Please check the selected staff member and try again.');
    }
  };

  const loadContacts = async (staffId: number) => {
    setLoading(true);
    setRecordsLoadFailed(true);
    try {
      const { data, error } = await supabase.functions.invoke('staff-multi-form-crud', {
        method: 'POST',
        body: {
          action: 'list',
          table: '02_admin_staff_7_emergency_contacts',
          staff_id: staffId
        }
      });

      if (error) {
        console.error('Error loading contacts:', error);
        setError('Failed to load emergency contacts');
        return;
      }

      if (!Array.isArray(data?.data)) throw new Error('Invalid emergency contacts response.');
      setContacts(data.data);
      setRecordsLoadFailed(false);
    } catch (error: any) {
      console.error('Error loading contacts:', error);
      setError('Failed to load emergency contacts');
    } finally {
      setLoading(false);
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleAddNew = () => {
    tools.reset();
    setFormData({
      contact_name: '',
      relationship: '',
      phone_number: '',
      email: ''
    });
    setEditingContactId(null);
    setShowForm(true);
    setError('');
    setSuccess('');
  };

  const handleEdit = (contact: EmergencyContact) => {
    tools.reset(contact.document_attachment_path || null);
    setFormData({
      contact_name: contact.contact_name || '',
      relationship: contact.relationship || '',
      phone_number: contact.phone_number || '',
      email: contact.email || ''
    });
    setEditingContactId(contact.contact_id);
    setShowForm(true);
    setError('');
    setSuccess('');
  };

  const handleCancel = () => {
    tools.reset();
    setFormData({
      contact_name: '',
      relationship: '',
      phone_number: '',
      email: ''
    });
    setEditingContactId(null);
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

    setLoading(true);
    setError('');
    setSuccess('');

    try {
      const warning = await tools.save(staffId, editingContactId, {
        contact_name: formData.contact_name || null,
        relationship: formData.relationship || null,
        phone_number: formData.phone_number || null,
        email: formData.email || null
      });
      const message = editingContactId !== null ? 'Contact updated successfully!' : 'Contact added successfully!';
      handleCancel();
      setSuccess(message);
      if (warning) setError(warning);
      await loadContacts(staffId);
    } catch (error: any) {
      console.error('Error saving emergency contact:', error);
      setError(error.message || 'An error occurred while saving the contact');
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (contactId: number) => {
    if (!window.confirm('Are you sure you want to delete this emergency contact?')) {
      return;
    }

    setLoading(true);
    setError('');
    setSuccess('');

    try {
      if (!staffId) throw new Error('No staff member is selected.');
      const record = contacts.find(item => item.contact_id === contactId);
      if (!record) throw new Error('The contact could not be found.');
      const warning = await tools.deleteRecord(staffId, contactId, record.document_attachment_path || null);
      if (warning) setError(warning);
      setSuccess('Contact deleted successfully!');
      await loadContacts(staffId);
    } catch (error: any) {
      console.error('Error deleting emergency contact:', error);
      setError(error.message || 'An error occurred while deleting the contact');
    } finally {
      setLoading(false);
    }
  };

  return (
    <MainContent aria-label="Main content">
      <Section aria-labelledby="staff-emergency-contact-title">
        <div style={{ marginTop: '10px' }}>
          <FlexRow>
            <Column style={{ flex: '1', minWidth: '0' }}>
              <Title id="staff-emergency-contact-title">Staff Emergency Contact</Title>
              <Divider aria-hidden="true" />
              <Paragraph>
                Maintain up-to-date emergency contact information for rapid response in critical situations.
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

          <FormSection id="document-form">
        {staffInfo && (
        <FormHeading>
            {editingContactId ? 'Edit Emergency Contact' : 'Add New Emergency Contact'} For: {staffInfo.name} {staffInfo.employeeNumber}
          </FormHeading>
        )}
        {staffInfoError && <ErrorMessage>{staffInfoError}</ErrorMessage>}

        {!basicInfoCompleted && (
          <WarningBox>
            <strong>⚠️ Notice:</strong> Please complete the Basic Information form first before entering data on this page.
          </WarningBox>
        )}
        
        {error && <ErrorMessage>{error}</ErrorMessage>}
        {tools.pdfError && <ErrorMessage role="alert">{tools.pdfError}</ErrorMessage>}
        {success && <SuccessMessage>{success}</SuccessMessage>}

        {!showForm && (
          <div style={{ display: 'flex', alignItems: 'baseline', flexWrap: 'wrap', gap: '10px' }}>
            <AddButton onClick={handleAddNew} disabled={!basicInfoCompleted || loading || tools.printing}>Add New Emergency Contact</AddButton>
            <SubmitButton type="button" disabled={!staffInfo || loading || recordsLoadFailed || !contacts.length || tools.printing} onClick={() => {
              if (staffInfo) { const report = emergencyContactReport(contacts); void tools.print(staffInfo, report.columns, report.rows); }
            }}>{tools.printing ? 'Generating PDF...' : 'Print to PDF'}</SubmitButton>
          </div>
        )}

        {showForm && (
          <FormContainer onSubmit={handleSubmit}>
            <h3 style={{ color: '#1177BB', marginBottom: '15px' }}>
              {editingContactId ? 'Edit Emergency Contact' : 'Add New Emergency Contact'}
            </h3>
            
            <RecordFormLayout><RecordFields>
            <FieldRow>
              <FieldColumn>
                <Label htmlFor="contact_name">Contact Name *</Label>
                <Input
                  type="text"
                  id="contact_name"
                  name="contact_name"
                  value={formData.contact_name}
                  onChange={handleInputChange}
                  placeholder="Enter contact name"
                  required
                  disabled={loading}
                />
              </FieldColumn>
              <FieldColumn>
                <Label htmlFor="relationship">Relationship</Label>
                <Input
                  type="text"
                  id="relationship"
                  name="relationship"
                  value={formData.relationship}
                  onChange={handleInputChange}
                  placeholder="e.g., Spouse, Parent, Sibling"
                  disabled={loading}
                />
              </FieldColumn>
            </FieldRow>

            <FieldRow>
              <FieldColumn>
                <Label htmlFor="phone_number">Phone Number</Label>
                <Input
                  type="tel"
                  id="phone_number"
                  name="phone_number"
                  value={formData.phone_number}
                  onChange={handleInputChange}
                  placeholder="Enter phone number"
                  disabled={loading}
                />
              </FieldColumn>
              <FieldColumn>
                <Label htmlFor="email">Email Address</Label>
                <Input
                  type="email"
                  id="email"
                  name="email"
                  value={formData.email}
                  onChange={handleInputChange}
                  placeholder="Enter email address"
                  disabled={loading}
                />
              </FieldColumn>
            </FieldRow>
            </RecordFields><StaffAttachmentPanel tools={tools} disabled={loading} /></RecordFormLayout>

            <div style={{ marginTop: '20px' }}>
              <SubmitButton type="submit" disabled={loading || tools.invalid}>
                {loading ? 'Saving...' : editingContactId ? 'Update Contact' : 'Add Contact'}
              </SubmitButton>
              <CancelButton type="button" onClick={handleCancel} disabled={loading}>
                Cancel
              </CancelButton>
            </div>
          </FormContainer>
        )}

        {!showForm && contacts.length > 0 && (
          <Table>
            <thead>
              <tr>
                <Th>Contact Name</Th>
                <Th>Relationship</Th>
                <Th>Phone Number</Th>
                <Th>Email</Th>
                <Th>Actions</Th>
              </tr>
            </thead>
            <tbody>
              {contacts.map((contact) => (
                <tr key={contact.contact_id}>
                  <Td>{contact.contact_name || 'N/A'}</Td>
                  <Td>{contact.relationship || 'N/A'}</Td>
                  <Td>{contact.phone_number || 'N/A'}</Td>
                  <Td>{contact.email || 'N/A'}</Td>
                  <Td>
                    <ActionButton 
                      $variant="edit" 
                      onClick={() => handleEdit(contact)}
                      disabled={loading || tools.printing}
                    >
                      Edit
                    </ActionButton>
                    <ActionButton 
                      $variant="delete" 
                      onClick={() => handleDelete(contact.contact_id)}
                      disabled={loading || tools.printing}
                    >
                      Delete
                    </ActionButton>
                  </Td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}

        {!showForm && contacts.length === 0 && !loading && !recordsLoadFailed && (
          <EmptyState>
            No emergency contacts added yet. Click "Add New Emergency Contact" to get started.
          </EmptyState>
        )}
      </FormSection>
    </MainContent>
  );
};
