import React, { useEffect, useState } from "react";
import axios from "axios";
import { useAuth } from "../context/AuthContext";
import { MoreVertical, Send, Edit3, Trash2, Loader2, ThumbsUp, MessageSquare, CornerDownRight } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import {socket}  from "../socket";

const API_BASE_URL = "http://localhost:5000";

interface Comment {
    _id: string;
    userId: {
        _id: string;
        firstName: string;
        lastName: string;
        avatar?: string;
    };
    comment: string;
    createdAt: string;
    likes?: string[];
    replies?: {
        _id: string;
        userId: {
            _id: string;
            firstName: string;
            lastName: string;
            avatar?: string;
        };
        text: string;
        createdAt: string;
    }[];
}

interface CommentSectionProps {
    quoteId: string;
    initialComments: Comment[];
    highlightedCommentId?: string;
    onUpdate: (updatedComments: Comment[]) => void;
    /** API route prefix — defaults to "quote" (→ /api/quote/:id/comment).
     *  Pass "daily-quotes" for the daily quotes page. */
    apiPrefix?: string;
}

const CommentSection: React.FC<CommentSectionProps> = ({
    quoteId,
    initialComments,
    highlightedCommentId,
    onUpdate,
    apiPrefix = "quote",
}) => {
    const { user, isAuthenticated } = useAuth();

    const [comments, setComments] = useState<Comment[]>(initialComments || []);
    const [newComment, setNewComment] = useState("");
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [editingCommentId, setEditingCommentId] = useState<string | null>(null);
    const [editValue, setEditValue] = useState("");
    const [showMenuId, setShowMenuId] = useState<string | null>(null);
    const [activeReplyId, setActiveReplyId] = useState<string | null>(null);
    const [replyValue, setReplyValue] = useState("");
    const [isReplying, setIsReplying] = useState(false);


    useEffect(() => {
        // Join the room for this specific quote
        socket.emit("join-quote", quoteId);

        // Listen for new comments
        const handleNewComment = (data: { quoteId: string; comment: Comment }) => {
            if (data.quoteId === quoteId) {
                setComments((prev) => {
                    // Deduplicate by _id (coerce both sides to string to avoid ObjectId mismatch)
                    if (prev.some(c => String(c._id) === String(data.comment._id))) return prev;
                    return [...prev, data.comment];
                });
            }
        };

        // Listen for updated comments (edits, likes, replies)
        const handleUpdatedComment = (data: { quoteId: string; comment: Comment }) => {
            if (data.quoteId === quoteId) {
                setComments((prev) =>
                    prev.map(c => String(c._id) === String(data.comment._id) ? data.comment : c)
                );
            }
        };

        // Listen for deleted comments
        const handleDeletedComment = (data: { quoteId: string; commentId: string }) => {
            if (data.quoteId === quoteId) {
                setComments((prev) => prev.filter(c => String(c._id) !== String(data.commentId)));
            }
        };

        socket.on("comment-added", handleNewComment);
        socket.on("comment-updated", handleUpdatedComment);
        socket.on("comment-deleted", handleDeletedComment);

        return () => {
            socket.off("comment-added", handleNewComment);
            socket.off("comment-updated", handleUpdatedComment);
            socket.off("comment-deleted", handleDeletedComment);
            socket.emit("leave-quote", quoteId);
        };
    }, [quoteId]);

    // 🎯 Scroll to highlighted comment
    useEffect(() => {
        if (highlightedCommentId && comments.length > 0) {
            // Give a small delay for everything to render
            const timer = setTimeout(() => {
                const element = document.getElementById(`comment-${highlightedCommentId}`);
                if (element) {
                    element.scrollIntoView({ behavior: "smooth", block: "center" });
                }
            }, 500);
            return () => clearTimeout(timer);
        }
    }, [highlightedCommentId, comments]);

    // ➕ Add Comment
    const handleAddComment = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!newComment.trim() || !isAuthenticated) return;

        setIsSubmitting(true);
        try {
            const token = localStorage.getItem("token");

            // ✅ FIX: Do NOT send userId in the body.
            //    The server now uses authMiddleware to extract userId from the JWT token.
            //    Sending it in the body was both insecure and broken (client never sent it).
            const res = await axios.post(
                `${API_BASE_URL}/api/${apiPrefix}/${quoteId}/comment`,
                { comment: newComment },
                { headers: { Authorization: `Bearer ${token}` } }
            );

            // res.data is now the fully populated quote, so comments have userId
            // populated with { _id, firstName, lastName, avatar } as expected.
            setComments(res.data.comments);
            onUpdate(res.data.comments);
            setNewComment("");
        } catch (err) {
            console.error(err);
        } finally {
            setIsSubmitting(false);
        }
    };

    // 🗑 Delete Comment
    const handleDeleteComment = async (commentId: string) => {
        try {
            const token = localStorage.getItem("token");

            // For admins, use the global global delete endpoint; otherwise use the quote-specific one.
            const url = user?.role === 'admin'
                ? `${API_BASE_URL}/api/comments/${commentId}`
                : `${API_BASE_URL}/api/${apiPrefix}/${quoteId}/comment/${commentId}`;

            const res = await axios.delete(
                url,
                { headers: { Authorization: `Bearer ${token}` } }
            );

            setComments(res.data.comments);
            onUpdate(res.data.comments);
            setShowMenuId(null);
        } catch (err) {
            console.error("Error deleting comment:", err);
        }
    };

    // ✏️ Edit Comment
    const handleEditComment = async (commentId: string) => {
        if (!editValue.trim()) return;

        try {
            const token = localStorage.getItem("token");

            const res = await axios.patch(
                `${API_BASE_URL}/api/${apiPrefix}/${quoteId}/comment/${commentId}`,
                { comment: editValue },
                { headers: { Authorization: `Bearer ${token}` } }
            );

            setComments(res.data.comments);
            onUpdate(res.data.comments);
            setEditingCommentId(null);
            setShowMenuId(null);
        } catch (err) {
            console.error(err);
        }
    };

    // 👍 Toggle Comment Like
    const handleCommentLike = async (commentId: string) => {
        if (!isAuthenticated) return;
        try {
            const token = localStorage.getItem("token");
            const res = await axios.post(
                `${API_BASE_URL}/api/${apiPrefix}/${quoteId}/comment/${commentId}/toggle-like`,
                {},
                { headers: { Authorization: `Bearer ${token}` } }
            );
            setComments(res.data.comments);
            onUpdate(res.data.comments);
        } catch (err) {
            console.error("Error toggling comment like:", err);
        }
    };

    // 💬 Add Reply
    const handleAddReply = async (commentId: string) => {
        if (!replyValue.trim() || !isAuthenticated) return;

        setIsReplying(true);
        try {
            const token = localStorage.getItem("token");
            const res = await axios.post(
                `${API_BASE_URL}/api/${apiPrefix}/${quoteId}/comment/${commentId}/reply`,
                { text: replyValue },
                { headers: { Authorization: `Bearer ${token}` } }
            );
            setComments(res.data.comments);
            onUpdate(res.data.comments);
            setReplyValue("");
            setActiveReplyId(null);
        } catch (err) {
            console.error("Error adding reply:", err);
        } finally {
            setIsReplying(false);
        }
    };

    return (
        <div className="mt-4 bg-white border border-gray-200 rounded-lg p-4 shadow-sm">

            {/* Header */}
            <div className="flex justify-between items-center mb-4">
                <h4 className="text-sm font-semibold text-gray-800">
                    Comments ({comments.length})
                </h4>
            </div>

            {/* Comments list */}
            <div className="divide-y divide-gray-100 max-h-[400px] overflow-y-auto pr-2">
                {comments.length > 0 ? (
                    comments.map((c) => (
                        <div 
                            key={c._id} 
                            id={`comment-${c._id}`}
                            className={`flex gap-3 py-3 px-2 transition-all group ${
                                highlightedCommentId === c._id ? "highlight-comment" : ""
                            }`}
                        >

                            {/* Avatar */}
                            <img
                                src={c.userId.avatar || "/profile.png"}
                                className="w-10 h-10 rounded-full object-cover border border-gray-200"
                            />

                            {/* CONTENT */}
                            <div className="flex-1">

                                {/* name + time */}
                                <div className="flex items-center gap-2">
                                    <span className="text-sm font-semibold text-gray-900">
                                        {c.userId.firstName} {c.userId.lastName}
                                    </span>

                                    <span className="text-xs text-gray-500">
                                        {formatDistanceToNow(new Date(c.createdAt), {
                                            addSuffix: true
                                        })}
                                    </span>
                                </div>

                                {/* comment + 3 dots inline */}
                                <div className="flex items-start justify-between mt-1">

                                    {/* comment text */}
                                    {editingCommentId === c._id ? (
                                        <div className="flex-1">
                                            <textarea
                                                value={editValue}
                                                onChange={(e) => setEditValue(e.target.value)}
                                                className="w-full border border-gray-300 rounded-md p-2 text-sm focus:ring-1 focus:ring-blue-500 outline-none"
                                                rows={2}
                                            />

                                            <div className="flex justify-end gap-2 mt-2">
                                                <button
                                                    onClick={() => setEditingCommentId(null)}
                                                    className="text-xs text-gray-500"
                                                >
                                                    Cancel
                                                </button>
                                                <button
                                                    onClick={() => handleEditComment(c._id)}
                                                    className="text-xs text-[#1e2d40] font-semibold"
                                                >
                                                    Save
                                                </button>
                                            </div>
                                        </div>
                                    ) : (
                                       <div className="flex flex-col gap-2">
                                                <p className="text-sm text-gray-700 flex-1 pr-2 leading-relaxed">
                                                    {c.comment}
                                                </p>
                                                
                                                <div className="flex items-center gap-4 mt-1">
                                                    <button 
                                                        onClick={() => handleCommentLike(c._id)}
                                                        className={`flex items-center gap-1.5 text-xs font-bold transition-colors ${
                                                            user && c.likes?.includes( user._id)
                                                            ? "text-[#1e2d40]"
                                                                : "text-gray-500 hover:text-gray-800"
                                                        }`}
                                                    >
                                                        <ThumbsUp size={14} className={user && c.likes?.includes( user._id) ? "fill-current" : ""} />
                                                        <span>Like {c.likes?.length ? `(${c.likes.length})` : ""}</span>
                                                    </button>

                                                    <button 
                                                        onClick={() => setActiveReplyId(activeReplyId === c._id ? null : c._id)}
                                                        className={`flex items-center gap-1.5 text-xs font-bold transition-colors ${
                                                            activeReplyId === c._id
                                                            ? "text-[#1e2d40]"
                                                                : "text-gray-500 hover:text-gray-800"
                                                        }`}
                                                    >
                                                        <MessageSquare size={14} />
                                                        <span>Reply {c.replies?.length ? `(${c.replies.length})` : ""}</span>
                                                    </button>
                                                </div>
                                       </div>
                                    )}

                                    {/* 3 dots menu — visible for owner OR admin */}
                                    {isAuthenticated && user && (c.userId._id === user._id || user.role === 'admin') && (
                                            <div className="relative">
                                                <button
                                                    onClick={() =>
                                                        setShowMenuId(
                                                            showMenuId === c._id ? null : c._id
                                                        )
                                                    }
                                                    className="text-gray-400 hover:text-gray-600"
                                                >
                                                    <MoreVertical size={17} />
                                                </button>
                                                
                                                {/* Tooltip menu */}
                                                {showMenuId === c._id && (
                                                    <div className="absolute right-0 mt-1 w-28 bg-white border border-gray-200 rounded-md shadow-md z-10">

                                                        {/* EDIT: Only for owner */}
                                                        {c.userId._id === user._id && (
                                                            <button
                                                                onClick={() => {
                                                                    setEditingCommentId(c._id);
                                                                    setEditValue(c.comment);
                                                                    setShowMenuId(null);
                                                                }}
                                                                className="flex items-center gap-2 px-3 py-2 text-xs hover:bg-gray-50 w-full"
                                                            >
                                                                <Edit3 size={12} /> Edit
                                                            </button>
                                                        )}

                                                        {/* DELETE: For owner OR admin */}
                                                        <button
                                                            onClick={() =>
                                                                handleDeleteComment(c._id)
                                                            }
                                                            className="flex items-center gap-2 px-3 py-2 text-xs text-red-500 hover:bg-red-50 w-full"
                                                        >
                                                            <Trash2 size={12} /> Delete
                                                        </button>
                                                    </div>
                                                )}
                                            </div>
                                        )}
                                </div>

                                {/* REPLIES SECTION */}
                                <div className="mt-3 space-y-3">
                                    {/* Existing Replies */}
                                    {c.replies && c.replies.length > 0 && (
                                        <div className="pl-4 border-l-2 border-gray-100 space-y-3 mt-4">
                                            {c.replies.map((reply) => (
                                                <div key={reply._id} className="flex gap-2">
                                                    <img 
                                                        src={reply.userId.avatar } 
                                                        className="w-7 h-7 rounded-full object-cover border border-gray-100"
                                                    />
                                                    <div className="bg-gray-50 rounded-xl px-3 py-2 flex-1">
                                                        <div className="flex items-center gap-2 mb-0.5">
                                                            <span className="text-xs font-bold text-gray-900">
                                                                {reply.userId.firstName} {reply.userId.lastName}
                                                            </span>
                                                            <span className="text-[10px] text-gray-400">
                                                                {formatDistanceToNow(new Date(reply.createdAt), { addSuffix: true })}
                                                            </span>
                                                        </div>
                                                        <p className="text-xs text-left text-gray-700">
                                                            {reply.text}
                                                        </p>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    )}

                                    {/* Reply Input */}
                                    {activeReplyId === c._id && (
                                        <div className="pl-4 flex items-center gap-2 mt-2">
                                            <CornerDownRight size={14} className="text-gray-300" />
                                            <input 
                                                autoFocus
                                                value={replyValue}
                                                onChange={(e) => setReplyValue(e.target.value)}
                                                placeholder="Write a reply..."
                                                className="flex-1 bg-gray-50 border border-gray-200 rounded-full px-3 py-1.5 text-xs outline-none focus:ring-1 focus:ring-blue-500"
                                                onKeyDown={(e) => {
                                                    if (e.key === "Enter") handleAddReply(c._id);
                                                }}
                                            />
                                            <button 
                                                onClick={() => handleAddReply(c._id)}
                                                disabled={!replyValue.trim() || isReplying}
                                                className="text-[#1e2d40] disabled:text-gray-300 transition-colors"
                                            >
                                                {isReplying ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />}
                                            </button>
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>
                    ))
                ) : (
                    <p className="text-sm text-gray-400 text-center py-6">
                        No comments yet
                    </p>
                )}
            </div>

            {/* Add comment */}
            {isAuthenticated ? (
                <form onSubmit={handleAddComment} className="mt-4 flex items-center gap-2">

                    <img
                        src={user?.avatar || "/profile.png"}
                        className="w-9 h-9 rounded-full border border-gray-200"
                    />

                    <input
                        value={newComment}
                        onChange={(e) => setNewComment(e.target.value)}
                        placeholder="Add a comment..."
                        className="flex-1 border border-gray-300 rounded-full px-4 py-2 text-sm focus:ring-1 focus:ring-blue-500 outline-none"
                    />

                    <button
                        disabled={!newComment.trim() || isSubmitting}
                        className="text-[#1e2d40] disabled:text-gray-300"
                    >
                        {isSubmitting ? (
                            <Loader2 className="animate-spin" size={18} />
                        ) : (
                            <Send size={18} />
                        )}
                    </button>
                </form>
            ) : (
                <p className="text-xs text-center text-gray-500 mt-4">
                    Login to comment
                </p>
            )}
        </div>
    );
};

export default CommentSection;