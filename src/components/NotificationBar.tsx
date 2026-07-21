import React from "react";
import { MessageSquare } from "lucide-react";

interface NotificationBarProps {
  unreadCount: number;
  onClick: () => void;
}

export default function NotificationBar({ unreadCount, onClick }: NotificationBarProps) {
  if (unreadCount === 0) return null;

  return (
    <div 
      className="bg-orange-100 border border-orange-200 text-orange-900 px-4 py-2 rounded-lg flex items-center justify-between mb-4 cursor-pointer hover:bg-orange-200 transition-colors"
      onClick={onClick}
    >
      <div className="flex items-center gap-2">
        <MessageSquare className="w-5 h-5 text-orange-700" />
        <span className="font-bold text-xs uppercase">
          Anda memiliki {unreadCount} pesan baru belum dibaca
        </span>
      </div>
      <button className="text-[10px] font-bold bg-orange-600 text-white px-2 py-1 rounded">
        Lihat Pesan
      </button>
    </div>
  );
}
