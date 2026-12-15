import React, { useState } from 'react';
import styled from 'styled-components';
import { usePageImage } from '../../../hooks/usePageImage';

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
  width: ${props => props.$width || '100%'};
  vertical-align: top;
  text-align: left;
  
  @media (max-width: 768px) {
    width: 100% !important;
  }
`;





const Paragraph = styled.p`
  font-size: 125%;
  letter-spacing: 1.25px;
  line-height: 25px;
  text-align: justify;
  margin-bottom: 15px;
`;


export const MonthlyShiftCalendar: React.FC = () => {
  const { imageUrl: _imageUrl, loading: _imageLoading } = usePageImage('monthly-shift-calendar', '/images/EMSA-Introduction.png');
  
  const [_currentDate, _setCurrentDate] = useState(new Date());

  // Calculate which shift falls on a given date


  return (
    <MainContent>
      <Section>
        <FlexRow>
          <Column $width="100%">
            <Paragraph>
              View the continuous operational shift cycle starting from October 1, 2025. 
              The pattern repeats every three days: Blue Shift, Red Shift, Green Shift. 
              Use the navigation buttons to browse different months.
            </Paragraph>

            {/* Calendar removed as requested */}
          </Column>
        </FlexRow>
      </Section>
    </MainContent>
  );
};
