import React, { useEffect, useState } from 'react';
import styled from 'styled-components';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../../../contexts/AuthContext';
import { supabase } from '../../../../lib/supabase';
import { getPDFLogo } from '../../../../utils/companyLogo';
import { getDocumentAttachmentPath, isPdfDocumentAttachment, isValidDocumentAttachment } from './documentTypeDetails';
import { createStaffRecordsPdf } from './staffRecordsPdf';
import { describeRecordSaveFailure } from './staffRecordSaveFailure';

export const RecordFormLayout = styled.div`
  display: grid;
  grid-template-columns: minmax(0, 0.9fr) minmax(0, 1.1fr);
  gap: 24px;
  align-items: stretch;
  @media (max-width: 768px) { grid-template-columns: minmax(0, 1fr); }
`;

export const RecordFields = styled.div`
  display: flex;
  flex-direction: column;
  gap: 15px;
`;

const Panel = styled.div`
  display: flex;
  flex-direction: column;
  gap: 10px;
  min-width: 0;
  color: #555;
  font-size: 13px;
`;
const Preview = styled.div`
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
  @media (max-width: 768px) { min-height: 450px; iframe { min-height: 450px; } }
`;
const Label = styled.label`font-weight: 600; color: #1177bb; font-size: 14px;`;
const Discard = styled.button`
  align-self: flex-start; padding: 0; border: 0; background: none;
  color: #1177bb; font: inherit; font-weight: 600; cursor: pointer; text-decoration: underline;
  &:disabled { color: #888; cursor: not-allowed; }
`;
const ErrorText = styled.div`color: #c33; background: #fee; padding: 10px; border: 1px solid #fcc; border-radius: 6px;`;

