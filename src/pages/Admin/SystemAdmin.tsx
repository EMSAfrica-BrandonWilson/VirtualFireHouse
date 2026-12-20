import React from 'react';
import styled from 'styled-components';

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
    width: 100%;
  }
`;

const ImageColumn = styled.div`
  width: 240px;
  display: flex;
  justify-content: center;
  align-items: flex-start;

  @media (max-width: 768px) {
    width: 100%;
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

export const SystemAdmin: React.FC = () => (
  <MainContent aria-label="Main content">
    <Section aria-labelledby="system-admin-title">
      <div style={{ marginTop: '10px' }}>
        <FlexRow>
          <Column>
            <Title id="system-admin-title">System Administrator</Title>
            <Divider aria-hidden="true" />
            <Paragraph>
              The System Administrator section provides access to administrative tools for managing user roles and updating employee details in batches. Select an option from the menu to manage these functions. This area is available to system administrators only.
            </Paragraph>
          </Column>
          <ImageColumn>
            <HeaderImage src="/images/AdminHome.png" alt="System administration" />
          </ImageColumn>
        </FlexRow>
      </div>
    </Section>
  </MainContent>
);
