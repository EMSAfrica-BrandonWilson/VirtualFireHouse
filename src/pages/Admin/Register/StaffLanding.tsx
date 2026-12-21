import React from 'react';
import styled from 'styled-components';
import { usePageImage } from '../../../hooks/usePageImage';

const MainContent = styled.main`
  margin: 10px;
  font-family: 'Segoe UI Variable Display', 'Poppins', Arial, sans-serif;
  font-size: 112.5%;
`;

const Section = styled.section`margin-bottom: 2rem;`;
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
  @media (max-width: 768px) { width: 100% !important; justify-content: center; margin-top: 20px; }
`;
const Title = styled.h1`font-size: 2.2rem; color: #FF9900; font-weight: bold; margin-bottom: 10px;`;
const SubTitle = styled.h2`font-size: 1.5rem; color: #1177BB; font-weight: bold; margin-bottom: 15px;`;
const Divider = styled.hr`width: 100%; border: 5px solid #FF9900; border-radius: 3px; margin: 15px 0;`;
const Paragraph = styled.p`font-size: 125%; letter-spacing: 1.25px; line-height: 25px; text-align: justify; margin-bottom: 15px;`;
const HeaderImage = styled.img`width: 200px; height: auto; max-width: 200px; border-radius: 8px; box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);`;
const ImagePlaceholder = styled.div`
  width: 200px; height: 160px; background: #f5f5f5; border-radius: 8px;
  display: flex; align-items: center; justify-content: center; color: #666;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
`;

export const StaffLanding: React.FC = () => {
  const { imageUrl, loading: imageLoading } = usePageImage('staff', '/images/Staff.png');

  return (
    <MainContent aria-label="Main content">
      <Section aria-labelledby="staff-title">
        <div style={{ marginTop: '10px' }}>
          <FlexRow>
            <Column style={{ flex: '1', minWidth: '0' }}>
              <Title id="staff-title">Staff Registration</Title>
              <Divider aria-hidden="true" />
              <Paragraph>
                Staff registration maintains comprehensive personnel records for all emergency services personnel at King Fahd International Airport. This critical system captures essential employee information, qualifications, certifications, training records, and operational assignments to ensure appropriate staffing levels, regulatory compliance, and effective emergency response capabilities.
              </Paragraph>
            </Column>
            <ImageColumn>
              {imageLoading ? <ImagePlaceholder>Loading image...</ImagePlaceholder> : imageUrl ? (
                <HeaderImage src={imageUrl} alt="Staff Registration" onError={(e: React.SyntheticEvent<HTMLImageElement>) => { e.currentTarget.src = '/images/staff.png'; }} />
              ) : <ImagePlaceholder>No image available</ImagePlaceholder>}
            </ImageColumn>
          </FlexRow>
        </div>
      </Section>
      <Section aria-labelledby="personnel-info">
        <FlexRow>
          <Column $width="48%">
            <SubTitle id="personnel-info">Personnel Identity and Contact</SubTitle>
            <Paragraph>
              Staff registration documents complete personnel details including full name, employee identification number, contact information, emergency contacts, and demographic data. This foundational information supports personnel management, emergency notifications, and administrative coordination across all operational activities.
            </Paragraph>
          </Column>
          <Column $width="48%">
            <SubTitle>Qualifications and Certifications</SubTitle>
            <Paragraph>
              The system maintains detailed records of professional qualifications, certifications, medical fitness status, specialised training, and licensure information. This comprehensive certification tracking ensures compliance with ICAO standards, GACAR regulations, and operational readiness requirements for all personnel.
            </Paragraph>
          </Column>
        </FlexRow>
      </Section>
      <Section aria-labelledby="assignment-development">
        <SubTitle id="assignment-development">Operational Assignment and Professional Development</SubTitle>
        <Paragraph>
          Staff registration integrates with shift scheduling, station assignments, and equipment allocations to provide real-time visibility into personnel deployment and operational capabilities. The system tracks career progression, training completion, performance evaluations, and professional development milestones to support continuous improvement and maintain the highest standards of emergency response professionalism at King Fahd International Airport.
        </Paragraph>
      </Section>
    </MainContent>
  );
};
