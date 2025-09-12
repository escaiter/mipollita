import { useState, useRef, useEffect } from "react";
import { useMutation } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import licantBotImage from "@assets/image_1757528133840.png";

interface Message {
  id: string;
  text: string;
  sender: "user" | "bot";
  timestamp: string;
}

interface ChatResponse {
  reply: string;
  sessionId: string;
  cannotHelp?: boolean;
  showContactForm?: boolean;
}

interface ContactFormData {
  name: string;
  email: string;
  subject: string;
  message: string;
  originalQuestion?: string;
}

interface ErrorReportFormData {
  name: string;
  email: string;
  errorType: string;
  originalQuestion: string;
  expectedResponse: string;
  description: string;
  botResponse: string;
}

interface FrequentQuestion {
  id: string;
  icon: string;
  text: string;
  question: string;
}

export default function ChatPage() {
  const [messages, setMessages] = useState<Message[]>([
    {
      id: "welcome",
      text: "¡Hola! Soy Licant, tu asistente virtual del Liceo Antioqueño. Te ayudo con información institucional, procesos académicos y más. Si necesitas contactar directamente con la institución, usa el ícono 📧 junto al campo de mensaje. ¿En qué puedo ayudarte hoy?",
      sender: "bot",
      timestamp: new Date().toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" }),
    },
  ]);
  const [inputMessage, setInputMessage] = useState("");
  const [sessionId] = useState(() => `session-${Date.now()}-${Math.random()}`);
  const [isTyping, setIsTyping] = useState(false);
  const [showContactForm, setShowContactForm] = useState(false);
  const [showErrorReportForm, setShowErrorReportForm] = useState(false);
  const [lastUserMessage, setLastUserMessage] = useState("");
  const [lastBotMessage, setLastBotMessage] = useState("");
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [showFrequentQuestions, setShowFrequentQuestions] = useState(true);
  const [contactForm, setContactForm] = useState<ContactFormData>({
    name: "",
    email: "",
    subject: "",
    message: "",
    originalQuestion: "",
  });
  const [errorReportForm, setErrorReportForm] = useState<ErrorReportFormData>({
    name: "",
    email: "",
    errorType: "",
    originalQuestion: "",
    expectedResponse: "",
    description: "",
    botResponse: "",
  });
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const { toast } = useToast();

  // Preguntas frecuentes específicas para el Liceo Antioqueño
  const frequentQuestions: FrequentQuestion[] = [
    {
      id: "horarios",
      icon: "fa-clock",
      text: "Horarios de clases",
      question: "¿Cuáles son los horarios de clases del Liceo Antioqueño?"
    },
    {
      id: "matricula",
      icon: "fa-file-signature",
      text: "Proceso de matrícula",
      question: "¿Cómo es el proceso de matrícula en el Liceo Antioqueño?"
    },
    {
      id: "calendario",
      icon: "fa-calendar-alt",
      text: "Calendario académico",
      question: "¿Cuál es el calendario académico del Liceo Antioqueño?"
    },
    {
      id: "admision",
      icon: "fa-graduation-cap",
      text: "Requisitos de admisión",
      question: "¿Cuáles son los requisitos para ingresar al Liceo Antioqueño?"
    },
    {
      id: "becas",
      icon: "fa-hand-holding-usd",
      text: "Becas y ayudas",
      question: "¿Qué becas y ayudas financieras ofrece el Liceo Antioqueño?"
    },
    {
      id: "costos",
      icon: "fa-money-bill-wave",
      text: "Costos y pagos",
      question: "¿Cuáles son los costos educativos del Liceo Antioqueño?"
    },
    {
      id: "programas",
      icon: "fa-book-open",
      text: "Programas académicos",
      question: "¿Qué programas académicos ofrece el Liceo Antioqueño?"
    },
    {
      id: "contacto",
      icon: "fa-phone",
      text: "Información de contacto",
      question: "¿Cuál es la información de contacto del Liceo Antioqueño?"
    }
  ];

  // Función para enviar una pregunta frecuente automáticamente
  const handleFrequentQuestionClick = (question: FrequentQuestion) => {
    // Ocultar las preguntas frecuentes
    setShowFrequentQuestions(false);
    
    // Agregar el mensaje del usuario
    const userMessage: Message = {
      id: `user-${Date.now()}`,
      text: question.question,
      sender: "user",
      timestamp: new Date().toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" }),
    };
    
    setMessages((prev) => [...prev, userMessage]);
    setLastUserMessage(question.question);
    setIsTyping(true);
    
    // Enviar el mensaje al bot
    sendMessageMutation.mutate(question.question);
  };

  const sendMessageMutation = useMutation({
    mutationFn: async (message: string): Promise<ChatResponse> => {
      const response = await apiRequest("POST", "/api/send", {
        message,
        sessionId,
      });
      return response.json();
    },
    onSuccess: (data) => {
      setIsTyping(false);
      const newMessage: Message = {
        id: `bot-${Date.now()}`,
        text: data.reply,
        sender: "bot",
        timestamp: new Date().toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" }),
      };
      setMessages((prev) => [...prev, newMessage]);
      
      // Store the last bot message for error reporting
      setLastBotMessage(data.reply);
      
      // Show contact form if bot cannot help
      if (data.showContactForm) {
        setContactForm(prev => ({
          ...prev,
          originalQuestion: lastUserMessage,
          subject: `Consulta sobre: ${lastUserMessage.substring(0, 50)}${lastUserMessage.length > 50 ? '...' : ''}`
        }));
        setShowContactForm(true);
      }
    },
    onError: (error) => {
      setIsTyping(false);
      console.error("❌ Error al enviar mensaje:", error);
      toast({
        title: "Error",
        description: "Error al conectar con el bot. Inténtalo de nuevo.",
        variant: "destructive",
      });
    },
  });

  const sendContactMutation = useMutation({
    mutationFn: async (contactData: ContactFormData) => {
      const response = await apiRequest("POST", "/api/contact", contactData);
      return response.json();
    },
    onSuccess: (data) => {
      toast({
        title: "✅ Consulta enviada",
        description: data.message,
        variant: "default",
      });
      setShowContactForm(false);
      setContactForm({
        name: "",
        email: "",
        subject: "",
        message: "",
        originalQuestion: "",
      });
    },
    onError: (error) => {
      console.error("❌ Error sending contact form:", error);
      toast({
        title: "Error",
        description: "No se pudo enviar tu consulta. Intenta de nuevo.",
        variant: "destructive",
      });
    },
  });

  const sendErrorReportMutation = useMutation({
    mutationFn: async (errorData: ErrorReportFormData) => {
      const response = await apiRequest("POST", "/api/error-report", errorData);
      return response.json();
    },
    onSuccess: (data) => {
      toast({
        title: "🐛 Reporte enviado",
        description: data.message,
        variant: "default",
      });
      setShowErrorReportForm(false);
      setErrorReportForm({
        name: "",
        email: "",
        errorType: "",
        originalQuestion: "",
        expectedResponse: "",
        description: "",
        botResponse: "",
      });
    },
    onError: (error) => {
      console.error("❌ Error sending error report:", error);
      toast({
        title: "Error",
        description: "No se pudo enviar tu reporte. Intenta de nuevo.",
        variant: "destructive",
      });
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const message = inputMessage.trim();
    if (!message) return;

    // Hide frequent questions when user starts chatting
    setShowFrequentQuestions(false);

    // Store the last user message for the contact form
    setLastUserMessage(message);

    // Add user message
    const userMessage: Message = {
      id: `user-${Date.now()}`,
      text: message,
      sender: "user",
      timestamp: new Date().toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" }),
    };
    setMessages((prev) => [...prev, userMessage]);
    setInputMessage("");
    setIsTyping(true);

    // Send to bot
    sendMessageMutation.mutate(message);
  };

  const handleContactSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!contactForm.name || !contactForm.email || !contactForm.subject || !contactForm.message) {
      toast({
        title: "Error",
        description: "Por favor, completa todos los campos obligatorios.",
        variant: "destructive",
      });
      return;
    }
    sendContactMutation.mutate(contactForm);
  };

  const handleContactInputChange = (field: keyof ContactFormData, value: string) => {
    setContactForm(prev => ({
      ...prev,
      [field]: value
    }));
  };

  const handleErrorReportSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!errorReportForm.name || !errorReportForm.email || !errorReportForm.errorType || 
        !errorReportForm.originalQuestion || !errorReportForm.expectedResponse || 
        !errorReportForm.description || !errorReportForm.botResponse) {
      toast({
        title: "Error",
        description: "Por favor, completa todos los campos obligatorios.",
        variant: "destructive",
      });
      return;
    }
    sendErrorReportMutation.mutate(errorReportForm);
  };

  const handleErrorReportInputChange = (field: keyof ErrorReportFormData, value: string) => {
    setErrorReportForm(prev => ({
      ...prev,
      [field]: value
    }));
  };

  const openErrorReportForm = () => {
    // Pre-fill with last interaction data
    setErrorReportForm(prev => ({
      ...prev,
      originalQuestion: lastUserMessage || "",
      botResponse: lastBotMessage || "",
    }));
    setShowErrorReportForm(true);
  };

  const getCurrentTime = () => {
    return new Date().toLocaleTimeString("es-ES", { 
      hour: "2-digit", 
      minute: "2-digit" 
    });
  };

  const toggleTheme = () => {
    const newTheme = theme === "light" ? "dark" : "light";
    setTheme(newTheme);
    localStorage.setItem("chat-theme", newTheme);
    
    if (newTheme === "dark") {
      document.documentElement.classList.add("dark");
    } else {
      document.documentElement.classList.remove("dark");
    }
    
    toast({
      title: `Tema ${newTheme === "dark" ? "oscuro" : "claro"} activado`,
      description: `El chat ahora usa el tema ${newTheme === "dark" ? "oscuro" : "claro"}`,
      variant: "default",
    });
  };

  const clearChat = () => {
    // Reset messages to only show the welcome message
    setMessages([
      {
        id: "welcome",
        text: "¡Hola! Soy Licant, tu asistente virtual del Liceo Antioqueño. Te ayudo con información institucional, procesos académicos y más. Si necesitas contactar directamente con la institución, usa el ícono 📧 junto al campo de mensaje. ¿En qué puedo ayudarte hoy?",
        sender: "bot",
        timestamp: new Date().toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" }),
      },
    ]);
    
    // Clear any typing state
    setIsTyping(false);
    
    // Show frequent questions again after clearing chat
    setShowFrequentQuestions(true);
    
    // Show confirmation toast
    toast({
      title: "Chat limpiado",
      description: "El historial de conversación ha sido borrado",
      variant: "default",
    });
  };

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isTyping]);

  useEffect(() => {
    // Load theme from localStorage on mount
    const savedTheme = localStorage.getItem("chat-theme") as "light" | "dark" | null;
    if (savedTheme) {
      setTheme(savedTheme);
      if (savedTheme === "dark") {
        document.documentElement.classList.add("dark");
      } else {
        document.documentElement.classList.remove("dark");
      }
    }
  }, []);

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <Card className="w-full max-w-md h-[600px] bg-card border border-border rounded-lg shadow-xl flex flex-col overflow-hidden">
        
        {/* Chat Header */}
        <div className="chat-gradient text-primary-foreground p-4 flex items-center gap-3">
          <div className="w-10 h-10 bg-white/20 rounded-full flex items-center justify-center p-0.5">
            <img 
              src={licantBotImage} 
              alt="Licant Bot" 
              className="w-9 h-9 object-contain rounded-full"
            />
          </div>
          <div className="flex-1">
            <h1 className="font-semibold text-lg" data-testid="chat-title">Licant Bot</h1>
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-primary-foreground/80 text-sm">
                <div className="w-2 h-2 bg-green-400 rounded-full"></div>
                <span data-testid="connection-status">En línea</span>
              </div>
              <div className="text-primary-foreground/60 text-xs">
                <span className="bg-orange-500/20 text-orange-300 px-2 py-0.5 rounded-full text-[10px] font-medium">
                  BETA
                </span>
                <span className="ml-2">
                  Puede tener errores. ¡Ten paciencia! 🙏
                </span>
              </div>
            </div>
          </div>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button 
                variant="ghost" 
                size="sm" 
                className="w-8 h-8 bg-white/10 hover:bg-white/20 rounded-full p-0"
                data-testid="menu-button"
              >
                <i className="fas fa-ellipsis-vertical text-sm"></i>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-48">
              <DropdownMenuItem onClick={toggleTheme} data-testid="theme-toggle">
                <i className={`fas ${theme === "light" ? "fa-moon" : "fa-sun"} mr-2 text-sm`}></i>
                {theme === "light" ? "Tema oscuro" : "Tema claro"}
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => setShowFrequentQuestions(!showFrequentQuestions)} data-testid="toggle-frequent-questions">
                <i className="fas fa-question-circle mr-2 text-sm"></i>
                {showFrequentQuestions ? "Ocultar preguntas" : "Preguntas frecuentes"}
              </DropdownMenuItem>
              <DropdownMenuItem onClick={clearChat} data-testid="clear-chat">
                <i className="fas fa-trash mr-2 text-sm"></i>
                Borrar chat
              </DropdownMenuItem>
              <DropdownMenuItem onClick={openErrorReportForm} data-testid="error-report">
                <i className="fas fa-bug mr-2 text-sm"></i>
                Reportar error
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        {/* Chat Messages */}
        <div 
          className="flex-1 overflow-y-auto scrollbar-hide bg-muted/30 p-4 space-y-4" 
          data-testid="chat-messages"
        >
          {messages.map((message) => (
            <div 
              key={message.id} 
              className={`flex message-enter ${message.sender === 'user' ? 'justify-end' : 'justify-start'}`}
              data-testid={`message-${message.sender}-${message.id}`}
            >
              {message.sender === 'user' ? (
                <div className="max-w-[80%] chat-gradient text-primary-foreground rounded-2xl rounded-br-md p-3 shadow-sm">
                  <p className="text-sm" data-testid="user-message-text">{message.text}</p>
                  <div className="flex items-center justify-end gap-1 mt-1">
                    <span className="text-xs text-primary-foreground/70" data-testid="message-time">
                      {message.timestamp}
                    </span>
                    <i className="fas fa-check-double text-xs text-green-300"></i>
                  </div>
                </div>
              ) : (
                <div className="max-w-[80%] bg-card border border-border rounded-2xl rounded-bl-md p-3 shadow-sm">
                  <div className="flex items-center gap-2 mb-1">
                    <div className="w-6 h-6 bg-primary/10 rounded-full flex items-center justify-center p-0.5">
                      <img 
                        src={licantBotImage} 
                        alt="Licant Bot" 
                        className="w-full h-full object-contain rounded-full"
                      />
                    </div>
                    <span className="text-xs text-muted-foreground font-medium">Licant Bot</span>
                  </div>
                  <p className="text-sm text-foreground" data-testid="bot-message-text">{message.text}</p>
                  <span className="text-xs text-muted-foreground mt-1 block" data-testid="message-time">
                    {message.timestamp}
                  </span>
                </div>
              )}
            </div>
          ))}

          {/* Frequent Questions */}
          {showFrequentQuestions && (
            <div className="frequent-questions-container" data-testid="frequent-questions">
              <div className="flex justify-center mb-3">
                <span className="text-xs text-muted-foreground bg-muted px-3 py-1 rounded-full">
                  Preguntas frecuentes 👇
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 max-w-4xl mx-auto">
                {frequentQuestions.map((fq) => (
                  <button
                    key={fq.id}
                    onClick={() => handleFrequentQuestionClick(fq)}
                    className="frequent-question-card group bg-card border border-border hover:border-primary/30 rounded-xl p-3 text-left transition-all duration-200 hover:shadow-md hover:scale-105 active:scale-95"
                    data-testid={`frequent-question-${fq.id}`}
                  >
                    <div className="flex items-center gap-2 mb-2">
                      <div className="w-8 h-8 bg-primary/10 group-hover:bg-primary/20 rounded-lg flex items-center justify-center transition-colors">
                        <i className={`fas ${fq.icon} text-primary text-sm`}></i>
                      </div>
                    </div>
                    <span className="text-xs font-medium text-foreground group-hover:text-primary transition-colors">
                      {fq.text}
                    </span>
                  </button>
                ))}
              </div>
              <div className="flex justify-center mt-4">
                <button
                  onClick={() => setShowFrequentQuestions(false)}
                  className="text-xs text-muted-foreground hover:text-foreground transition-colors"
                  data-testid="hide-frequent-questions"
                >
                  Ocultar preguntas frecuentes ✕
                </button>
              </div>
            </div>
          )}

          {/* Typing Indicator */}
          {isTyping && (
            <div className="typing-indicator active" data-testid="typing-indicator">
              <div className="w-6 h-6 bg-primary/10 rounded-full flex items-center justify-center mr-2 p-0.5">
                <img 
                  src={licantBotImage} 
                  alt="Licant Bot" 
                  className="w-full h-full object-contain rounded-full"
                />
              </div>
              <div className="typing-dot"></div>
              <div className="typing-dot"></div>
              <div className="typing-dot"></div>
              <span className="ml-2 text-xs text-muted-foreground">escribiendo...</span>
            </div>
          )}
          
          <div ref={messagesEndRef} />
        </div>

        {/* Chat Input */}
        <div className="border-t border-border bg-card p-4">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs text-muted-foreground">💬 Escribe tu mensaje</span>
            <span className="text-xs text-muted-foreground flex items-center gap-1">
              📧 Contacto directo 
              <i className="fas fa-envelope text-xs"></i>
            </span>
          </div>
          <form className="flex items-end gap-3" onSubmit={handleSubmit} data-testid="chat-form">
            <div className="flex-1">
              <div className="relative">
                <Input
                  type="text"
                  placeholder="Escribe tu mensaje..."
                  value={inputMessage}
                  onChange={(e) => setInputMessage(e.target.value)}
                  className="w-full bg-background border border-border rounded-xl px-4 py-3 pr-12 text-sm focus:outline-none focus:ring-2 focus:ring-ring focus:border-transparent resize-none transition-all"
                  disabled={sendMessageMutation.isPending}
                  data-testid="message-input"
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="absolute right-2 top-1/2 transform -translate-y-1/2 w-8 h-8 bg-muted hover:bg-muted/80 rounded-lg p-0"
                  title="Contactar a la institución"
                  onClick={() => {
                    setContactForm(prev => ({
                      ...prev,
                      originalQuestion: "",
                      subject: "Consulta general"
                    }));
                    setShowContactForm(true);
                  }}
                  data-testid="contact-button"
                >
                  <i className="fas fa-envelope text-muted-foreground text-sm"></i>
                </Button>
              </div>
            </div>
            <Button
              type="submit"
              className="w-12 h-12 bg-primary hover:bg-primary/90 text-primary-foreground rounded-xl shadow-lg hover:shadow-xl transition-all duration-200"
              disabled={sendMessageMutation.isPending || !inputMessage.trim()}
              data-testid="send-button"
            >
              {sendMessageMutation.isPending ? (
                <i className="fas fa-spinner fa-spin text-sm"></i>
              ) : (
                <i className="fas fa-paper-plane text-sm"></i>
              )}
            </Button>
          </form>

          {/* Status Bar */}
          <div className="flex items-center justify-between mt-2 px-1">
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
              <span data-testid="server-status">Conectado al servidor</span>
            </div>
            <div className="text-xs text-muted-foreground">
              Powered by Dialogflow
            </div>
          </div>
        </div>

      </Card>

      {/* Contact Form Dialog */}
      <Dialog open={showContactForm} onOpenChange={setShowContactForm}>
        <DialogContent className="max-w-md mx-auto">
          <DialogHeader>
            <DialogTitle className="text-lg font-semibold flex items-center gap-2">
              <i className="fas fa-envelope text-primary"></i>
              Contactar a la Institución
            </DialogTitle>
          </DialogHeader>
          
          <div className="text-sm text-muted-foreground mb-4">
            {contactForm.originalQuestion 
              ? "Parece que no pude ayudarte con tu consulta. Completa este formulario y tu mensaje será enviado directamente a la institución."
              : "¿Tienes una consulta específica? Completa este formulario y tu mensaje será enviado directamente a la institución."
            }
          </div>

          <form onSubmit={handleContactSubmit} className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label htmlFor="name" className="text-sm font-medium">
                  Nombre *
                </Label>
                <Input
                  id="name"
                  type="text"
                  placeholder="Tu nombre"
                  value={contactForm.name}
                  onChange={(e) => handleContactInputChange("name", e.target.value)}
                  className="mt-1"
                  data-testid="contact-name-input"
                  required
                />
              </div>
              
              <div>
                <Label htmlFor="email" className="text-sm font-medium">
                  Email *
                </Label>
                <Input
                  id="email"
                  type="email"
                  placeholder="tu@email.com"
                  value={contactForm.email}
                  onChange={(e) => handleContactInputChange("email", e.target.value)}
                  className="mt-1"
                  data-testid="contact-email-input"
                  required
                />
              </div>
            </div>

            <div>
              <Label htmlFor="subject" className="text-sm font-medium">
                Asunto *
              </Label>
              <Input
                id="subject"
                type="text"
                placeholder="Asunto de tu consulta"
                value={contactForm.subject}
                onChange={(e) => handleContactInputChange("subject", e.target.value)}
                className="mt-1"
                data-testid="contact-subject-input"
                required
              />
            </div>

            <div>
              <Label htmlFor="message" className="text-sm font-medium">
                Mensaje *
              </Label>
              <Textarea
                id="message"
                placeholder="Describe tu consulta en detalle..."
                value={contactForm.message}
                onChange={(e) => handleContactInputChange("message", e.target.value)}
                className="mt-1 min-h-[100px]"
                data-testid="contact-message-input"
                required
              />
            </div>

            {contactForm.originalQuestion && (
              <div className="p-3 bg-muted rounded-lg">
                <Label className="text-xs text-muted-foreground">Tu pregunta original:</Label>
                <p className="text-sm mt-1 italic">"{contactForm.originalQuestion}"</p>
              </div>
            )}

            <div className="flex gap-3 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setShowContactForm(false)}
                className="flex-1"
                data-testid="contact-cancel-button"
              >
                Cancelar
              </Button>
              <Button
                type="submit"
                className="flex-1"
                disabled={sendContactMutation.isPending}
                data-testid="contact-send-button"
              >
                {sendContactMutation.isPending ? (
                  <>
                    <i className="fas fa-spinner fa-spin mr-2"></i>
                    Enviando...
                  </>
                ) : (
                  <>
                    <i className="fas fa-paper-plane mr-2"></i>
                    Enviar
                  </>
                )}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Error Report Form Dialog */}
      <Dialog open={showErrorReportForm} onOpenChange={setShowErrorReportForm}>
        <DialogContent className="max-w-md mx-auto max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-lg font-semibold flex items-center gap-2">
              <i className="fas fa-bug text-red-600"></i>
              Reportar Error del Chatbot
            </DialogTitle>
          </DialogHeader>
          
          <div className="text-sm text-muted-foreground mb-4">
            ¿El chatbot no respondió correctamente? Ayúdanos a mejorar reportando el problema.
          </div>

          <form onSubmit={handleErrorReportSubmit} className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label htmlFor="error-name" className="text-sm font-medium">
                  Nombre *
                </Label>
                <Input
                  id="error-name"
                  type="text"
                  placeholder="Tu nombre"
                  value={errorReportForm.name}
                  onChange={(e) => handleErrorReportInputChange("name", e.target.value)}
                  className="mt-1"
                  data-testid="error-name-input"
                  required
                />
              </div>
              
              <div>
                <Label htmlFor="error-email" className="text-sm font-medium">
                  Email *
                </Label>
                <Input
                  id="error-email"
                  type="email"
                  placeholder="tu@email.com"
                  value={errorReportForm.email}
                  onChange={(e) => handleErrorReportInputChange("email", e.target.value)}
                  className="mt-1"
                  data-testid="error-email-input"
                  required
                />
              </div>
            </div>

            <div>
              <Label htmlFor="error-type" className="text-sm font-medium">
                Tipo de error *
              </Label>
              <Select 
                value={errorReportForm.errorType} 
                onValueChange={(value) => handleErrorReportInputChange("errorType", value)}
              >
                <SelectTrigger className="mt-1" data-testid="error-type-select">
                  <SelectValue placeholder="Selecciona el tipo de error" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="respuesta-incorrecta">Respuesta incorrecta del bot</SelectItem>
                  <SelectItem value="no-entendio">El bot no entendió mi pregunta</SelectItem>
                  <SelectItem value="error-tecnico">Problema técnico/error del sistema</SelectItem>
                  <SelectItem value="sugerencia">Sugerencia de mejora</SelectItem>
                  <SelectItem value="otro">Otro</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label htmlFor="error-original-question" className="text-sm font-medium">
                Tu pregunta original *
              </Label>
              <Input
                id="error-original-question"
                type="text"
                placeholder="¿Qué le preguntaste al bot?"
                value={errorReportForm.originalQuestion}
                onChange={(e) => handleErrorReportInputChange("originalQuestion", e.target.value)}
                className="mt-1"
                data-testid="error-original-question-input"
                required
              />
            </div>

            <div>
              <Label htmlFor="error-bot-response" className="text-sm font-medium">
                Respuesta del bot *
              </Label>
              <Textarea
                id="error-bot-response"
                placeholder="¿Qué respondió el bot?"
                value={errorReportForm.botResponse}
                onChange={(e) => handleErrorReportInputChange("botResponse", e.target.value)}
                className="mt-1 min-h-[60px]"
                data-testid="error-bot-response-input"
                required
              />
            </div>

            <div>
              <Label htmlFor="error-expected-response" className="text-sm font-medium">
                ¿Qué esperabas que respondiera? *
              </Label>
              <Textarea
                id="error-expected-response"
                placeholder="Describe la respuesta que esperabas..."
                value={errorReportForm.expectedResponse}
                onChange={(e) => handleErrorReportInputChange("expectedResponse", e.target.value)}
                className="mt-1 min-h-[60px]"
                data-testid="error-expected-response-input"
                required
              />
            </div>

            <div>
              <Label htmlFor="error-description" className="text-sm font-medium">
                Descripción del problema *
              </Label>
              <Textarea
                id="error-description"
                placeholder="Explica en detalle cuál fue el problema..."
                value={errorReportForm.description}
                onChange={(e) => handleErrorReportInputChange("description", e.target.value)}
                className="mt-1 min-h-[80px]"
                data-testid="error-description-input"
                required
              />
            </div>

            <div className="flex gap-3 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setShowErrorReportForm(false)}
                className="flex-1"
                data-testid="error-cancel-button"
              >
                Cancelar
              </Button>
              <Button
                type="submit"
                className="flex-1 bg-red-600 hover:bg-red-700"
                disabled={sendErrorReportMutation.isPending}
                data-testid="error-send-button"
              >
                {sendErrorReportMutation.isPending ? (
                  <>
                    <i className="fas fa-spinner fa-spin mr-2"></i>
                    Enviando...
                  </>
                ) : (
                  <>
                    <i className="fas fa-bug mr-2"></i>
                    Enviar reporte
                  </>
                )}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
