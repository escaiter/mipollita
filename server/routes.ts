import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { chatRequestSchema, contactRequestSchema, errorReportRequestSchema, type ChatRequest, type ContactRequest, type ErrorReportRequest } from "@shared/schema";
import { z } from "zod";
import { sendContactEmail, sendErrorReportEmail, emailConfig } from "./email";

// Import required packages for Dialogflow
import * as dialogflow from "@google-cloud/dialogflow";
import { v4 as uuidv4 } from "uuid";

// Helper function to detect if bot response indicates it cannot help
function isUnhelpfulResponse(response: string): boolean {
  const unhelpfulPatterns = [
    /no pude (procesar|entender|ayudar)/i,
    /no entiendo/i,
    /no tengo información/i,
    /disculpa.*problemas técnicos/i,
    /no puedo responder/i,
    /no sé/i,
    /lo siento.*no/i,
    /problema.*técnico/i,
    /error.*procesar/i
  ];
  
  return unhelpfulPatterns.some(pattern => pattern.test(response));
}

export async function registerRoutes(app: Express): Promise<Server> {
  // Initialize Dialogflow session client
  let sessionClient: any = null;
  
  try {
    // Parse the JSON credentials from environment variable
    const credentialsJson = process.env.GOOGLE_APPLICATION_CREDENTIALS_JSON;
    if (credentialsJson) {
      const credentials = JSON.parse(credentialsJson);
      sessionClient = new dialogflow.SessionsClient({
        credentials: credentials,
        projectId: credentials.project_id,
      });
      console.log("✅ Dialogflow client initialized successfully with project:", credentials.project_id);
    } else {
      // Fallback to default credential detection
      sessionClient = new dialogflow.SessionsClient();
      console.log("✅ Dialogflow client initialized with default credentials");
    }
  } catch (error) {
    console.error("❌ Failed to initialize Dialogflow client:", error.message);
    console.log("💡 Make sure GOOGLE_APPLICATION_CREDENTIALS_JSON environment variable is set with valid JSON");
  }

  // Chat endpoint for Dialogflow integration
  app.post("/api/send", async (req, res) => {
    try {
      console.log("📩 Mensaje recibido del cliente:", req.body);
      
      // Validate request body
      const validationResult = chatRequestSchema.safeParse(req.body);
      if (!validationResult.success) {
        return res.status(400).json({ 
          error: "Invalid request format",
          details: validationResult.error.issues 
        });
      }

      const { message, sessionId: clientSessionId }: ChatRequest = validationResult.data;
      const sessionId = clientSessionId || uuidv4();

      // Store user message
      await storage.createChatMessage({
        sessionId,
        message,
        sender: "user",
      });

      if (!sessionClient) {
        // Fallback response when Dialogflow is not available
        const fallbackResponse = "Lo siento, el servicio de chat no está disponible en este momento. Por favor, intenta más tarde.";
        
        await storage.createChatMessage({
          sessionId,
          message: fallbackResponse,
          sender: "bot",
        });

        return res.json({ 
          reply: fallbackResponse, 
          sessionId,
          warning: "Dialogflow service unavailable - using fallback response"
        });
      }

      // Get project ID from credentials or environment variable or use default
      let projectId = "newagent-h9i9"; // default fallback
      try {
        const credentialsJson = process.env.GOOGLE_APPLICATION_CREDENTIALS_JSON;
        if (credentialsJson) {
          const credentials = JSON.parse(credentialsJson);
          projectId = credentials.project_id;
        } else {
          projectId = process.env.GOOGLE_CLOUD_PROJECT_ID || process.env.DIALOGFLOW_PROJECT_ID || "newagent-h9i9";
        }
      } catch (error) {
        console.log("Using default project ID:", projectId);
      }
      
      // Create session path for Dialogflow
      const sessionPath = sessionClient.projectAgentSessionPath(projectId, sessionId);

      // Prepare request for Dialogflow
      const request = {
        session: sessionPath,
        queryInput: {
          text: {
            text: message,
            languageCode: "es", // Spanish language
          },
        },
      };

      try {
        console.log("🤖 Sending request to Dialogflow...");
        const responses = await sessionClient.detectIntent(request);
        const result = responses[0].queryResult;
        const botReply = result.fulfillmentText || "Lo siento, no pude procesar tu mensaje.";
        
        console.log("🤖 Respuesta de Dialogflow:", botReply);
        
        // Store bot message
        await storage.createChatMessage({
          sessionId,
          message: botReply,
          sender: "bot",
        });

        // Check if the bot response indicates it cannot help
        const cannotHelp = isUnhelpfulResponse(botReply) || 
                          (result.intentDetectionConfidence && result.intentDetectionConfidence < 0.5);

        res.json({ 
          reply: botReply, 
          sessionId,
          confidence: result.intentDetectionConfidence,
          intent: result.intent?.displayName,
          cannotHelp: cannotHelp,
          showContactForm: cannotHelp
        });

      } catch (dialogflowError) {
        console.error("❌ ERROR en Dialogflow:", dialogflowError);
        
        // Provide a helpful fallback response
        const fallbackResponse = "Disculpa, estoy teniendo problemas técnicos. ¿Podrías reformular tu pregunta?";
        
        await storage.createChatMessage({
          sessionId,
          message: fallbackResponse,
          sender: "bot",
        });

        res.json({ 
          reply: fallbackResponse, 
          sessionId,
          error: "Dialogflow processing error"
        });
      }

    } catch (error) {
      console.error("❌ ERROR general en /api/send:", error);
      res.status(500).json({ 
        error: "Internal server error",
        message: "Error al procesar el mensaje"
      });
    }
  });

  // Get chat history endpoint (optional)
  app.get("/api/chat/history/:sessionId", async (req, res) => {
    try {
      const { sessionId } = req.params;
      const messages = await storage.getChatHistory(sessionId);
      res.json({ messages });
    } catch (error) {
      console.error("❌ Error getting chat history:", error);
      res.status(500).json({ error: "Failed to retrieve chat history" });
    }
  });

  // Contact form endpoint - sends email when bot cannot help
  app.post("/api/contact", async (req, res) => {
    try {
      console.log("📧 Contact form submission received:", req.body);
      
      // Validate request body
      const validationResult = contactRequestSchema.safeParse(req.body);
      if (!validationResult.success) {
        return res.status(400).json({ 
          error: "Invalid contact form data",
          details: validationResult.error.issues 
        });
      }

      const contactData: ContactRequest = validationResult.data;

      // Send email to institution
      const emailSent = await sendContactEmail(contactData, emailConfig);

      if (emailSent) {
        console.log("✅ Contact email sent successfully");
        res.json({ 
          success: true, 
          message: "Tu consulta ha sido enviada correctamente. La institución te contactará pronto." 
        });
      } else {
        console.error("❌ Failed to send contact email");
        res.status(500).json({ 
          error: "Email sending failed",
          message: "Hubo un problema al enviar tu consulta. Por favor, intenta más tarde." 
        });
      }

    } catch (error) {
      console.error("❌ ERROR en /api/contact:", error);
      res.status(500).json({ 
        error: "Internal server error",
        message: "Error interno del servidor. Por favor, intenta más tarde."
      });
    }
  });

  // Error report endpoint - sends detailed error reports about chatbot behavior
  app.post("/api/error-report", async (req, res) => {
    try {
      console.log("🐛 Error report submission received:", req.body);
      
      // Validate request body
      const validationResult = errorReportRequestSchema.safeParse(req.body);
      if (!validationResult.success) {
        return res.status(400).json({ 
          error: "Invalid error report data",
          details: validationResult.error.issues 
        });
      }

      const errorData: ErrorReportRequest = validationResult.data;

      // Send error report email to institution
      const emailSent = await sendErrorReportEmail(errorData, emailConfig);

      if (emailSent) {
        console.log("✅ Error report email sent successfully");
        res.json({ 
          success: true, 
          message: "Tu reporte de error ha sido enviado correctamente. Gracias por ayudarnos a mejorar el chatbot." 
        });
      } else {
        console.error("❌ Failed to send error report email");
        res.status(500).json({ 
          error: "Email sending failed",
          message: "Hubo un problema al enviar tu reporte. Por favor, intenta más tarde." 
        });
      }

    } catch (error) {
      console.error("❌ ERROR en /api/error-report:", error);
      res.status(500).json({ 
        error: "Internal server error",
        message: "Error interno del servidor. Por favor, intenta más tarde."
      });
    }
  });

  const httpServer = createServer(app);
  return httpServer;
}
