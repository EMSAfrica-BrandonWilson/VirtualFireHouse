import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import styled from 'styled-components';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { usePageImage } from '../../hooks/usePageImage';
import { useAuth } from '../../contexts/AuthContext';
import { supabase } from '../../lib/supabase';
import { applyFinalPageNumbers, setupVFHStandardPDF } from '../../utils/pdfReportHelper';
import { getCompanyLogo } from '../../utils/companyLogo';
import { FormActions, FormButton, FormField, FormInput, FormLabel, FormPanel, FormSectionTitle, FormSelect } from '../../components/forms/FormDesignSystem';
import {
  ALL_SHIFTS, ASSIGNMENT_COLUMNS, RGB, RosterAssignment, STAFF_FIELDS, STAFF_FIELD_LABELS, normalizeAssignment, shiftColour, shiftColourCss, sortAssignments
} from './rosterAssignments';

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

const Column = styled.div`
  flex: 1;
  min-width: 0;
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

const ReportPanel = styled(FormPanel)`
  padding-top: 8px;
`;

const TitleRow = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
  gap: 6px 12px;
  flex-wrap: wrap;
  margin-bottom: 8px;
  padding-bottom: 6px;
  border-bottom: 2px solid #FF9900;
`;

const HeaderFilters = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 12px;

  > ${FormField} {
    margin-bottom: 0;
  }

  ${FormLabel} {
    margin-bottom: 4px;
  }
