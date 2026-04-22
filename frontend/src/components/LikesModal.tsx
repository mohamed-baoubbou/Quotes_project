import React, { useState } from "react";
import { X, UserPlus, UserCheck, Loader2 } from "lucide-react";
import axios from "axios";
import { useAuth } from "../context/AuthContext";

const API = import.meta.env.VITE_API_BASE_URL || "http://localhost:5000";

interface Liker {
  _id: string;
  firstName: string;
  lastName: string;
  avatar?: string;
}

interface LikesModalProps {
  isOpen: boolean;
  onClose: () => void;
  likers: Liker[];
}

const LikesModal: React.FC<LikesModalProps> = ({ isOpen, onClose, likers }) => {
  const { user: currentUser, updateUser } = useAuth();
  const [pendingIds, setPendingIds] = useState<Set<string>>(new Set());

  if (!isOpen) return null;

  const handleToggleFollow = async (targetId: string, isFollowing: boolean) => {
    if (pendingIds.has(targetId)) return;

    setPendingIds((prev) => new Set(prev).add(targetId));

    try {
      const action = isFollowing ? "unfollow" : "follow";
      const res = await axios.post(`${API}/api/users/${targetId}/${action}`);
      
      if (currentUser) {
        let newFollowing = [...(currentUser.following || [])];
        if (isFollowing) {
          newFollowing = newFollowing.filter(id => id !== targetId);
        } else {
          newFollowing.push(targetId);
        }
        updateUser({ ...currentUser, following: newFollowing });
      }
    } catch (err) {
      console.error("Follow error:", err);
    } finally {
      setPendingIds((prev) => {
        const next = new Set(prev);
        next.delete(targetId);
        return next;
      });
    }
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
      <div 
        className="bg-white w-full max-w-md rounded-2xl shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-3 border-1 border-b border-gray-100 bg-gray-50">
          <h2 className="text-lg font-bold text-[#1f2937] capitalize">
            Likes
          </h2>
          <button 
            onClick={onClose}
            className="p-2 hover:bg-gray-100 rounded-full transition-colors text-gray-500"
          >
            <X size={20} />
          </button>
        </div>

        {/* List */}
        <div className="max-h-[60vh] overflow-y-auto custom-scrollbar p-2">
          {likers.length > 0 ? (
            likers.map((liker) => {
              const isMe = currentUser?._id === liker._id;
              const isFollowing = currentUser?.following?.includes(liker._id) || false;
              const isPending = pendingIds.has(liker._id);

              return (
                <div 
                  key={liker._id} 
                  className="flex items-center justify-between p-3 hover:bg-gray-50 rounded-xl transition-colors group"
                >
                  <div className="flex items-center gap-3">
                    <img 
                      src={liker.avatar || "/profile.png"} 
                      alt={liker.firstName}
                      className="w-12 h-12 rounded-full object-cover border border-gray-100 shadow-sm"
                    />
                    <div className="flex flex-col">
                      <span className="font-bold text-gray-800 text-sm leading-tight">
                        {liker.firstName} {liker.lastName}
                      </span>
                      <span className=" text-gray-800 text-[12px] leading-tight">
                        @{liker.firstName.toLowerCase()}_{liker.lastName.toLowerCase()}
                      </span>
                    </div>
                  </div>

                  {!isMe && currentUser && (
                    <button
                      onClick={() => handleToggleFollow(liker._id, isFollowing)}
                      disabled={isPending}
                      className={`flex items-center  w-24 gap-2 px-4 py-1.5 rounded text-sm font-bold transition-all ${
                        isFollowing 
                        ? "bg-gray-100 text-gray-700 hover:bg-gray-200" 
                        : "bg-[#283d58]  text-white hover:bg-gray-700 shadow-md hover:shadow-lg active:scale-95"
                      }`}
                    >
                      {isPending ? (
                        <Loader2 size={16} className="animate-spin w-" />
                      ) : isFollowing ? (
                          <div className="flex mx-auto">
                            <span>Following</span>
                          </div>
                      ) : (
                        <div className="flex mx-auto">
                          <span>Follow</span>
                        </div>
                      )}
                    </button>
                  )}
                </div>
              );
            })
          ) : (
            <div className="flex flex-col items-center justify-center py-12 text-gray-500">
              <p>No likes yet.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default LikesModal;
