# Overview

This is a full-stack chatbot application built with React, Express, and Google Dialogflow. The application provides a modern chat interface that allows users to interact with an AI-powered conversational agent. The frontend is built with React using shadcn/ui components and TailwindCSS, while the backend uses Express.js with integration to Google Cloud Dialogflow for natural language processing.

# User Preferences

Preferred communication style: Simple, everyday language.

# System Architecture

## Frontend Architecture
- **Framework**: React 18 with TypeScript and Vite for development tooling
- **UI Components**: shadcn/ui component library built on Radix UI primitives
- **Styling**: TailwindCSS with custom CSS variables for theming
- **State Management**: TanStack Query for server state management and React hooks for local state
- **Routing**: Wouter for lightweight client-side routing
- **Forms**: React Hook Form with Zod validation

## Backend Architecture
- **Framework**: Express.js with TypeScript running on Node.js
- **API Design**: RESTful endpoints with JSON request/response format
- **Development**: Hot module replacement via Vite integration in development mode
- **Error Handling**: Centralized error handling middleware with structured error responses
- **Session Management**: In-memory storage with session-based chat history tracking

## Database Architecture
- **ORM**: Drizzle ORM with PostgreSQL dialect configuration
- **Schema**: Defined in shared directory for type safety across frontend and backend
- **Tables**: Users table for authentication and chat_messages table for conversation history
- **Migration**: Drizzle Kit for schema migrations and database management

## AI Integration
- **Conversational AI**: Google Cloud Dialogflow for natural language understanding
- **Session Management**: UUID-based session tracking for conversation context
- **Fallback Handling**: Graceful degradation when Dialogflow service is unavailable
- **Language Support**: Configured for Spanish language processing

## External Dependencies

- **Google Cloud Dialogflow**: Natural language processing and conversation management
- **Neon Database**: PostgreSQL serverless database hosting (configured but not required)
- **Radix UI**: Headless component library for accessible UI primitives
- **TanStack Query**: Server state synchronization and caching
- **Zod**: Runtime type validation and schema definition
- **TailwindCSS**: Utility-first CSS framework for styling
- **Vite**: Build tool and development server with HMR support