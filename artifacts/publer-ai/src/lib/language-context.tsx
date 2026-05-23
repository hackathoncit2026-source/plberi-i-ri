import { createContext, useContext, useEffect, useState } from "react";

type Language = "en" | "sq";

interface LanguageContextType {
  language: Language;
  setLanguage: (lang: Language) => void;
  t: (key: string) => string;
}

const translations: Record<Language, Record<string, string>> = {
  en: {
    "New Chat": "New Chat",
    "Send": "Send",
    "Type a message...": "Type a message...",
    "Login": "Login",
    "Register": "Register",
    "Email": "Email",
    "Password": "Password",
    "Name": "Name",
    "Conversations": "Conversations",
    "Analytics": "Analytics",
    "Providers": "Providers",
    "Logout": "Logout",
    "Voice Input": "Voice Input",
    "Speak": "Speak",
    "Stop": "Stop",
    "Settings": "Settings",
    "Delete": "Delete",
    "Save": "Save",
    "Cancel": "Cancel",
    "Loading...": "Loading...",
    "No conversations yet": "No conversations yet",
    "Total Conversations": "Total Conversations",
    "Total Messages": "Total Messages",
    "Total Tokens": "Total Tokens",
    "Don't have an account?": "Don't have an account?",
    "Already have an account?": "Already have an account?",
    "Create your account": "Create your account",
    "Welcome back": "Welcome back",
    "Sign in to your account": "Sign in to your account",
    "Start building your AI workspace": "Start building your AI workspace",
    "Select AI Provider": "Select AI Provider",
    "Select Model": "Select Model",
    "Title": "Title",
    "Create": "Create",
    "API Key": "API Key",
    "Models (comma separated)": "Models (comma separated)",
    "Status": "Status",
    "Active": "Active",
    "Inactive": "Inactive",
    "Configure Provider": "Configure Provider",
    "Message Publer Agent...": "Message Publer Agent...",
    "Sign out": "Sign out",
    "Chat": "Chat",
    "Publer": "Publer",
  },
  sq: {
    "New Chat": "Bisedë e Re",
    "Send": "Dërgo",
    "Type a message...": "Shkruani një mesazh...",
    "Login": "Hyrje",
    "Register": "Regjistrohu",
    "Email": "Email",
    "Password": "Fjalëkalim",
    "Name": "Emri",
    "Conversations": "Bisedat",
    "Analytics": "Analitika",
    "Providers": "Ofruesit",
    "Logout": "Dilni",
    "Voice Input": "Hyrje me Zë",
    "Speak": "Lexo",
    "Stop": "Ndalo",
    "Settings": "Cilësimet",
    "Delete": "Fshi",
    "Save": "Ruaj",
    "Cancel": "Anulo",
    "Loading...": "Duke ngarkuar...",
    "No conversations yet": "Nuk ka biseda ende",
    "Total Conversations": "Gjithsej Bisedat",
    "Total Messages": "Gjithsej Mesazhet",
    "Total Tokens": "Gjithsej Tokenat",
    "Don't have an account?": "Nuk keni një llogari?",
    "Already have an account?": "Keni tashmë një llogari?",
    "Create your account": "Krijoni llogarinë tuaj",
    "Welcome back": "Mirë se u kthyet",
    "Sign in to your account": "Hyni në llogarinë tuaj",
    "Start building your AI workspace": "Filloni të ndërtoni hapësirën tuaj të AI",
    "Select AI Provider": "Zgjidhni ofruesin e AI",
    "Select Model": "Zgjidhni Modelin",
    "Title": "Titulli",
    "Create": "Krijo",
    "API Key": "Çelësi API",
    "Models (comma separated)": "Modelet (të ndara me presje)",
    "Status": "Statusi",
    "Active": "Aktiv",
    "Inactive": "Inaktiv",
    "Configure Provider": "Konfiguro Ofruesin",
    "Message Publer Agent...": "Shkruani një mesazh...",
    "Sign out": "Dilni",
    "Chat": "Bisedë",
    "Publer": "Publer",
  },
};

const LanguageContext = createContext<LanguageContextType | null>(null);

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [language, setLanguageState] = useState<Language>(() => {
    const saved = localStorage.getItem("publer_lang");
    return saved === "sq" ? "sq" : "en";
  });

  const setLanguage = (lang: Language) => {
    setLanguageState(lang);
    localStorage.setItem("publer_lang", lang);
  };

  const t = (key: string) => {
    return translations[language][key] || key;
  };

  return (
    <LanguageContext.Provider value={{ language, setLanguage, t }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const context = useContext(LanguageContext);
  if (!context) throw new Error("useLanguage must be used within a LanguageProvider");
  return context;
}
