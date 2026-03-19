"use client";

import { ChangeEvent, FormEvent, KeyboardEvent, useRef, useCallback } from "react";
import { Send, ImagePlus, X } from "lucide-react";
import { useChat } from "@/lib/contexts/chat-context";

interface MessageInputProps {
  input: string;
  handleInputChange: (e: ChangeEvent<HTMLTextAreaElement>) => void;
  handleSubmit: (e: FormEvent<HTMLFormElement>) => void;
  isLoading: boolean;
}

export function MessageInput({
  input,
  handleInputChange,
  handleSubmit,
  isLoading,
}: MessageInputProps) {
  const { pendingImages, addImages, removeImage } = useChat();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const formRef = useRef<HTMLFormElement>(null);

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      const form = e.currentTarget.form;
      if (form) form.requestSubmit();
    }
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []).filter((f) =>
      f.type.startsWith("image/")
    );
    if (files.length > 0) addImages(files);
    // Reset so the same file can be re-selected
    e.target.value = "";
  };

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
  }, []);

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      e.stopPropagation();
      const files = Array.from(e.dataTransfer.files).filter((f) =>
        f.type.startsWith("image/")
      );
      if (files.length > 0) addImages(files);
    },
    [addImages]
  );

  const canSubmit = !isLoading && (input.trim().length > 0 || pendingImages.length > 0);

  return (
    <form
      ref={formRef}
      onSubmit={handleSubmit}
      onDragOver={handleDragOver}
      onDrop={handleDrop}
      className="relative p-4 bg-white border-t border-neutral-200/60"
    >
      {/* Image thumbnails */}
      {pendingImages.length > 0 && (
        <div className="flex flex-wrap gap-2 mb-3 max-w-4xl mx-auto">
          {pendingImages.map((img) => (
            <div key={img.id} className="relative group w-16 h-16 rounded-lg overflow-hidden border border-neutral-200 shadow-sm bg-neutral-50">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={img.previewUrl}
                alt={img.name}
                className="w-full h-full object-cover"
              />
              <button
                type="button"
                onClick={() => removeImage(img.id)}
                className="absolute inset-0 flex items-center justify-center bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity rounded-lg"
              >
                <X className="w-4 h-4 text-white" />
              </button>
            </div>
          ))}
        </div>
      )}

      <div className="relative max-w-4xl mx-auto">
        <textarea
          value={input}
          onChange={handleInputChange}
          onKeyDown={handleKeyDown}
          placeholder={
            pendingImages.length > 0
              ? "Add a description or press Enter to generate from image..."
              : "Describe a component or upload a wireframe sketch..."
          }
          disabled={isLoading}
          className="w-full min-h-[80px] max-h-[200px] pl-4 pr-24 py-3.5 rounded-xl border border-neutral-200 bg-neutral-50/50 text-neutral-900 resize-none focus:outline-none focus:ring-2 focus:ring-blue-500/10 focus:border-blue-500/50 focus:bg-white transition-all placeholder:text-neutral-400 text-[15px] font-normal shadow-sm"
          rows={3}
        />

        <div className="absolute right-3 bottom-3 flex items-center gap-1">
          {/* Image upload button */}
          <button
            type="button"
            disabled={isLoading}
            onClick={() => fileInputRef.current?.click()}
            title="Upload wireframe / sketch"
            className="p-2.5 rounded-lg transition-all hover:bg-neutral-100 disabled:opacity-40 disabled:cursor-not-allowed group"
          >
            <ImagePlus className="h-4 w-4 text-neutral-400 group-hover:text-neutral-700 transition-colors" />
          </button>

          {/* Send button */}
          <button
            type="submit"
            disabled={!canSubmit}
            className="p-2.5 rounded-lg transition-all hover:bg-blue-50 disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-transparent group"
          >
            <Send
              className={`h-4 w-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 ${
                canSubmit ? "text-blue-600" : "text-neutral-300"
              }`}
            />
          </button>
        </div>
      </div>

      {/* Drop zone hint */}
      {pendingImages.length === 0 && (
        <p className="text-center text-xs text-neutral-400 mt-2">
          or drag &amp; drop a sketch image anywhere in this box
        </p>
      )}

      {/* Hidden file input */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={handleFileChange}
      />
    </form>
  );
}
