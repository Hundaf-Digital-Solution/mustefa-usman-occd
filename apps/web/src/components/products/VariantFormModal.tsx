"use client";

import React, { useState, useEffect } from "react";
import { X, Layers, AlertCircle, Loader2 } from "lucide-react";
import { fetchApi, ApiError } from "@/lib/api-client";
import { useAuth } from "@/lib/auth-context";
import { VariantDto, PACKAGING_TYPES } from "@occd/contracts";

interface VariantFormModalProps {
  isOpen: boolean;
  inline?: boolean;
  productId: string;
  variantToEdit?: VariantDto | null;
  onClose: () => void;
  onSuccess: () => void;
}

export function VariantFormModal({
  isOpen,
  inline = true,
  productId,
  variantToEdit,
  onClose,
  onSuccess,
}: VariantFormModalProps) {
  const { accessToken } = useAuth();

  const [sku, setSku] = useState("");
  const [name, setName] = useState("");
  const [sizeVolume, setSizeVolume] = useState("");
  const [packagingType, setPackagingType] = useState<string>("RGB");
  const [unitsPerCrate, setUnitsPerCrate] = useState(24);
  const [unitPrice, setUnitPrice] = useState("");
  const [isActive, setIsActive] = useState(true);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isEditing = Boolean(variantToEdit);

  useEffect(() => {
    if (variantToEdit) {
      setSku(variantToEdit.sku);
      setName(variantToEdit.name);
      setSizeVolume(variantToEdit.sizeVolume);
      setPackagingType(variantToEdit.packagingType);
      setUnitsPerCrate(variantToEdit.unitsPerCrate);
      setUnitPrice(variantToEdit.unitPrice);
      setIsActive(variantToEdit.isActive);
    } else {
      setSku("");
      setName("");
      setSizeVolume("350ml");
      setPackagingType("RGB");
      setUnitsPerCrate(24);
      setUnitPrice("25.00");
      setIsActive(true);
    }
    setError(null);
  }, [variantToEdit, isOpen]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      if (isEditing && variantToEdit) {
        await fetchApi(
          `/products/${productId}/variants/${variantToEdit.id}`,
          {
            method: "PUT",
            body: JSON.stringify({
              name: name.trim(),
              sizeVolume: sizeVolume.trim(),
              packagingType: packagingType.trim(),
              unitsPerCrate: Number(unitsPerCrate),
              unitPrice: unitPrice.trim(),
              isActive,
            }),
          },
          accessToken
        );
      } else {
        await fetchApi(
          `/products/${productId}/variants`,
          {
            method: "POST",
            body: JSON.stringify({
              sku: sku.trim().toUpperCase(),
              name: name.trim(),
              sizeVolume: sizeVolume.trim(),
              packagingType: packagingType.trim(),
              unitsPerCrate: Number(unitsPerCrate),
              unitPrice: unitPrice.trim(),
            }),
          },
          accessToken
        );
      }

      onSuccess();
      onClose();
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError("Failed to save packaging variant. Please check input values.");
      }
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  const content = (
    <div className={inline ? "bg-slate-900 border border-amber-500/30 rounded-3xl w-full p-6 sm:p-8 shadow-2xl space-y-5 my-6 relative overflow-hidden transition-all duration-300" : "bg-slate-900 border border-slate-800 rounded-2xl max-w-lg w-full p-6 shadow-2xl space-y-5"}>
      {inline && <div className="absolute top-0 right-0 w-64 h-32 bg-amber-600/10 rounded-full blur-3xl pointer-events-none" />}
      <div className="flex items-center justify-between border-b border-slate-800 pb-4">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-amber-500/10 rounded-xl">
            <Layers className="w-5 h-5 text-amber-400" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-white">
              {isEditing ? "Edit Packaging Variant" : "Add Packaging Variant / SKU"}
            </h2>
            <p className="text-xs text-slate-400">
              {isEditing
                ? `Modifying SKU: ${variantToEdit?.sku}`
                : "Defines packaging size, crate conversion factor, and pricing"}
            </p>
          </div>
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
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                SKU (e.g. CC-RGB-350)
              </label>
              <input
                type="text"
                required
                disabled={isEditing}
                value={sku}
                onChange={(e) => setSku(e.target.value.toUpperCase())}
                placeholder="CC-RGB-350"
                className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3.5 py-2 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-amber-500 disabled:opacity-50"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                Packaging Type
              </label>
              <select
                value={packagingType}
                onChange={(e) => setPackagingType(e.target.value)}
                className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-amber-500"
              >
                {Object.entries(PACKAGING_TYPES).map(([key, val]) => (
                  <option key={key} value={val}>
                    {val} ({key})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1">
              Variant Name / Description
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="350ml Returnable Glass Bottle"
              className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3.5 py-2 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-amber-500"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                Size / Volume
              </label>
              <input
                type="text"
                required
                value={sizeVolume}
                onChange={(e) => setSizeVolume(e.target.value)}
                placeholder="350ml"
                className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3.5 py-2 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-amber-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                Units Per Crate
              </label>
              <input
                type="number"
                required
                min={1}
                value={unitsPerCrate}
                onChange={(e) => setUnitsPerCrate(Math.max(1, parseInt(e.target.value) || 1))}
                className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3.5 py-2 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-amber-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                Unit Price (ETB)
              </label>
              <input
                type="text"
                required
                value={unitPrice}
                onChange={(e) => setUnitPrice(e.target.value)}
                placeholder="25.00"
                className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3.5 py-2 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-amber-500"
              />
            </div>
          </div>

          {isEditing && (
            <div className="flex items-center gap-3 pt-2">
              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                  className="sr-only peer"
                />
                <div className="w-9 h-5 bg-slate-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-emerald-500"></div>
                <span className="ml-2.5 text-xs font-semibold text-slate-300">
                  {isActive ? "Active in Catalog" : "Deactivated (Archived)"}
                </span>
              </label>
            </div>
          )}

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-800">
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
              className="flex items-center gap-2 px-5 py-2 text-xs font-bold text-white bg-amber-600 hover:bg-amber-500 rounded-xl shadow-lg shadow-amber-600/20 transition disabled:opacity-50"
            >
              {loading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>{isEditing ? "Update Variant" : "Add Variant"}</span>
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
