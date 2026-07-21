import React, { useState } from "react";
import { Link } from "lucide-react";

interface ExpandableTextProps {
  text: string;
  externalLinks?: { title: string; url: string }[];
  lines?: number;
}

export function ExpandableText({ text, externalLinks, lines = 1 }: ExpandableTextProps) {
  const [expanded, setExpanded] = useState(false);
  
  const lineClampClass = lines === 2 ? 'line-clamp-2' : lines === 3 ? 'line-clamp-3' : 'line-clamp-1';

  return (
    <div className="flex flex-col items-start w-full">
      <div 
        className={`text-slate-600 text-xs leading-relaxed whitespace-pre-wrap ${!expanded ? lineClampClass : ''}`}
      >
        {text}
      </div>
      
      {expanded && externalLinks && externalLinks.length > 0 && (
        <div className="mt-3 flex flex-col gap-1.5 w-full">
          <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Tautan Pendukung:</span>
          <div className="flex flex-wrap gap-2">
            {externalLinks.map((link, i) => (
              <a 
                key={i} 
                href={link.url} 
                target="_blank" 
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 bg-blue-50 text-blue-700 hover:bg-blue-100 border border-blue-150 rounded-lg text-xs font-medium transition-colors max-w-full truncate"
              >
                <Link className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{link.title || link.url}</span>
              </a>
            ))}
          </div>
        </div>
      )}

      {(text.length > 70 || text.split('\n').length > 1 || (externalLinks && externalLinks.length > 0)) && (
        <button
          onClick={() => setExpanded(!expanded)}
          className="mt-1.5 text-[11px] font-bold text-orange-600 hover:text-orange-700 hover:underline flex items-center gap-1 focus:outline-none"
        >
          {expanded ? "Sembunyikan" : "Lihat Selengkapnya"}
        </button>
      )}
    </div>
  );
}
