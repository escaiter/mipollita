import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { chatRequestSchema, type ChatRequest } from "@shared/schema";
import { z } from "zod";

// Import required packages for Dialogflow
import * as dialogflow from "@google-cloud/dialogflow";
import { v4 as uuidv4 } from "uuid";

export async function registerRoutes(app: Express): Promise<Server> {
  // Initialize Dialogflow session client
  let sessionClient: any = null;
  
  try {
    // Try to initialize Dialogflow client
    // This will work if GOOGLE_APPLICATION_CREDENTIALS is properly set
    sessionClient = new dialogflow.SessionsClient();
    console.log("✅ Dialogflow client initialized successfully");
  } catch (error) {
    console.error("❌ Failed to initialize Dialogflow client:", error.message);
    console.log("💡 Make sure GOOGLE_APPLICATION_CREDENTIALS environment variable is set");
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

      // Get project ID from environment variable or use default
      const projectId = process.env.GOOGLE_CLOUD_PROJECT_ID || process.env.DIALOGFLOW_PROJECT_ID || "newagent-h9i9";
      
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

        res.json({ 
          reply: botReply, 
          sessionId,
          confidence: result.intentDetectionConfidence,
          intent: result.intent?.displayName 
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

  const httpServer = createServer(app);
  return httpServer;
}
