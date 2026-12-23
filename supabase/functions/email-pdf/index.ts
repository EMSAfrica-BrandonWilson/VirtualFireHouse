import { checkGuestFeatureWriteAccess } from '../_shared/guest-feature-write-access.ts';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, GET, OPTIONS, PUT, DELETE, PATCH',
  'Access-Control-Max-Age': '86400',
  'Access-Control-Allow-Credentials': 'false'
};

interface EmailAttachment {
  filename: string;
  content: string;
  type: string;
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    const access = await checkGuestFeatureWriteAccess(req, Deno.env.get('SUPABASE_URL') ?? '', Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '');
    if ('message' in access) return new Response(JSON.stringify({ error: { message: access.message } }), {
      status: access.status, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });
    const requestData = await req.json();
    const { to, subject, message, fileName, documentTitle, pdfData } = requestData;

    if (!to) {
      return new Response(
        JSON.stringify({ 
          error: { 
            code: 'VALIDATION_ERROR', 
            message: 'Recipient email is required' 
          } 
        }),
        { 
          status: 400, 
          headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
        }
      );
    }

    // Email validation
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(to)) {
      return new Response(
        JSON.stringify({ 
          error: { 
            code: 'VALIDATION_ERROR', 
            message: 'Invalid email address format' 
          } 
        }),
        { 
          status: 400, 
          headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
        }
      );
    }

    // Get Resend API key from environment
    const resendApiKey = Deno.env.get('RESEND_API_KEY');
    if (!resendApiKey) {
      throw new Error('RESEND_API_KEY environment variable is not set');
    }

    let pdfContent = '';
    if (pdfData) {
      try {
        if (pdfData.startsWith('data:')) {
          pdfContent = pdfData.split(',')[1];
        } else {
          pdfContent = pdfData;
        }
      } catch (error) {
        return new Response(
          JSON.stringify({ 
            error: { 
              code: 'PDF_PROCESSING_ERROR', 
              message: 'Failed to process PDF data for attachment' 
            } 
          }),
          { 
            status: 400, 
            headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
          }
        );
      }
    }

    // Prepare email data
    const emailData: any = {
      from: 'VirtualFireHouse <noreply@virtualfirehouse.com>',
      to: [to],
      subject: subject || (documentTitle ? `${documentTitle}` : 'VirtualFireHouse Notification'),
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <div style="background-color: #1177BB; color: white; padding: 20px; text-align: center;">
            <h1 style="margin: 0;">Airport Rescue & Fire Fighting Services</h1>
            <p style="margin: 5px 0 0 0;">King Fahd International Airport</p>
          </div>
          
          <div style="padding: 30px 20px;">
            <h2 style="color: #1177BB; margin-bottom: 20px;">Document Transmission</h2>
            
            <p style="margin-bottom: 15px;">Dear Recipient,</p>
            
            <p style="margin-bottom: 15px;">${message || 'This is a notification from the VirtualFireHouse system.'}</p>
            
            <div style="background-color: #f8f9fa; border-left: 4px solid #FF9900; padding: 15px; margin: 20px 0;">
              ${documentTitle || fileName ? `
                <h3 style="margin: 0 0 10px 0; color: #1177BB;">Details</h3>
                ${documentTitle ? `<p style="margin: 5px 0;"><strong>Title:</strong> ${documentTitle}</p>` : ''}
                ${fileName ? `<p style="margin: 5px 0;"><strong>File Name:</strong> ${fileName}</p>` : ''}
                <p style="margin: 5px 0;"><strong>Transmitted:</strong> ${new Date().toLocaleString()}</p>
              ` : ''}
            </div>
            
            <p style="margin-bottom: 15px;">This document is transmitted as part of our emergency services documentation and compliance requirements.</p>
            
            <p style="margin-bottom: 30px;">If you have any questions regarding this document, please contact our administration office.</p>
            
            <p style="margin-bottom: 5px;">Best regards,</p>
            <p style="margin-bottom: 20px; font-weight: bold;">VirtualFireHouse System</p>
          </div>
          
          <div style="background-color: #f8f9fa; padding: 20px; text-align: center; border-top: 1px solid #e0e0e0;">
            <p style="margin: 0; font-size: 12px; color: #666;">
              This email was automatically generated by the VirtualFireHouse system.<br>
              Airport Rescue & Fire Fighting Services - King Fahd International Airport
            </p>
          </div>
        </div>
      `,
    };
    if (pdfContent) {
      emailData.attachments = [{
        filename: `${(fileName || 'document')}.pdf`,
        content: pdfContent,
        type: 'application/pdf'
      }];
    }

    // Send email via Resend API
    console.log('Sending email via Resend API:', {
      to: emailData.to,
      subject: emailData.subject,
      htmlLength: emailData.html.length,
      attachmentSize: pdfContent.length
    });
    
    const resendResponse = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${resendApiKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(emailData)
    });
    
    if (!resendResponse.ok) {
      const errorData = await resendResponse.text();
      console.error('Resend API error:', errorData);
      
      if (resendResponse.status === 403) {
        throw new Error('Email sending failed: The provider rejected the sender or credentials.');
      } else if (resendResponse.status === 429) {
        throw new Error('Email sending failed: Rate limit exceeded. Please try again later.');
      } else {
        throw new Error(`Email sending failed: ${errorData}`);
      }
    }
    
    const resendResult = await resendResponse.json();
    
    // Create response data
    const responseData = {
      success: true,
      message: `Email sent successfully to ${to}`,
      details: {
        emailId: resendResult.id,
        recipient: to,
        subject: emailData.subject,
        fileName: fileName,
        documentTitle: documentTitle,
        timestamp: new Date().toISOString()
      }
    };

    console.log('Email sent successfully:', responseData.details);

    return new Response(
      JSON.stringify({ data: responseData }),
      { 
        status: 200, 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
      }
    );

  } catch (error) {
    console.error('Email sending error:', error);
    
    const errorResponse = {
      error: {
        code: 'EMAIL_SEND_ERROR',
        message: error.message || 'Failed to send email'
      }
    };

    return new Response(
      JSON.stringify(errorResponse),
      { 
        status: 500, 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
      }
    );
  }
});
