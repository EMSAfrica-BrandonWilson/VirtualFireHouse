import React, { useState, useEffect } from 'react';
import styled from 'styled-components';
import { usePageImage } from '../../../../hooks/usePageImage';
import { supabase } from '../../../../lib/supabase';
import { loadStaffHeadingInfo } from './loadStaffHeadingInfo';
import { RecordFields, RecordFormLayout, StaffAttachmentPanel, useStaffRecordTools } from './StaffRecordTools';
import { achievementReport } from './staffAdditionalReports';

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

const TextArea = styled.textarea<{ $hasError?: boolean }>`
  padding: 10px 12px;
  border: 2px solid ${props => props.$hasError ? '#e74c3c' : '#e0e0e0'};
  border-radius: 6px;
  font-size: 14px;
  font-family: inherit;
  transition: border-color 0.3s ease;
  min-height: 80px;
  resize: vertical;
  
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

interface Achievement {
  achievement_id: number;
  staff_id: number;
  achievement_type: string;
  achievement_date: string;
  description: string;
  recognition_details: string;
  document_attachment_path?: string | null;
}

interface AchievementFormData {
  achievement_type: string;
  achievement_date: string;
  description: string;
  recognition_details: string;
}

export const StaffAchievementRecords: React.FC = () => {
  const tools = useStaffRecordTools('02_admin_staff_5_achievements', 'achievement_id', '/admin/register/staff/achievement-records', 'Staff Achievement Records');
  const { imageUrl, loading: imageLoading } = usePageImage('staff', '/images/Staff.png');
  const [formData, setFormData] = useState<AchievementFormData>({
    achievement_type: '',
    achievement_date: '',
    description: '',
    recognition_details: ''
  });

  const [achievements, setAchievements] = useState<Achievement[]>([]);
  const [loading, setLoading] = useState(false);
  const [recordsLoadFailed, setRecordsLoadFailed] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [staffId, setStaffId] = useState<number | null>(null);
  const [editingAchievementId, setEditingAchievementId] = useState<number | null>(null);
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
    loadAchievements(id);
  }, []);

  const loadStaffInfo = async (staffId: number) => {
    try {
      setStaffInfo(await loadStaffHeadingInfo(staffId));
    } catch (error) {
      console.error('Error loading staff info:', error);
      setStaffInfoError('Unable to load staff information. Please check the selected staff member and try again.');
    }
  };

  const loadAchievements = async (staffId: number) => {
    setLoading(true);
    setRecordsLoadFailed(true);
    try {
      const { data, error } = await supabase.functions.invoke('staff-multi-form-crud', {
        method: 'POST',
        body: {
          action: 'list',
          table: '02_admin_staff_5_achievements',
          staff_id: staffId
        }
      });

      if (error) {
        console.error('Error loading achievements:', error);
        setError('Failed to load achievement records');
        return;
      }

      if (!Array.isArray(data?.data)) throw new Error('Invalid achievement records response.');
      setAchievements(data.data);
      setRecordsLoadFailed(false);
    } catch (error: any) {
      console.error('Error loading achievements:', error);
      setError('Failed to load achievement records');
    } finally {
      setLoading(false);
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleAddNew = () => {
    tools.reset();
    setFormData({
      achievement_type: '',
      achievement_date: '',
      description: '',
      recognition_details: ''
    });
    setEditingAchievementId(null);
    setShowForm(true);
    setError('');
    setSuccess('');
  };

  const handleEdit = (achievement: Achievement) => {
    tools.reset(achievement.document_attachment_path || null);
    setFormData({
      achievement_type: achievement.achievement_type || '',
      achievement_date: achievement.achievement_date || '',
      description: achievement.description || '',
      recognition_details: achievement.recognition_details || ''
    });
    setEditingAchievementId(achievement.achievement_id);
    setShowForm(true);
    setError('');
    setSuccess('');
  };

  const handleCancel = () => {
    tools.reset();
    setFormData({
      achievement_type: '',
      achievement_date: '',
      description: '',
      recognition_details: ''
    });
    setEditingAchievementId(null);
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
      const warning = await tools.save(staffId, editingAchievementId, {
        achievement_type: formData.achievement_type || null,
        achievement_date: formData.achievement_date || null,
        description: formData.description || null,
        recognition_details: formData.recognition_details || null
      });
      const message = editingAchievementId !== null ? 'Achievement updated successfully!' : 'Achievement added successfully!';
      handleCancel();
      setSuccess(message);
      if (warning) setError(warning);
      await loadAchievements(staffId);
    } catch (error: any) {
      console.error('Error saving achievement:', error);
      setError(error.message || 'An error occurred while saving the achievement');
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (achievementId: number) => {
    if (!window.confirm('Are you sure you want to delete this achievement record?')) {
      return;
    }

    setLoading(true);
    setError('');
    setSuccess('');

    try {
      if (!staffId) throw new Error('No staff member is selected.');
      const record = achievements.find(item => item.achievement_id === achievementId);
      if (!record) throw new Error('The achievement could not be found.');
      const warning = await tools.deleteRecord(staffId, achievementId, record.document_attachment_path || null);
      if (warning) setError(warning);
      setSuccess('Achievement deleted successfully!');
      await loadAchievements(staffId);
    } catch (error: any) {
      console.error('Error deleting achievement:', error);
      setError(error.message || 'An error occurred while deleting the achievement');
    } finally {
      setLoading(false);
    }
  };

  return (
    <MainContent aria-label="Main content">
      <Section aria-labelledby="staff-achievement-title">
        <div style={{ marginTop: '10px' }}>
          <FlexRow>
            <Column style={{ flex: '1', minWidth: '0' }}>
              <Title id="staff-achievement-title">Staff Achievement Records</Title>
              <Divider aria-hidden="true" />
              <Paragraph>
                Record and celebrate staff achievements, awards, commendations, and notable contributions.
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
            {editingAchievementId ? 'Edit Achievement Record' : 'Add New Achievement Record'} For: {staffInfo.name} {staffInfo.employeeNumber}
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
            <AddButton onClick={handleAddNew} disabled={!basicInfoCompleted || loading || tools.printing}>Add New Achievement</AddButton>
            <SubmitButton type="button" disabled={!staffInfo || loading || recordsLoadFailed || !achievements.length || tools.printing} onClick={() => {
              if (staffInfo) { const report = achievementReport(achievements); void tools.print(staffInfo, report.columns, report.rows); }
            }}>{tools.printing ? 'Generating PDF...' : 'Print to PDF'}</SubmitButton>
          </div>
        )}

        {showForm && (
          <FormContainer onSubmit={handleSubmit}>
            <h3 style={{ color: '#1177BB', marginBottom: '15px' }}>
              {editingAchievementId ? 'Edit Achievement Record' : 'Add New Achievement Record'}
            </h3>
            
            <RecordFormLayout><RecordFields>
            <FieldRow>
              <FieldColumn>
                <Label htmlFor="achievement_type">Achievement Type *</Label>
                <Input
                  type="text"
                  id="achievement_type"
                  name="achievement_type"
                  value={formData.achievement_type}
                  onChange={handleInputChange}
                  placeholder="e.g., Award, Commendation, Recognition"
                  required
                  disabled={loading}
                />
              </FieldColumn>
              <FieldColumn>
                <Label htmlFor="achievement_date">Achievement Date</Label>
                <Input
                  type="date"
                  id="achievement_date"
                  name="achievement_date"
                  value={formData.achievement_date}
                  onChange={handleInputChange}
                  disabled={loading}
                />
              </FieldColumn>
            </FieldRow>

            <FieldRow>
              <FieldColumn>
                <Label htmlFor="description">Description</Label>
                <TextArea
                  id="description"
                  name="description"
                  value={formData.description}
                  onChange={handleInputChange}
                  placeholder="Enter description of the achievement"
                  disabled={loading}
                />
              </FieldColumn>
            </FieldRow>

            <FieldRow>
              <FieldColumn>
                <Label htmlFor="recognition_details">Recognition Details</Label>
                <TextArea
                  id="recognition_details"
                  name="recognition_details"
                  value={formData.recognition_details}
                  onChange={handleInputChange}
                  placeholder="Enter recognition details, awarding authority, etc."
                  disabled={loading}
                />
              </FieldColumn>
            </FieldRow>
            </RecordFields><StaffAttachmentPanel tools={tools} disabled={loading} /></RecordFormLayout>

            <div style={{ marginTop: '20px' }}>
              <SubmitButton type="submit" disabled={loading || tools.invalid}>
                {loading ? 'Saving...' : editingAchievementId ? 'Update Achievement' : 'Add Achievement'}
              </SubmitButton>
              <CancelButton type="button" onClick={handleCancel} disabled={loading}>
                Cancel
              </CancelButton>
            </div>
          </FormContainer>
        )}

        {!showForm && achievements.length > 0 && (
          <Table>
            <thead>
              <tr>
                <Th>Achievement Type</Th>
                <Th>Date</Th>
                <Th>Description</Th>
                <Th>Recognition Details</Th>
                <Th>Actions</Th>
              </tr>
            </thead>
            <tbody>
              {achievements.map((achievement) => (
                <tr key={achievement.achievement_id}>
                  <Td>{achievement.achievement_type || 'N/A'}</Td>
                  <Td>{achievement.achievement_date ? new Date(achievement.achievement_date).toLocaleDateString() : 'N/A'}</Td>
                  <Td>{achievement.description || 'N/A'}</Td>
                  <Td>{achievement.recognition_details || 'N/A'}</Td>
                  <Td>
                    <ActionButton 
                      $variant="edit" 
                      onClick={() => handleEdit(achievement)}
                      disabled={loading || tools.printing}
                    >
                      Edit
                    </ActionButton>
                    <ActionButton 
                      $variant="delete" 
                      onClick={() => handleDelete(achievement.achievement_id)}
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

        {!showForm && achievements.length === 0 && !loading && !recordsLoadFailed && (
          <EmptyState>
            No achievement records added yet. Click "Add New Achievement" to get started.
          </EmptyState>
        )}
      </FormSection>
    </MainContent>
  );
};