export function useStaffRecordTools(table: string, idColumn: string, sourcePath: string, reportTitle: string, bucket = 'staff-permit-images') {
  const navigate = useNavigate();
  const { userProfile } = useAuth();
  const [path, setPath] = useState<string | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState('');
  const [attachmentError, setAttachmentError] = useState('');
  const [invalid, setInvalid] = useState(false);
  const [printing, setPrinting] = useState(false);
  const [pdfError, setPdfError] = useState('');

  useEffect(() => {
    let cancelled = false;
    setPreview('');
    if (file) {
      const url = URL.createObjectURL(file);
      setPreview(url);
      return () => URL.revokeObjectURL(url);
    }
    if (path) {
      void supabase.storage.from(bucket).createSignedUrl(path, 3600).then(({ data, error }) => {
        if (cancelled) return;
        if (error) throw error;
        setPreview(data.signedUrl);
      }).catch(error => {
        if (!cancelled) {
          console.error('Error loading attachment:', error);
          setAttachmentError('Unable to load the attachment. Please check your connection and permissions.');
        }
      });
    }
    return () => { cancelled = true; };
  }, [file, path, bucket]);

  const reset = (savedPath: string | null = null) => {
    setPath(savedPath); setFile(null); setAttachmentError(''); setInvalid(false);
  };
  const choose = (event: React.ChangeEvent<HTMLInputElement>) => {
    const selected = event.target.files?.[0];
    event.target.value = '';
    if (!selected) return;
    if (!isValidDocumentAttachment(selected)) {
      setFile(null); setInvalid(true); setAttachmentError('Choose a JPEG, PNG, WebP or PDF file up to 5 MB.');
      return;
    }
    setFile(selected); setInvalid(false); setAttachmentError('');
  };
  const remove = async (target: string): Promise<boolean> => {
    try {
      const { data, error } = await supabase.storage.from(bucket).remove([target]);
      if (error) throw error;
      if (!data?.length) throw new Error('Storage did not confirm removal of the attachment.');
      return true;
    } catch (error) {
      console.error('Error removing attachment:', error);
      return false;
    }
  };
  const save = async (staffId: number, id: number | null, fields: Record<string, string | null>): Promise<string | null> => {
    if (invalid) throw new Error('Choose a valid attachment or discard the selected file.');
    let uploadedPath: string | null = null;
    let failureStatus: number | null = null;
    try {
      if (file) {
        const newPath = getDocumentAttachmentPath(staffId, crypto.randomUUID(), file.type);
        const { error } = await supabase.storage.from(bucket).upload(newPath, file, { contentType: file.type });
        if (error) throw new Error(`Attachment upload failed: ${error.message}`);
        uploadedPath = newPath;
      }
      const data = { ...fields, document_attachment_path: uploadedPath || path };
      const query = supabase.from(table);
      const result = id !== null
        ? await query.update(data).eq(idColumn, id).eq('staff_id', staffId).select(idColumn)
        : await query.insert({ staff_id: staffId, ...data }).select(idColumn);
      if (result.error) {
        failureStatus = result.status;
        throw result.error;
      }
      if (!result.data?.length) throw new Error('The record could not be saved or found for this staff member.');
    } catch (error) {
      throw new Error(await describeRecordSaveFailure(error, failureStatus, uploadedPath, remove));
    }
    return path && uploadedPath && !(await remove(path)) ? 'Record saved, but the previous attachment could not be removed from storage.' : null;
  };
  const deleteRecord = async (staffId: number, id: number, savedPath: string | null): Promise<string | null> => {
    const { data, error } = await supabase.from(table).delete().eq(idColumn, id).eq('staff_id', staffId).select(idColumn);
    if (error) throw new Error(error.message);
    if (!data?.length) throw new Error('The record could not be found for this staff member.');
    return savedPath && !(await remove(savedPath)) ? 'Record deleted, but its attachment could not be removed from storage.' : null;
  };
  const print = async (staff: { name: string; employeeNumber: string }, columns: string[], rows: string[][]) => {
    if (!rows.length || printing) return;
    setPrinting(true); setPdfError('');
    try {
      const logoBase64 = await getPDFLogo();
      const doc = createStaffRecordsPdf({ title: reportTitle, summary: `Total Records: ${rows.length}`, staff, logoBase64, currentUser: { profile: userProfile }, columns, rows, orientation: 'landscape' });
      const key = `pdf_${reportTitle.replace(/\s+/g, '_')}_${Date.now()}`;
      sessionStorage.setItem(key, doc.output('datauristring'));
      sessionStorage.setItem('pdf_source_section', sourcePath);
      sessionStorage.setItem('pdf_source_path', sourcePath);
      navigate(`/pdf-viewer/${key}`);
    } catch (error) {
      console.error('Error generating PDF:', error);
      setPdfError('Unable to generate the PDF. Please try again.');
    } finally { setPrinting(false); }
  };
  return { path, file, preview, attachmentError, setAttachmentError, invalid, printing, pdfError, reset, choose, save, deleteRecord, print };
}

export function StaffAttachmentPanel({ tools, disabled }: { tools: ReturnType<typeof useStaffRecordTools>; disabled: boolean }) {
  const isPdf = isPdfDocumentAttachment(tools.file, tools.path);
  return <Panel>
    <Label htmlFor="staffAttachment">Document Attachment</Label>
    <input id="staffAttachment" type="file" accept="image/jpeg,image/png,image/webp,application/pdf,.pdf" onChange={tools.choose} disabled={disabled} />
    <span>{tools.path || tools.file ? 'Choose a new file to replace the current one. ' : ''}JPEG, PNG, WebP or PDF; maximum 5 MB. Saved with the form.</span>
    {(tools.file || tools.invalid) && <Discard type="button" disabled={disabled} onClick={() => tools.reset(tools.path)}>Discard selected file</Discard>}
    {tools.attachmentError && <ErrorText role="alert">{tools.attachmentError}</ErrorText>}
    {tools.preview && isPdf && <a href={tools.preview} target="_blank" rel="noopener noreferrer">Open PDF in a new tab</a>}
    <Preview>{tools.preview ? isPdf
      ? <iframe src={tools.preview} title="Document PDF preview" />
      : <img src={tools.preview} alt="Document attachment" onError={() => tools.setAttachmentError('Unable to display the document image. Please select a valid image.')} />
      : 'No document attachment selected'}</Preview>
  </Panel>;
}
