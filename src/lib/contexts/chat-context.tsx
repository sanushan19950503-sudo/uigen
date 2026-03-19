"use client";

import {
  createContext,
  useContext,
  ReactNode,
  useEffect,
  useState,
  useCallback,
} from "react";
import { useChat as useAIChat } from "@ai-sdk/react";
import { Message } from "ai";
import { useFileSystem } from "./file-system-context";
import { setHasAnonWork } from "@/lib/anon-work-tracker";

export interface PendingImage {
  id: string;
  base64: string;
  mimeType: string;
  name: string;
  previewUrl: string;
}

interface ChatContextProps {
  projectId?: string;
  initialMessages?: Message[];
}

interface ChatContextType {
  messages: Message[];
  input: string;
  handleInputChange: (e: React.ChangeEvent<HTMLTextAreaElement>) => void;
  handleSubmit: (e: React.FormEvent<HTMLFormElement>) => void;
  status: string;
  pendingImages: PendingImage[];
  addImages: (files: File[]) => void;
  removeImage: (id: string) => void;
}

const ChatContext = createContext<ChatContextType | undefined>(undefined);

export function ChatProvider({
  children,
  projectId,
  initialMessages = [],
}: ChatContextProps & { children: ReactNode }) {
  const { fileSystem, handleToolCall } = useFileSystem();
  const [pendingImages, setPendingImages] = useState<PendingImage[]>([]);

  const {
    messages,
    input,
    handleInputChange,
    handleSubmit: aiHandleSubmit,
    append,
    status,
  } = useAIChat({
    api: "/api/chat",
    initialMessages,
    body: {
      files: fileSystem.serialize(),
      projectId,
    },
    onToolCall: ({ toolCall }) => {
      handleToolCall(toolCall);
    },
  });

  const addImages = useCallback((files: File[]) => {
    files.forEach((file) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        const dataUrl = e.target?.result as string;
        // dataUrl is "data:<mimeType>;base64,<data>"
        const [meta, base64] = dataUrl.split(",");
        const mimeType = meta.split(":")[1].split(";")[0];
        setPendingImages((prev) => [
          ...prev,
          {
            id: crypto.randomUUID(),
            base64,
            mimeType,
            name: file.name,
            previewUrl: dataUrl,
          },
        ]);
      };
      reader.readAsDataURL(file);
    });
  }, []);

  const removeImage = useCallback((id: string) => {
    setPendingImages((prev) => prev.filter((img) => img.id !== id));
  }, []);

  const handleSubmit = useCallback(
    (e: React.FormEvent<HTMLFormElement>) => {
      e.preventDefault();
      if (!input.trim() && pendingImages.length === 0) return;

      if (pendingImages.length > 0) {
        // Build multimodal content parts
        const content: Array<
          | { type: "text"; text: string }
          | { type: "image"; image: string; mimeType: string }
        > = [];

        if (input.trim()) {
          content.push({ type: "text", text: input.trim() });
        } else {
          content.push({
            type: "text",
            text: "Generate a React component based on this hand-drawn wireframe/sketch.",
          });
        }

        pendingImages.forEach((img) => {
          content.push({ type: "image", image: img.base64, mimeType: img.mimeType });
        });

        append({ role: "user", content } as any);
        setPendingImages([]);
        // Clear textarea via native form reset
        const form = e.currentTarget;
        form.reset();
        // Trigger a synthetic change event to clear the controlled input
        const textarea = form.querySelector("textarea");
        if (textarea) {
          const nativeInputValueSetter = Object.getOwnPropertyDescriptor(
            HTMLTextAreaElement.prototype,
            "value"
          )?.set;
          nativeInputValueSetter?.call(textarea, "");
          textarea.dispatchEvent(new Event("input", { bubbles: true }));
        }
      } else {
        aiHandleSubmit(e);
      }
    },
    [input, pendingImages, append, aiHandleSubmit]
  );

  // Track anonymous work
  useEffect(() => {
    if (!projectId && messages.length > 0) {
      setHasAnonWork(messages, fileSystem.serialize());
    }
  }, [messages, fileSystem, projectId]);

  return (
    <ChatContext.Provider
      value={{
        messages,
        input,
        handleInputChange,
        handleSubmit,
        status,
        pendingImages,
        addImages,
        removeImage,
      }}
    >
      {children}
    </ChatContext.Provider>
  );
}

export function useChat() {
  const context = useContext(ChatContext);
  if (context === undefined) {
    throw new Error("useChat must be used within a ChatProvider");
  }
  return context;
}
