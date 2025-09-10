import sgMail from '@sendgrid/mail';
import type { ContactRequest, ErrorReportRequest } from '@shared/schema';

// Initialize SendGrid
if (process.env.SENDGRID_API_KEY) {
  sgMail.setApiKey(process.env.SENDGRID_API_KEY);
  console.log("✅ SendGrid configured successfully");
} else {
  console.warn("⚠️ SENDGRID_API_KEY not found - email functionality will be disabled");
}

interface EmailConfig {
  to: string; // Institution email
  from: string; // Verified sender email
}

export async function sendContactEmail(contactData: ContactRequest, config: EmailConfig): Promise<boolean> {
  if (!process.env.SENDGRID_API_KEY) {
    console.error("❌ SendGrid not configured - cannot send email");
    return false;
  }

  try {
    const msg = {
      to: config.to,
      from: config.from,
      subject: `Consulta del Chatbot: ${contactData.subject}`,
      html: `
        <!DOCTYPE html>
        <html>
        <head>
          <style>
            body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
            .header { background: #2575fc; color: white; padding: 20px; border-radius: 8px 8px 0 0; }
            .content { padding: 20px; background: #f9f9f9; }
            .footer { background: #e9e9e9; padding: 15px; border-radius: 0 0 8px 8px; font-size: 12px; color: #666; }
            .highlight { background: #fff; padding: 15px; border-left: 4px solid #2575fc; margin: 10px 0; }
          </style>
        </head>
        <body>
          <div class="header">
            <h2>🤖 Nueva Consulta del Chatbot</h2>
          </div>
          
          <div class="content">
            <p><strong>Un usuario necesita ayuda con una consulta que el chatbot no pudo resolver.</strong></p>
            
            <div class="highlight">
              <h3>📋 Datos del Usuario:</h3>
              <p><strong>Nombre:</strong> ${contactData.name}</p>
              <p><strong>Email:</strong> ${contactData.email}</p>
              <p><strong>Asunto:</strong> ${contactData.subject}</p>
            </div>

            ${contactData.originalQuestion ? `
            <div class="highlight">
              <h3>❓ Pregunta Original:</h3>
              <p><em>"${contactData.originalQuestion}"</em></p>
            </div>
            ` : ''}

            <div class="highlight">
              <h3>💬 Mensaje del Usuario:</h3>
              <p>${contactData.message.replace(/\n/g, '<br>')}</p>
            </div>

            <p><strong>📧 Puedes responder directamente a este correo para contactar al usuario.</strong></p>
          </div>

          <div class="footer">
            <p>Este correo fue enviado automáticamente por el sistema de chatbot cuando no se pudo proporcionar una respuesta adecuada al usuario.</p>
            <p>Hora: ${new Date().toLocaleString('es-ES')}</p>
          </div>
        </body>
        </html>
      `,
      replyTo: contactData.email, // Allow institution to reply directly to user
    };

    await sgMail.send(msg);
    console.log("✅ Contact email sent successfully to institution");
    return true;

  } catch (error: any) {
    console.error("❌ Error sending contact email:", error);
    if (error.response && error.response.body && error.response.body.errors) {
      console.error("📧 SendGrid error details:", error.response.body.errors);
    }
    return false;
  }
}

export async function sendErrorReportEmail(errorData: ErrorReportRequest, config: EmailConfig): Promise<boolean> {
  if (!process.env.SENDGRID_API_KEY) {
    console.error("❌ SendGrid not configured - cannot send email");
    return false;
  }

  try {
    const msg = {
      to: config.to,
      from: config.from,
      subject: `🐛 Reporte de Error del Chatbot - ${errorData.errorType}`,
      html: `
        <!DOCTYPE html>
        <html>
        <head>
          <style>
            body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
            .header { background: #dc3545; color: white; padding: 20px; border-radius: 8px 8px 0 0; }
            .content { padding: 20px; background: #f9f9f9; }
            .footer { background: #e9e9e9; padding: 15px; border-radius: 0 0 8px 8px; font-size: 12px; color: #666; }
            .highlight { background: #fff; padding: 15px; border-left: 4px solid #dc3545; margin: 10px 0; }
            .error-box { background: #fff2f2; border: 1px solid #dc3545; padding: 15px; border-radius: 5px; margin: 10px 0; }
          </style>
        </head>
        <body>
          <div class="header">
            <h2>🐛 Reporte de Error del Chatbot</h2>
          </div>
          
          <div class="content">
            <p><strong>Un usuario ha reportado un problema con el comportamiento del chatbot.</strong></p>
            
            <div class="highlight">
              <h3>👤 Datos del Usuario:</h3>
              <p><strong>Nombre:</strong> ${errorData.name}</p>
              <p><strong>Email:</strong> ${errorData.email}</p>
              <p><strong>Tipo de Error:</strong> ${errorData.errorType}</p>
            </div>

            <div class="error-box">
              <h3>❓ Pregunta Original del Usuario:</h3>
              <p><strong>"${errorData.originalQuestion}"</strong></p>
            </div>

            <div class="error-box">
              <h3>🤖 Respuesta del Bot:</h3>
              <p><em>"${errorData.botResponse}"</em></p>
            </div>

            <div class="highlight">
              <h3>✅ Respuesta Esperada por el Usuario:</h3>
              <p>${errorData.expectedResponse.replace(/\n/g, '<br>')}</p>
            </div>

            <div class="highlight">
              <h3>📝 Descripción del Problema:</h3>
              <p>${errorData.description.replace(/\n/g, '<br>')}</p>
            </div>

            <p><strong>💡 Recomendación:</strong> Revisa esta interacción para mejorar las respuestas de Dialogflow.</p>
            <p><strong>📧 Puedes responder directamente a este correo para contactar al usuario.</strong></p>
          </div>

          <div class="footer">
            <p>Este reporte fue enviado automáticamente por el sistema de reporte de errores del chatbot.</p>
            <p>Hora: ${new Date().toLocaleString('es-ES')}</p>
          </div>
        </body>
        </html>
      `,
      replyTo: errorData.email, // Allow direct reply to user
    };

    await sgMail.send(msg);
    console.log("✅ Error report email sent successfully to institution");
    return true;

  } catch (error: any) {
    console.error("❌ Error sending error report email:", error);
    if (error.response && error.response.body && error.response.body.errors) {
      console.error("📧 SendGrid error details:", error.response.body.errors);
    }
    return false;
  }
}

// Configuration for the institution - you can modify these
export const emailConfig: EmailConfig = {
  to: "kasitake54@gmail.com", // Institution's email where consultations are received
  from: "kasitake54@gmail.com", // Verified sender email in SendGrid
};