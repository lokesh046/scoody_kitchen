import React from 'react';

interface EyebrowProps {
  label: string;
  // Defaults to the app-wide Ledger Monospace Rule; pass 'font-body' where a
  // page has deliberately moved off it (e.g. the product detail page).
  fontClass?: string;
}

export const Eyebrow: React.FC<EyebrowProps> = ({ label, fontClass = 'font-mono' }) => {
  return (
    <div className={`flex items-center space-x-2 ${fontClass} text-xs uppercase tracking-widest text-herb`}>
      <span className="w-6 h-[1px] bg-herb opacity-60"></span>
      <span className="w-1.5 h-1.5 rounded-full bg-herb inline-block"></span>
      <span>{label}</span>
    </div>
  );
};
