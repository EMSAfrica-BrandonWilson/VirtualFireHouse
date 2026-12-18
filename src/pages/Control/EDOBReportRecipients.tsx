import React, { useState, useEffect , useCallback} from 'react';
import styled from 'styled-components';
import { usePageImage } from '../../hooks/usePageImage';
import { supabase } from '../../lib/supabase';
import { useModal } from '../../hooks/useModal';
import {
  FormButton,
  FormField,
  FormGrid,
  FormInput,
  FormLabel,
  FormPanel,
  FormSectionTitle,
  FormSelect
} from '../../components/forms/FormDesignSystem';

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

const SubTitle = FormSectionTitle;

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

const ImagePlaceholder = styled.div`
  width: 224px;
  height: 160px;
  background: #f5f5f5;
  border-radius: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #666;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
`;

const FormContainer = FormPanel;
const FormGroup = FormField;
const Label = FormLabel;
const Select = FormSelect;
const Input = FormInput;

const SelectRow = styled.div`
  display: flex;
  align-items: stretch;
  gap: 10px;
`;

const AssignmentGrid = FormGrid;
const OptionsButton = FormButton;
const BucketGrid = FormGrid;

const SelectedStaffDisplay = styled.div`
  min-height: 76px;
  margin-top: 15px;
  padding: 15px;
  background-color: white;
  border: 1px solid #9cb8cf;
  border-radius: 3px;
`;

const SelectedStaffName = styled.div`
  color: #1177BB;
  font-size: 16px;
  margin-bottom: 8px;
`;



const SelectedStaffDetails = styled.div`
  font-size: 13px;
  color: #666;
`;

const LoadingText = styled.div`
  padding: 20px;
  text-align: center;
  color: #666;
  font-style: italic;
`;



// Modal Styles
const ModalOverlay = styled.div`
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background-color: rgba(0, 0, 0, 0.5);
  display: flex;
  justify-content: center;
  align-items: center;
  z-index: 1000;
`;

const ModalContent = styled.div`
  background: white;
  padding: 24px;
  border: 2px solid #1177BB;
  border-radius: 4px;
  box-shadow: 0 6px 24px rgba(0, 0, 0, 0.2);
  max-width: 680px;
  width: 90%;
  max-height: 85vh;
  overflow-y: auto;
  text-align: center;
`;

const ModalTitle = styled.h3`
  color: #1177BB;
  margin: -24px -24px 22px;
  padding: 14px 24px;
  border-bottom: 3px solid #FF9900;
  background: #eef5fa;
  text-align: left;
  font-size: 1.2rem;
`;

const ModalText = styled.p`
  color: #333;
  margin-bottom: 20px;
  line-height: 1.5;
  font-size: 1.1rem;
  font-weight: 500;
`;

const ModalButton = styled.button`
  background-color: #1177BB;
  color: white;
  border: 1px solid #1177BB;
  padding: 8px 18px;
  border-radius: 3px;
  cursor: pointer;
  font-size: 14px;
  font-weight: bold;
  transition: background-color 0.2s;

  &:hover:not(:disabled) {
    background-color: #0f5a8a;
  }

  &:disabled {
    opacity: 0.6;
    cursor: not-allowed;
  }
`;

interface PDFReport {
  type: string;
  name: string;
}

interface StaffMember {
  employee_number: string;
  first_name: string;
  last_name: string;
  email_address: string;
}