`;

const ListTable = styled.table`
  width: 100%;
  border-collapse: collapse;
  margin-top: 8px;

  th, td { padding: 8px 10px; border-bottom: 1px solid #d9e2ec; text-align: left; }
  th { background: #1177BB; color: #fff; }
`;

const SelectableRow = styled.tr<{ $selected: boolean }>`
  cursor: pointer;
  background: ${props => (props.$selected ? '#fff3e0' : 'transparent')};
`;

const Message = styled.p<{ $error?: boolean }>`
  color: ${props => (props.$error ? '#b00020' : '#333')};
`;

interface DutyRoster {
  key: string;
  rosterDate: string;
  shiftName: string;
  newestUpdatedAt: string;
  rows: RosterAssignment[];
}

const countAssignedStaff = (rows: RosterAssignment[]) =>
  rows.reduce((total, row) => total + STAFF_FIELDS.filter(field => row[field].trim()).length, 0);


export const DutyRosterReports: React.FC = () => {
  const { imageUrl, loading: imageLoading } = usePageImage('duty-roster-reports', '/images/ControlRoom.png');
  const navigate = useNavigate();
  const { user, userProfile } = useAuth();
  const [selectedDate, setSelectedDate] = useState('');
  const [selectedShift, setSelectedShift] = useState(ALL_SHIFTS);
  const [assignments, setAssignments] = useState<RosterAssignment[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [printing, setPrinting] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setSelectedKey(null);
    setError('');
    setLoading(true);
    let query = supabase
      .from('duty_roster_assignments')
      .select(ASSIGNMENT_COLUMNS)
      .order('roster_date', { ascending: false })
      .order('updated_at', { ascending: false });
    if (selectedDate) query = query.eq('roster_date', selectedDate);
    query.then(({ data, error: queryError }) => {
        if (cancelled) return;
        if (queryError) {
          setAssignments([]);
          setError(`Duty rosters failed to load: ${queryError.message}`);
        } else {
          setAssignments(sortAssignments((data || []).map(normalizeAssignment).filter(Boolean) as RosterAssignment[]));
        }
        setLoading(false);
      });
    return () => { cancelled = true; };
  }, [selectedDate]);

  // One duty roster = one roster date + shift, covering every station and vehicle saved for it.
  const rosters = useMemo<DutyRoster[]>(() => {
    const groups = new Map<string, DutyRoster>();
    assignments.forEach(row => {
      const key = `${row.roster_date}|${row.shift_name.trim().toLowerCase()}`;
      const roster = groups.get(key) || {
        key,
        rosterDate: row.roster_date,
        shiftName: row.shift_name,
        newestUpdatedAt: row.updated_at,
        rows: []
      };
      roster.rows.push(row);
      if (row.updated_at > roster.newestUpdatedAt) roster.newestUpdatedAt = row.updated_at;
      groups.set(key, roster);
    });
    return Array.from(groups.values()).sort((a, b) =>
      b.rosterDate.localeCompare(a.rosterDate) ||
      b.newestUpdatedAt.localeCompare(a.newestUpdatedAt) ||
      a.shiftName.localeCompare(b.shiftName)
    );
  }, [assignments]);

  const shiftOptions = useMemo(
    () => Array.from(new Set(rosters.map(roster => roster.shiftName))).sort((a, b) => a.localeCompare(b)),
    [rosters]
  );
  const visibleRosters = useMemo(
    () => selectedShift === ALL_SHIFTS
      ? rosters
      : rosters.filter(roster => roster.shiftName === selectedShift),
    [rosters, selectedShift]
  );
  const selectedRoster = visibleRosters.find(roster => roster.key === selectedKey) || null;

  const printRoster = async (roster: DutyRoster) => {
    setPrinting(true);
    try {
      const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
      const currentUser = {
        email: user?.email || '',
        profile: {
          display_name: userProfile?.display_name || '',
          full_name: userProfile?.full_name || ''
        }
      };
      const logoBase64 = await getCompanyLogo();
      const pdfData = {
        departmentName: 'King Fahd International Airport',
        departmentType: 'Airport Rescue & Fire Fighting Services',
        reportTitle: `Daily Duty Roster Report - ${roster.shiftName}`,
        summaryText: `Duty Roster Date: ${roster.rosterDate} - ${roster.shiftName} - Total Staff: ${countAssignedStaff(roster.rows)}`,
        currentUser
      };
      const setup = setupVFHStandardPDF({ doc, logoBase64: logoBase64 || undefined, data: pdfData, headerOffsetY: -8 });

      const stations = new Map<string, RosterAssignment[]>();
      roster.rows.forEach(row => stations.set(row.station_name, [...(stations.get(row.station_name) || []), row]));

      // Saved vehicles are stored as "<call sign> <vehicle type>"; the PDF shows the call sign only.
      const { data: vehicleRows } = await supabase
        .from('03_ecc_02_duty_roster_01_station_assignments')
        .select('call_sign, vehicle_type')
        .eq('assignment_date', roster.rosterDate);
      const callSigns = new Map<string, string>();
      (vehicleRows || []).forEach((v: any) => callSigns.set(`${v.call_sign} ${v.vehicle_type}`.trim().toLowerCase(), v.call_sign));
      const callSignOf = (vehicle: string) => callSigns.get(vehicle.trim().toLowerCase()) || vehicle;

      const columnCount = 2 + STAFF_FIELDS.length;
      const colour = shiftColour(roster.shiftName);
      const body: any[][] = [];
      stations.forEach((rows, stationName) => {
        const stationStyle = { fontStyle: 'bold' as const, fillColor: [245, 245, 245] as RGB, textColor: colour };
        body.push([
          { content: stationName, colSpan: columnCount - 2, styles: { ...stationStyle, halign: 'left' as const } },
          { content: `Total Staff: ${countAssignedStaff(rows)}`, colSpan: 2, styles: { ...stationStyle, halign: 'right' as const } }
        ]);
        rows.forEach(row => body.push([callSignOf(row.vehicle), ...STAFF_FIELDS.map(field => row[field] || '-'), row.daily_duty || '-']));
      });

      autoTable(doc, {
        ...setup.tableConfig,
        startY: 38,
        styles: { fontSize: 9, cellPadding: 3, overflow: 'linebreak' as const, ...setup.tableConfig.styles },
        margin: { ...setup.tableConfig.margin, top: 38, bottom: 30 },
        tableWidth: 'auto' as const,
        head: [['Vehicle', ...STAFF_FIELDS.map(field => STAFF_FIELD_LABELS[field]), 'Daily Duty']],
        headStyles: { ...setup.tableConfig.headStyles, fillColor: colour },
        body
      });

      applyFinalPageNumbers(doc, pdfData);
      const dataUri = doc.output('datauristring');
      const fileName = `pdf_Duty_Roster_${roster.rosterDate}_${new Date().toISOString().replace(/[:.]/g, '-')}`;
      sessionStorage.setItem(fileName, dataUri);
      sessionStorage.setItem('pdf_source_section', '/control/daily-duty-rostering');
      sessionStorage.setItem('pdf_source_path', '/control/daily-duty-rostering/reports');
      navigate(`/pdf-viewer/${encodeURIComponent(fileName)}`);
    } catch (err) {
      console.error('Error generating PDF:', err);
      setError('The PDF could not be generated.');
    } finally {
      setPrinting(false);
    }
  };

  return (
    <MainContent aria-label="Main content">
      <Section aria-labelledby="reports-title">
        <div style={{ marginTop: '10px' }}>
          <FlexRow>
            <Column>
              <Title id="reports-title">Duty Roster Reports</Title>
              <Divider aria-hidden="true" />
              <Paragraph>
                The Duty Roster Reports system provides comprehensive reporting for personnel duty assignments, shift coverage, and workforce management across all operational periods. This reporting platform generates detailed daily reports while maintaining accurate records of personnel deployment, operational coverage, and workforce optimization to support strategic decision-making and operational planning.
              </Paragraph>
            </Column>
            <ImageColumn>
              {imageLoading ? (
                <ImagePlaceholder>Loading image...</ImagePlaceholder>
              ) : imageUrl ? (
                <HeaderImage
                  src={imageUrl}
                  alt="Duty Roster Reports"
                  onError={(e: React.SyntheticEvent<HTMLImageElement>) => {
                    e.currentTarget.src = '/images/ControlRoom.png';
                  }}
                />
              ) : (
                <ImagePlaceholder>No image available</ImagePlaceholder>
              )}
            </ImageColumn>
          </FlexRow>
        </div>
      </Section>

      <Section aria-labelledby="roster-report">
        <ReportPanel>
          <TitleRow>
            <FormSectionTitle id="roster-report" style={{ margin: 0, padding: 0, border: 'none' }}>Daily Duty Roster Report</FormSectionTitle>
            <HeaderFilters>
              <FormField style={{ minWidth: 220 }}>
                <FormLabel htmlFor="roster-shift-filter">Filter by Shift</FormLabel>
                <FormSelect
                  id="roster-shift-filter"
                  value={selectedShift}
                  onChange={(e) => {
                    setSelectedShift(e.target.value);
                    setSelectedKey(null);
                  }}
                >
                  <option value={ALL_SHIFTS}>{ALL_SHIFTS}</option>
                  {shiftOptions.map(shift => <option key={shift} value={shift}>{shift}</option>)}
                </FormSelect>
              </FormField>
              <FormField style={{ minWidth: 180 }}>
                <FormLabel htmlFor="roster-date">Date (optional)</FormLabel>
                <FormInput id="roster-date" type="date" value={selectedDate} onChange={(e) => setSelectedDate(e.target.value)} />
              </FormField>
            </HeaderFilters>
          </TitleRow>

          {loading && <Message role="status">Loading duty rosters...</Message>}
          {error && <Message $error role="alert">{error}</Message>}
          {!loading && !error && rosters.length === 0 && <Message>No duty rosters were found{selectedDate ? ` for ${selectedDate}` : ''}.</Message>}
          {!loading && !error && rosters.length > 0 && visibleRosters.length === 0 && <Message>No duty rosters were found for {selectedShift}{selectedDate ? ` on ${selectedDate}` : ''}.</Message>}

          {visibleRosters.length > 0 && (
            <ListTable>
              <thead>
                <tr>
                  <th scope="col">Select</th>
                  <th scope="col">Duty Roster Date</th>
                  <th scope="col">Shift</th>
                  <th scope="col">Fire Stations</th>
                  <th scope="col">Vehicles</th>
                  <th scope="col">Total Staff</th>
                </tr>
              </thead>
              <tbody>
                {visibleRosters.map(roster => {
                  const isSelected = roster.key === selectedKey;
                  const stationCount = new Set(roster.rows.map(row => row.station_name)).size;
                  return (
                    <SelectableRow key={roster.key} $selected={isSelected} aria-selected={isSelected} onClick={() => setSelectedKey(roster.key)}>
                      <td><input type="radio" name="selected-roster" checked={isSelected} onChange={() => setSelectedKey(roster.key)} aria-label={`Select ${roster.shiftName} duty roster`} /></td>
                      <td>{roster.rosterDate}</td>
                      <td style={{ fontWeight: 700, color: shiftColourCss(roster.shiftName), borderLeft: `6px solid ${shiftColourCss(roster.shiftName)}` }}>{roster.shiftName}</td>
                      <td>{stationCount}</td>
                      <td>{roster.rows.length}</td>
                      <td>{countAssignedStaff(roster.rows)}</td>
                    </SelectableRow>
                  );
                })}
              </tbody>
            </ListTable>
          )}

          <FormActions>
            <FormButton type="button" $variant="primary" onClick={() => selectedRoster && printRoster(selectedRoster)} disabled={!selectedRoster || printing}>
              {printing ? 'Preparing PDF...' : 'Print'}
            </FormButton>
          </FormActions>
        </ReportPanel>
      </Section>
    </MainContent>
  );
};
