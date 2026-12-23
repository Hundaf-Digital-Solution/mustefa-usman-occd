import React from "react";

interface SectionHeadingProps {
  badge?: string;
  title: string;
  highlight?: string;
  subtitle?: string;
  centered?: boolean;
  lightMode?: boolean;
  className?: string;
}

export function SectionHeading({
  badge,
  title,
  highlight,
  subtitle,
  centered = true,
  lightMode = false,
  className = "",
}: SectionHeadingProps) {
  return (
    <div
      className={`space-y-3 ${centered ? "text-center mx-auto" : ""} max-w-3xl ${className}`}
    >
      {badge && (
        <div
          className={`inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full text-xs font-bold uppercase tracking-wider ${
            lightMode
              ? "bg-white/15 text-white border border-white/20"
              : "bg-red-50 text-occd-red-600 border border-red-100"
          }`}
        >
          <span className="w-1.5 h-1.5 rounded-full bg-current animate-pulse" />
          {badge}
        </div>
      )}

      <h2
        className={`text-3xl sm:text-4xl md:text-5xl font-extrabold tracking-tight leading-[1.15] ${
          lightMode ? "text-white" : "text-slate-900"
        }`}
      >
        {title}{" "}
        {highlight && (
          <span
            className={
              lightMode
                ? "text-red-200 underline decoration-white/30"
                : "text-occd-red-500"
            }
          >
            {highlight}
          </span>
        )}
      </h2>

      {subtitle && (
        <p
          className={`text-base sm:text-lg leading-relaxed ${
            lightMode ? "text-red-100/90" : "text-slate-600"
          }`}
        >
          {subtitle}
        </p>
      )}
    </div>
  );
}