export const EDOBReportRecipients: React.FC = () => {
  const { imageUrl, loading: imageLoading } = usePageImage('edob-report-recipients', '/images/ControlRoom.png');
  const { showModal } = useModal();
  
  // State for PDF reports dropdown
  const [selectedReport, setSelectedReport] = useState('');
  const [availableReports, setAvailableReports] = useState<PDFReport[]>([]);
  const [newReportName, setNewReportName] = useState('');
  const [loadingReports, setLoadingReports] = useState(false);
  const [addingReport, setAddingReport] = useState(false);
  const [showReportOptionsModal, setShowReportOptionsModal] = useState(false);
  const [editingReportId, setEditingReportId] = useState<string | null>(null);
  const [editingReportName, setEditingReportName] = useState('');
  const [reportActionId, setReportActionId] = useState<string | null>(null);

  // State for staff search
  const [searchTerm, setSearchTerm] = useState('');
  const [staffMembers, setStaffMembers] = useState<StaffMember[]>([]);
  const [_filteredStaff, setFilteredStaff] = useState<StaffMember[]>([]);
  const [loadingStaff, setLoadingStaff] = useState(false);
  const [selectedStaff, setSelectedStaff] = useState<StaffMember | null>(null);

  // State for recipients (now from database)
  const [recipients, setRecipients] = useState<Array<{
    id: string;
    employee_number: string;
    first_name: string;
    last_name: string;
    email_address: string;
    report_type: string;
  }>>([]);
  const [loadingRecipients, setLoadingRecipients] = useState(false);

  // State for selected recipients to remove
  const [selectedRecipients, setSelectedRecipients] = useState<Set<string>>(new Set());

  // State for duplicate modal
  const [showDuplicateModal, setShowDuplicateModal] = useState(false);
  const [duplicateRecipientInfo, setDuplicateRecipientInfo] = useState<{
    name: string;
    email: string;
    reportName: string;
  } | null>(null);

  // Filter staff based on search term (real-time filtering)
  useEffect(() => {
    if (searchTerm.trim() === '') {
      setFilteredStaff(staffMembers);
    } else {
      const searchLower = searchTerm.toLowerCase().trim();
      
      const filtered = staffMembers.filter(staff => {
        // Search by employee number (exact or partial match)
        const employeeNumberMatch = staff.employee_number?.toLowerCase().includes(searchLower);
        
        // Search by first name (exact or partial match)
        const firstNameMatch = staff.first_name?.toLowerCase().includes(searchLower);
        
        // Search by last name (exact or partial match) 
        const lastNameMatch = staff.last_name?.toLowerCase().includes(searchLower);
        
        return employeeNumberMatch || firstNameMatch || lastNameMatch;
      });
      
      setFilteredStaff(filtered);
    }
  }, [searchTerm, staffMembers]);



  const loadStaffMembers = useCallback(async () => {
    setLoadingStaff(true);
    try {
      console.log('Loading staff from 02_admin_staff_1_registration table...');
      
      // Query the 02_admin_staff_1_registration table with correct field names
      const { data, error } = await supabase
        .from('02_admin_staff_1_registration')
        .select('employee_number, first_name, last_name, email_address')
        .order('last_name', { ascending: true });

      if (error) {
        console.error('Error loading staff from staff_basic_info:', error);
        setStaffMembers([]);
        await showModal('Error Loading Staff Data', `Error loading staff data: ${error.message}. Please check the database.`, 'error');
        return;
      }

      console.log('Raw staff data from 02_admin_staff_1_registration:', data);

      if (!data || data.length === 0) {
        console.log('No staff data found in 02_admin_staff_1_registration');
        setStaffMembers([]);
        await showModal('No Staff Data Found', 'No staff data found in the database.', 'warning');
        return;
      }

      // Map the data to our expected format
      const mappedStaff = data.map((staff: any) => ({
        employee_number: staff.employee_number || '',
        first_name: staff.first_name || '',
        last_name: staff.last_name || '',
        email_address: staff.email_address || ''
      }));
      
      console.log('Mapped staff data:', mappedStaff);
      setStaffMembers(mappedStaff);
    } catch (err) {
      console.error('Error loading staff members:', err);
      await showModal('Error', 'Error loading staff members from the database.', 'error');
    } finally {
      setLoadingStaff(false);
    }
  }, [showModal]);

  const loadReports = useCallback(async () => {
    setLoadingReports(true);
    try {
      const { data, error } = await supabase
        .from('edob_report_names')
        .select('id, name')
        .order('created_at', { ascending: true });

      if (error) {
        console.error('Error loading report names:', error);
        await showModal('Error Loading Reports', `Error loading report names: ${error.message}`, 'error');
        return;
      }

      setAvailableReports((data || []).map((report) => ({
        type: report.id,
        name: report.name
      })));
    } catch (err) {
      console.error('Error loading report names:', err);
      await showModal('Error', 'Error loading report names from the database.', 'error');
    } finally {
      setLoadingReports(false);
    }
  }, [showModal]);

  const loadRecipients = useCallback(async () => {
    setLoadingRecipients(true);
    try {
      console.log('Loading recipients from report_recipients table...');

      // Query the report_recipients table
      const { data, error } = await supabase
        .from('report_recipients')
        .select('*')
        .order('created_at', { ascending: true });

      if (error) {
        console.error('Error loading recipients:', error);
        await showModal('Error Loading Recipients', `Error loading recipients: ${error.message}. Please check the database.`, 'error');
        setRecipients([]);
        return;
      }

      console.log('Loaded recipients from database:', data);
      setRecipients(data || []);
    } catch (err) {
      console.error('Error loading recipients:', err);
      await showModal('Error', 'Error loading recipients from the database.', 'error');
    } finally {
      setLoadingRecipients(false);
    }
  }, [showModal]);

  // Load staff members, report names, and recipients on component mount
  useEffect(() => {
    loadStaffMembers();
    loadReports();
    loadRecipients();
  }, [loadRecipients, loadReports, loadStaffMembers]);

  const handleAddReport = async () => {
    const reportName = newReportName.trim();
    if (!reportName) return;

    const existingReport = availableReports.find(
      report => report.name.toLocaleLowerCase() === reportName.toLocaleLowerCase()
    );
    if (existingReport) {
      setSelectedReport(existingReport.type);
      setNewReportName('');
      await showModal('Report Already Exists', `The report "${existingReport.name}" is already available.`, 'warning');
      return;
    }

    setAddingReport(true);
    try {
      const { data, error } = await supabase
        .from('edob_report_names')
        .insert([{ name: reportName }])
        .select('id, name')
        .single();

      if (error) {
        console.error('Error adding report name:', error);
        await showModal('Error Adding Report', `Error adding report: ${error.message}`, 'error');
        return;
      }

      setAvailableReports(previous => [...previous, { type: data.id, name: data.name }]);
      setSelectedReport(data.id);
      setNewReportName('');
      await showModal('Success', `The report "${data.name}" was added. Its recipient bucket is now available.`, 'success');
    } catch (err) {
      console.error('Error adding report name:', err);
      await showModal('Error', 'Error adding the report name to the database.', 'error');
    } finally {
      setAddingReport(false);
    }
  };

  const handleUpdateReport = async (report: PDFReport) => {
    const updatedName = editingReportName.trim();
    if (!updatedName) return;

    const existingReport = availableReports.find(item =>
      item.type !== report.type && item.name.toLocaleLowerCase() === updatedName.toLocaleLowerCase()
    );
    if (existingReport) {
      await showModal('Report Already Exists', `The report "${existingReport.name}" is already available.`, 'warning');
      return;
    }

    setReportActionId(report.type);
    try {
      const { error } = await supabase
        .from('edob_report_names')
        .update({ name: updatedName })
        .eq('id', report.type);

      if (error) {
        console.error('Error updating report name:', error);
        await showModal('Error Updating Report', `Error updating report: ${error.message}`, 'error');
        return;
      }

      setAvailableReports(previous => previous.map(item =>
        item.type === report.type ? { ...item, name: updatedName } : item
      ));
      setEditingReportId(null);
      setEditingReportName('');
      await showModal('Success', 'The report name was updated.', 'success');
    } catch (err) {
      console.error('Error updating report name:', err);
      await showModal('Error', 'Error updating the report name.', 'error');
    } finally {
      setReportActionId(null);
    }
  };

  const handleDeleteReport = async (report: PDFReport) => {
    const recipientCount = recipients.filter(item => item.report_type === report.type).length;
    if (recipientCount > 0) {
      await showModal(
        'Report In Use',
        `Remove the ${recipientCount} recipient${recipientCount === 1 ? '' : 's'} from "${report.name}" before deleting this report.`,
        'warning'
      );
      return;
    }

    if (!window.confirm(`Delete the report "${report.name}"?`)) return;

    setReportActionId(report.type);
    try {
      const { error } = await supabase
        .from('edob_report_names')
        .delete()
        .eq('id', report.type);

      if (error) {
        console.error('Error deleting report name:', error);
        await showModal('Error Deleting Report', `Error deleting report: ${error.message}`, 'error');
        return;
      }

      setAvailableReports(previous => previous.filter(item => item.type !== report.type));
      if (selectedReport === report.type) setSelectedReport('');
      if (editingReportId === report.type) {
        setEditingReportId(null);
        setEditingReportName('');
      }
      await showModal('Success', 'The report was deleted.', 'success');
    } catch (err) {
      console.error('Error deleting report name:', err);
      await showModal('Error', 'Error deleting the report name.', 'error');
    } finally {
      setReportActionId(null);
    }
  };

  const handleAddRecipient = async () => {
    if (!selectedStaff || !selectedReport) return;

    const selectedReportInfo = availableReports.find(r => r.type === selectedReport);
    if (!selectedReportInfo) return;

    // Check for duplicate entries (same employee_number and same report_type)
    const isDuplicate = recipients.some(recipient => 
      recipient.employee_number === selectedStaff.employee_number && 
      recipient.report_type === selectedReport
    );

    if (isDuplicate) {
      // Show modal with duplicate information
      setDuplicateRecipientInfo({
        name: `${selectedStaff.first_name} ${selectedStaff.last_name}`,
        email: selectedStaff.email_address,
        reportName: selectedReportInfo.name
      });
      setShowDuplicateModal(true);
      return;
    }

    try {
      // Insert into database
      const { data, error } = await supabase
        .from('report_recipients')
        .insert([
          {
            employee_number: selectedStaff.employee_number,
            first_name: selectedStaff.first_name,
            last_name: selectedStaff.last_name,
            email_address: selectedStaff.email_address,
            report_type: selectedReport
          }
        ])
        .select();

      if (error) {
        console.error('Error adding recipient to database:', error);
        await showModal('Error Adding Recipient', `Error adding recipient: ${error.message}`, 'error');
        return;
      }

      console.log('Recipient added to database:', data);
      
      // Reload recipients from database to reflect changes
      await loadRecipients();
      
      // Clear selection
      setSelectedStaff(null);
      setSearchTerm('');
      
      await showModal('Success', 'Recipient added successfully!', 'success');
    } catch (err) {
      console.error('Error adding recipient:', err);
      await showModal('Error', 'Error adding recipient to the database.', 'error');
    }
  };

  const handleCloseDuplicateModal = () => {
    setShowDuplicateModal(false);
    setDuplicateRecipientInfo(null);
    // Clear the form when closing the duplicate modal
    setSelectedStaff(null);
    setSelectedReport('');
    setSearchTerm('');
  };

  const handleSelectRecipient = (recipientId: string) => {
    setSelectedRecipients(prev => {
      const newSet = new Set(prev);
      if (newSet.has(recipientId)) {
        newSet.delete(recipientId);
      } else {
        newSet.add(recipientId);
      }
      return newSet;
    });
  };

  const handleRemoveSelected = async () => {
    if (selectedRecipients.size === 0) {
      await showModal('No Selection', 'Please select recipients to remove.', 'warning');
      return;
    }

    try {
      // Convert selected IDs to array
      const selectedIds = Array.from(selectedRecipients);
      
      // Delete from database
      const { error } = await supabase
        .from('report_recipients')
        .delete()
        .in('id', selectedIds);

      if (error) {
        console.error('Error removing recipients from database:', error);
        await showModal('Error Removing Recipients', `Error removing recipients: ${error.message}`, 'error');
        return;
      }

      console.log('Recipients removed from database');
      
      // Reload recipients from database to reflect changes
      await loadRecipients();
      
      // Clear selection
      setSelectedRecipients(new Set());
      
      await showModal('Success', 'Selected recipients removed successfully!', 'success');
    } catch (err) {
      console.error('Error removing recipients:', err);
      await showModal('Error', 'Error removing recipients from the database.', 'error');
    }
  };

  return (
    <MainContent aria-label="Main content">
      {/* Header Section */}
      <Section aria-labelledby="recipients-title">
        <div style={{ marginTop: '10px' }}>
          <FlexRow>
            <Column style={{ flex: '1', minWidth: '0' }}>
              <Title id="recipients-title">
                eDOB Incident Report Recipients
              </Title>
              <Divider aria-hidden="true" />
              <Paragraph>
                The eDOB Incident Report Recipients system provides a comprehensive framework for identifying, managing, and distributing emergency incident reports to designated personnel and agencies. This system ensures that critical incident information is properly disseminated to all relevant stakeholders according to established protocols and regulatory requirements.
              </Paragraph>
            </Column>
            <ImageColumn>
              {imageLoading ? (
                <ImagePlaceholder>
                  Loading image...
                </ImagePlaceholder>
              ) : imageUrl ? (
                <HeaderImage 
                  src={imageUrl} 
                  alt="eDOB Incident Report Recipients" 
                  onError={(e: React.SyntheticEvent<HTMLImageElement>) => {
                    e.currentTarget.src = '/images/ControlRoom.png';
                  }}
                />
              ) : (
                <ImagePlaceholder>
                  No image available
                </ImagePlaceholder>
              )}
            </ImageColumn>
          </FlexRow>
        </div>
      </Section>

      {/* Distribution Management Section */}
      <Section aria-labelledby="distribution-management">
        <SubTitle id="distribution-management">
          Assign Recipients
        </SubTitle>
            <FormContainer>
              <AssignmentGrid>
                <div>
                  <FormGroup>
                    <Label htmlFor="pdf-report">Select Report Recipient Bucket</Label>
                    <SelectRow>
                      <Select
                        id="pdf-report"
                        value={selectedReport}
                        onChange={(e) => setSelectedReport(e.target.value)}
                        disabled={loadingReports}
                      >
                        <option value="">
                          {loadingReports ? 'Loading reports...' : 'Choose a report...'}
                        </option>
                        {availableReports.map((report) => (
                          <option key={report.type} value={report.type}>
                            {report.name}
                          </option>
                        ))}
                      </Select>
                      <OptionsButton
                        type="button"
                        onClick={() => setShowReportOptionsModal(true)}
                      >
                        Options
                      </OptionsButton>
                    </SelectRow>
                  </FormGroup>

                  <FormGroup style={{ marginBottom: 0 }}>
                    <Label htmlFor="staff-search">Search Report Recipients</Label>
                    <Input
                      id="staff-search"
                      type="text"
                      placeholder="Search by employee number, first name, or last name..."
                      value={searchTerm}
                      onChange={(e) => {
                        setSearchTerm(e.target.value);
                        if (e.target.value.trim() !== '') {
                          const searchLower = e.target.value.toLowerCase().trim();
                          const filtered = staffMembers.filter(staff => {
                            const employeeNumberMatch = String(staff.employee_number || '').toLowerCase().includes(searchLower);
                            const firstNameMatch = String(staff.first_name || '').toLowerCase().includes(searchLower);
                            const lastNameMatch = String(staff.last_name || '').toLowerCase().includes(searchLower);
                            return employeeNumberMatch || firstNameMatch || lastNameMatch;
                          });
                          if (filtered.length === 1) {
                            setSelectedStaff(filtered[0]);
                          }
                        }
                      }}
                    />
                  </FormGroup>
                  {loadingStaff ? <LoadingText>Loading staff members...</LoadingText> : null}
                </div>

                <FormGroup style={{ marginBottom: 0 }}>
                  <Label>Employee Details</Label>
                  <SelectedStaffDisplay id="recipient-info">
                    {selectedStaff ? (
                      <SelectedStaffName>
                        <div style={{ marginBottom: '4px' }}>
                          <span style={{ fontWeight: 'bold' }}>Employee #:</span> {selectedStaff.employee_number}
                        </div>
                        <div>
                          {selectedStaff.first_name} {selectedStaff.last_name} -{' '}
                          <a
                            href={`mailto:${selectedStaff.email_address}`}
                            style={{ color: '#1177BB', textDecoration: 'none' }}
                          >
                            {selectedStaff.email_address}
                          </a>
                        </div>
                      </SelectedStaffName>
                    ) : (
                      <SelectedStaffDetails style={{ fontStyle: 'italic', color: '#999' }}>
                        No recipient selected
                      </SelectedStaffDetails>
                    )}
                  </SelectedStaffDisplay>
                </FormGroup>
              </AssignmentGrid>

              <FormGroup style={{ marginBottom: '0', marginTop: '25px' }}>
                <div style={{ borderTop: '2px solid #1177BB', marginBottom: '15px' }}></div>
                <div style={{ textAlign: 'right' }}>
                  <button
                    onClick={handleAddRecipient}
                    disabled={!selectedStaff || !selectedReport}
                    style={{
                      backgroundColor: selectedStaff && selectedReport ? '#1177BB' : '#ccc',
                      color: 'white',
                      border: 'none',
                      padding: '10px 20px',
                      borderRadius: '6px',
                      cursor: selectedStaff && selectedReport ? 'pointer' : 'not-allowed',
                      fontSize: '16px',
                      fontWeight: 'bold'
                    }}
                    title={selectedStaff && selectedReport ? 'Add recipient to the list' : 'Please select both a PDF report and staff member'}
                  >
                    Add Recipient
                  </button>
                </div>
              </FormGroup>
            </FormContainer>

            <SubTitle>
              Report Recipient Bucket Lists
            </SubTitle>
            <FormContainer>
              {loadingRecipients || loadingReports ? (
                <div style={{ textAlign: 'center', color: '#666', padding: '20px' }}>
                  Loading report recipient buckets...
                </div>
              ) : availableReports.length === 0 ? (
                <div style={{ textAlign: 'center', color: '#999', fontStyle: 'italic', padding: '20px' }}>
                  Add a report name to create its recipient bucket list.
                </div>
              ) : (
                <div>
                  <BucketGrid>
                  {availableReports.map((report) => {
                    const bucketRecipients = recipients.filter(
                      recipient => recipient.report_type === report.type
                    );

                    return (
                      <section
                        key={report.type}
                        aria-labelledby={`report-bucket-${report.type}`}
                        style={{ marginBottom: '20px' }}
                      >
                        <div style={{
                          backgroundColor: '#1177BB',
                          color: 'white',
                          padding: '10px 12px',
                          borderRadius: '6px 6px 0 0',
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center'
                        }}>
                          <h3 id={`report-bucket-${report.type}`} style={{ margin: 0, fontSize: '1.1rem' }}>
                            {report.name}
                          </h3>
                          <span style={{ fontSize: '0.9rem' }}>
                            {bucketRecipients.length} recipient{bucketRecipients.length === 1 ? '' : 's'}
                          </span>
                        </div>
                        <div style={{
                          border: '1px solid #1177BB',
                          borderTop: 0,
                          borderRadius: '0 0 6px 6px',
                          padding: '10px',
                          backgroundColor: '#f9f9f9'
                        }}>
                          {bucketRecipients.length === 0 ? (
                            <div style={{ color: '#777', fontStyle: 'italic', padding: '10px' }}>
                              No recipients added to this bucket yet.
                            </div>
                          ) : bucketRecipients.map((recipient) => (
                            <div
                              key={recipient.id}
                              style={{
                                border: '1px solid #ddd',
                                borderRadius: '6px',
                                padding: '12px',
                                marginBottom: '10px',
                                backgroundColor: 'white'
                              }}
                            >
                              <div style={{
                                display: 'flex',
                                justifyContent: 'space-between',
                                alignItems: 'center',
                                marginBottom: '8px'
                              }}>
                                <div style={{ fontWeight: 'bold', color: '#1177BB', flex: '1' }}>
                                  Employee #: {recipient.employee_number}
                                </div>
                                <input
                                  type="checkbox"
                                  checked={selectedRecipients.has(recipient.id.toString())}
                                  onChange={() => handleSelectRecipient(recipient.id.toString())}
                                  aria-label={`Select ${recipient.first_name} ${recipient.last_name} for removal`}
                                  style={{
                                    width: '16px',
                                    height: '16px',
                                    cursor: 'pointer'
                                  }}
                                />
                              </div>
                              <div style={{ fontSize: '14px', color: '#333' }}>
                                {recipient.first_name} {recipient.last_name} -{' '}
                                <a
                                  href={`mailto:${recipient.email_address}`}
                                  style={{ color: '#1177BB', textDecoration: 'none' }}
                                >
                                  {recipient.email_address}
                                </a>
                              </div>
                            </div>
                          ))}
                        </div>
                      </section>
                    );
                  })}
                  </BucketGrid>

                  {/* Remove Selected Button */}
                  {recipients.length > 0 && (
                    <div style={{ 
                      marginTop: '20px', 
                      textAlign: 'right',
                      borderTop: '2px solid #1177BB',
                      paddingTop: '15px'
                    }}>
                      <button
                        onClick={handleRemoveSelected}
                        disabled={selectedRecipients.size === 0}
                        style={{
                          backgroundColor: selectedRecipients.size > 0 ? '#dc3545' : '#ccc',
                          color: 'white',
                          border: 'none',
                          padding: '10px 20px',
                          borderRadius: '6px',
                          cursor: selectedRecipients.size > 0 ? 'pointer' : 'not-allowed',
                          fontSize: '16px',
                          fontWeight: 'bold'
                        }}
                        title={selectedRecipients.size > 0 ? `Remove ${selectedRecipients.size} selected recipient(s)` : 'Select recipients to remove'}
                      >
                        Remove Selected ({selectedRecipients.size})
                      </button>
                    </div>
                  )}
                </div>
              )}
            </FormContainer>
      </Section>

      {/* Compliance and Reporting Section */}
      <Section aria-labelledby="compliance-reporting">
        <SubTitle id="compliance-reporting">
          Compliance and Regulatory Requirements
        </SubTitle>
        <Paragraph>
          The eDOB Report Recipients system maintains compliance with ICAO regulations, GACAR requirements, and local aviation authority mandates for incident reporting and notification. Distribution lists are regularly updated to reflect organizational changes, regulatory updates, and evolving emergency response protocols, ensuring that all stakeholders receive appropriate incident information according to established guidelines and timelines.
        </Paragraph>
      </Section>

      {showReportOptionsModal && (
        <ModalOverlay onClick={() => setShowReportOptionsModal(false)}>
          <ModalContent
            role="dialog"
            aria-modal="true"
            aria-labelledby="report-options-title"
            onClick={(e) => e.stopPropagation()}
          >
            <ModalTitle id="report-options-title">Manage Report Names</ModalTitle>

            <div style={{ textAlign: 'left', marginBottom: '24px' }}>
              <Label>Current Report Names</Label>
              {availableReports.length === 0 ? (
                <div style={{ color: '#777', fontStyle: 'italic', padding: '12px 0' }}>
                  No report names have been added.
                </div>
              ) : availableReports.map(report => (
                <div
                  key={report.type}
                  style={{
                    display: 'flex',
                    gap: '8px',
                    alignItems: 'center',
                    padding: '8px 0',
                    borderBottom: '1px solid #ddd'
                  }}
                >
                  {editingReportId === report.type ? (
                    <Input
                      value={editingReportName}
                      onChange={(e) => setEditingReportName(e.target.value)}
                      aria-label={`Edit ${report.name}`}
                      autoFocus
                    />
                  ) : (
                    <span style={{ flex: 1, color: '#333' }}>{report.name}</span>
                  )}
                  {editingReportId === report.type ? (
                    <>
                      <OptionsButton
                        type="button"
                        disabled={!editingReportName.trim() || reportActionId === report.type}
                        onClick={() => void handleUpdateReport(report)}
                      >
                        {reportActionId === report.type ? 'Updating...' : 'Update'}
                      </OptionsButton>
                      <OptionsButton
                        type="button"
                        style={{ backgroundColor: '#666' }}
                        disabled={reportActionId === report.type}
                        onClick={() => {
                          setEditingReportId(null);
                          setEditingReportName('');
                        }}
                      >
                        Cancel
                      </OptionsButton>
                    </>
                  ) : (
                    <>
                      <OptionsButton
                        type="button"
                        onClick={() => {
                          setEditingReportId(report.type);
                          setEditingReportName(report.name);
                        }}
                        disabled={reportActionId !== null}
                      >
                        Edit
                      </OptionsButton>
                      <OptionsButton
                        type="button"
                        onClick={() => void handleDeleteReport(report)}
                        disabled={reportActionId !== null}
                        style={{ backgroundColor: '#dc3545' }}
                      >
                        {reportActionId === report.type ? 'Deleting...' : 'Delete'}
                      </OptionsButton>
                    </>
                  )}
                </div>
              ))}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (newReportName.trim() && !addingReport) void handleAddReport();
              }}
              style={{ textAlign: 'left' }}
            >
              <FormGroup>
                <Label htmlFor="modal-new-report-name">New Report Name</Label>
                <Input
                  id="modal-new-report-name"
                  type="text"
                  placeholder="Enter a report name..."
                  value={newReportName}
                  onChange={(e) => setNewReportName(e.target.value)}
                  autoFocus
                />
              </FormGroup>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
                <ModalButton
                  type="button"
                  onClick={() => setShowReportOptionsModal(false)}
                  style={{ backgroundColor: '#666' }}
                >
                  Cancel
                </ModalButton>
                <ModalButton type="submit" disabled={!newReportName.trim() || addingReport}>
                  {addingReport ? 'Adding...' : 'Add Report'}
                </ModalButton>
              </div>
            </form>
          </ModalContent>
        </ModalOverlay>
      )}

      {/* Duplicate Entry Modal */}
      {showDuplicateModal && duplicateRecipientInfo && (
        <ModalOverlay onClick={handleCloseDuplicateModal}>
          <ModalContent onClick={(e) => e.stopPropagation()}>
            <ModalTitle>Duplicate Entry Detected</ModalTitle>
            <ModalText>
              The recipient <strong>{duplicateRecipientInfo.name}</strong> (
              <a 
                href={`mailto:${duplicateRecipientInfo.email}`}
                style={{ color: '#1177BB', textDecoration: 'none' }}
              >
                {duplicateRecipientInfo.email}
              </a>
              ) is already added to <strong>{duplicateRecipientInfo.reportName}</strong>.
              <br /><br />
              Duplicate entries are not allowed.
            </ModalText>
            <ModalButton onClick={handleCloseDuplicateModal}>
              OK
            </ModalButton>
          </ModalContent>
        </ModalOverlay>
      )}
    </MainContent>
  );
};
