"use client";

import React, { useState } from "react";
import { X, FolderPlus, Tag, AlertCircle, Loader2 } from "lucide-react";
import { fetchApi, ApiError } from "@/lib/api-client";
import { useAuth } from "@/lib/auth-context";

interface CategoryBrandModalProps {
  isOpen: boolean;
  inline?: boolean;
  type: "category" | "brand";
  onClose: () => void;
  onSuccess: () => void;
}

export function CategoryBrandModal({
  isOpen,
  inline = true,
  type,
  onClose,
  onSuccess,
}: CategoryBrandModalProps) {
  const { accessToken } = useAuth();
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const title = type === "category" ? "Add Product Category" : "Add Beverage Brand";
  const icon = type === "category" ? <FolderPlus className="w-5 h-5 text-red-400" /> : <Tag className="w-5 h-5 text-red-400" />;
  const endpoint = type === "category" ? "/categories" : "/brands";

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      await fetchApi(
        endpoint,
        {
          method: "POST",
          body: JSON.stringify({
            code: code.trim().toUpperCase(),
            name: name.trim(),
            description: description.trim() || undefined,
          }),
        },
        accessToken
      );

      setCode("");
      setName("");
      setDescription("");
      onSuccess();
      onClose();
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError("Failed to create record. Please try again.");
      }
    } finally {
      setLoading(false);
    }
  };

  const content = (
    <div className={inline ? "bg-slate-900 border border-red-500/30 rounded-3xl w-full p-6 sm:p-8 shadow-2xl space-y-5 my-6 relative overflow-hidden transition-all duration-300" : "bg-slate-900 border border-slate-800 rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-5"}>
      {inline && <div className="absolute top-0 right-0 w-64 h-32 bg-red-600/10 rounded-full blur-3xl pointer-events-none" />}
      <div className="flex items-center justify-between border-b border-slate-800 pb-4">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-red-500/10 rounded-xl">{icon}</div>
          <h2 className="text-lg font-bold text-white">{title}</h2>
        </div>
        <button
          onClick={onClose}
          className="text-slate-400 hover:text-white p-1 rounded-lg transition"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

        {error && (
          <div className="flex items-center gap-2 p-3 text-xs bg-red-500/10 border border-red-500/30 text-red-400 rounded-xl">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1">
              Code (Uppercase Slug, e.g. {type === "category" ? "CARBONATED" : "COCA_COLA"})
            </label>
            <input
              type="text"
              required
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              placeholder={type === "category" ? "CARBONATED" : "COCA_COLA"}
              className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3.5 py-2 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-red-500"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1">Name</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={type === "category" ? "Carbonated Soft Drinks" : "Coca-Cola"}
              className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3.5 py-2 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-red-500"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1">Description (Optional)</label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Brief description of this master taxonomy record..."
              className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3.5 py-2 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-red-500"
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-slate-400 hover:text-white bg-slate-800 hover:bg-slate-700 rounded-xl transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="flex items-center gap-2 px-5 py-2 text-xs font-bold text-white bg-red-600 hover:bg-red-500 rounded-xl shadow-lg shadow-red-600/20 transition disabled:opacity-50"
            >
              {loading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>Save Record</span>
            </button>
          </div>
        </form>
    </div>
  );

  return inline ? (
    content
  ) : (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm">
      {content}
    </div>
  );
}
