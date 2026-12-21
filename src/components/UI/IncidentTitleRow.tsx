import React from 'react';
import styled from 'styled-components';

const Row = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px 20px;

  > h1 { margin-bottom: 0; }
`;

const IncidentNumber = styled.span`
  margin-left: auto;
  color: #dc3545;
  font-size: 1.5rem;
  font-weight: bold;
  text-align: right;
  overflow-wrap: anywhere;
`;

export const IncidentTitleRow: React.FC<{ incidentNumber: string; children: React.ReactNode }> = ({ incidentNumber, children }) => (
  <Row>
    {children}
    {incidentNumber && (
      <IncidentNumber title="Emergency Incident Number" aria-label={`Emergency Incident Number: ${incidentNumber}`}>
        {incidentNumber}
      </IncidentNumber>
    )}
  </Row>
);
